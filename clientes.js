const ADMIN_PAGE_URL = "index.html"; // Cambia a "admin.html" si tu panel admin tiene otro nombre
const API_URL = "api.php";           // El archivo PHP debe llamarse api.php (antes estaba como php.php)

// Catálogo de respaldo: solo sirve para MOSTRAR cortes si el servidor no responde.
// Los pedidos solo se envían cuando el catálogo viene del servidor (ids reales).
const CLIENT_CUTS = [
  { id: 1, name: "Pollo Entero", category: "enteros", price: 3.50, desc: "Ave entera fresca y limpia, ideal para horno, asado o sopa." },
  { id: 2, name: "Pechuga con Hueso", category: "pechuga", price: 4.20, desc: "Carne magra y versátil para desmechar, rellenar o apanar." },
  { id: 3, name: "Filete de Pechuga", category: "pechuga", price: 5.80, desc: "Filetes limpios sin hueso, listos para plancha o salteados." },
  { id: 4, name: "Muslo con Encuentro", category: "pierna-ala", price: 3.80, desc: "Corte jugoso y rendidor para freír, estofar o parrilla." },
  { id: 5, name: "Alas Enteras", category: "pierna-ala", price: 4.00, desc: "Ideales para alitas BBQ, picadas, freidora o caldo." },
  { id: 6, name: "Costilla Matriz", category: "enteros", price: 3.20, desc: "Corte sabroso para caldos tradicionales, secos y guisos." },
  { id: 7, name: "Menudencias", category: "especiales", price: 1.50, desc: "Acompañamiento clásico para concentrados y preparaciones caseras." }
];

// Descripciones conocidas (se aplican por nombre a lo que llegue del servidor)
const KNOWN_DESCRIPTIONS = {
  "mollejas": "Corte firme y sabroso, excelente al ajillo, guisado o frito.",
  "rabadilla": "Corte económico y sustancioso para caldos y sopas.",
  "entrepierna": "Corte tierno y jugoso con gran sabor para horno o sartén.",
  "muslo": "Pieza práctica y jugosa, fácil de porcionar y cocinar.",
  "pierna con muslo": "Corte jugoso y rendidor para freír, estofar o parrilla.",
  "pechuga entera": "Carne magra y versátil para desmechar, rellenar o apanar.",
  "mitad de pechuga": "Porción práctica para platos familiares."
};

let activeCategory = "todos";
let clienteOrders = [];
let serverReady = false; // true cuando el catálogo ya viene del servidor

document.addEventListener("DOMContentLoaded", () => {
  renderFeaturedCuts();
  renderAllCuts();
  populateClienteSelect();
  updateClienteOrderSummary();
  syncCutsFromServer();
});

/* ---------- Utilidades ---------- */

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[ch]));
}

function guessCategory(name) {
  const n = String(name).toLowerCase();
  if (n.includes("pechuga")) return "pechuga";
  if (n.includes("mollej") || n.includes("rabadilla") || n.includes("menudenc")) return "especiales";
  if (n.includes("pierna") || n.includes("muslo") || n.includes("ala") || n.includes("encuentro")) return "pierna-ala";
  return "enteros";
}

function formatKg(value) {
  return Number(value).toFixed(2).replace(/\.?0+$/, "");
}

// Llama a la API y siempre devuelve un objeto { success, message, ... }
async function callApi(formData) {
  let res;
  try {
    res = await fetch(API_URL, { method: "POST", body: formData, credentials: "same-origin" });
  } catch (err) {
    return { success: false, message: "No se pudo conectar con el servidor. Abre la página desde tu servidor PHP (por ejemplo http://localhost/clientes.html), no haciendo doble clic al archivo." };
  }

  if (!res.ok) {
    return { success: false, message: `El servidor respondió con un error (${res.status}). Revisa que el archivo se llame api.php.` };
  }

  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch (err) {
    return { success: false, message: "El servidor no devolvió datos válidos. ¿PHP está funcionando y el archivo se llama api.php?" };
  }
}

function showFeedback(type, message) {
  const el = document.getElementById("clienteOrderFeedback");
  if (!el) return;
  el.style.display = "block";
  el.className = `feedback-msg ${type}`;
  el.textContent = message;
}

function hideFeedback() {
  const el = document.getElementById("clienteOrderFeedback");
  if (el) el.style.display = "none";
}

/* ---------- Navegación ---------- */

function irAAdministrador(newTab = false) {
  if (newTab) {
    window.open(ADMIN_PAGE_URL, "_blank", "noopener,noreferrer");
  } else {
    window.location.href = ADMIN_PAGE_URL;
  }
}

function switchClienteTab(tabId, btnEl) {
  document.querySelectorAll(".tab-content").forEach(sec => sec.classList.remove("active"));
  document.querySelectorAll(".nav-btn").forEach(btn => btn.classList.remove("active"));

  const target = document.getElementById(tabId);
  if (target) target.classList.add("active");
  if (btnEl) btnEl.classList.add("active");
}

function irAPedidos() {
  const pedidosBtn = document.querySelectorAll(".nav-btn")[2];
  switchClienteTab("pedidos-cliente", pedidosBtn);
}

/* ---------- Catálogo ---------- */

async function syncCutsFromServer() {
  const formData = new FormData();
  formData.append("action", "get_data");
  const data = await callApi(formData);

  if (!(data.success && Array.isArray(data.products) && data.products.length > 0)) {
    console.warn("Usando catálogo local de respaldo:", data.message || "sin datos");
    return;
  }

  const previousSelection = document.getElementById("clienteCorteSelect")?.value || "";
  const localByName = new Map(CLIENT_CUTS.map(c => [c.name.toLowerCase(), c]));
  CLIENT_CUTS.length = 0;

  data.products.forEach(p => {
    const key = String(p.name).toLowerCase();
    const local = localByName.get(key);
    CLIENT_CUTS.push({
      id: Number(p.id),
      name: p.name,
      category: local ? local.category : guessCategory(p.name),
      price: Number(p.price),
      stock: Number(p.qty),
      desc: (local && local.desc) || KNOWN_DESCRIPTIONS[key] || "Corte fresco disponible por kilogramo."
    });
  });

  serverReady = true;
  renderFeaturedCuts();
  renderAllCuts();
  populateClienteSelect(previousSelection);
  updateClienteOrderSummary();
}

function renderFeaturedCuts() {
  const container = document.getElementById("featuredCutsGrid");
  if (!container) return;
  container.innerHTML = CLIENT_CUTS.slice(0, 6).map(createCutCardHTML).join("");
}

function filterCuts(category, btnEl) {
  activeCategory = category;
  document.querySelectorAll(".filter-btn").forEach(btn => btn.classList.remove("active"));
  if (btnEl) btnEl.classList.add("active");
  renderAllCuts();
}

function renderAllCuts() {
  const container = document.getElementById("allCutsGrid");
  if (!container) return;

  const list = activeCategory === "todos"
    ? CLIENT_CUTS
    : CLIENT_CUTS.filter(cut => cut.category === activeCategory);

  container.innerHTML = list.length
    ? list.map(createCutCardHTML).join("")
    : `<p class="empty-msg">Por ahora no hay cortes en esta categoría.</p>`;
}

function isSoldOut(cut) {
  return typeof cut.stock === "number" && cut.stock <= 0;
}

function createCutCardHTML(cut) {
  const soldOut = isSoldOut(cut);
  const stockLine = typeof cut.stock === "number"
    ? `<span class="stock-tag ${soldOut ? "out" : ""}">${soldOut ? "Agotado por hoy" : `Quedan ${formatKg(cut.stock)} kg`}</span>`
    : "";

  return `
    <article class="cut-card">
      <div class="cut-top">
        <h4>${escapeHTML(cut.name)}</h4>
        <span class="price-pill">$${cut.price.toFixed(2)} / kg</span>
      </div>
      <p>${escapeHTML(cut.desc)}</p>
      ${stockLine}
      <button type="button" class="btn-outline" ${soldOut ? "disabled" : ""} onclick="seleccionarCorteParaPedido(${cut.id})">
        <i class="fa-solid fa-cart-plus"></i> ${soldOut ? "No disponible" : "Pedir este corte"}
      </button>
    </article>
  `;
}

function populateClienteSelect(keepValue = "") {
  const select = document.getElementById("clienteCorteSelect");
  if (!select) return;

  select.innerHTML = `<option value="">Elige un corte</option>` + CLIENT_CUTS.map(cut =>
    `<option value="${cut.id}" ${isSoldOut(cut) ? "disabled" : ""}>${escapeHTML(cut.name)}${isSoldOut(cut) ? " (agotado)" : ""}</option>`
  ).join("");

  if (keepValue && CLIENT_CUTS.some(c => String(c.id) === String(keepValue) && !isSoldOut(c))) {
    select.value = String(keepValue);
  }
}

function seleccionarCorteParaPedido(cutId) {
  const select = document.getElementById("clienteCorteSelect");
  if (select) {
    select.value = String(cutId);
    updateClienteOrderSummary();
  }
  hideFeedback();
  irAPedidos();
}

function updateClienteOrderSummary() {
  const cutId = parseInt(document.getElementById("clienteCorteSelect")?.value || "0", 10);
  const kg = parseFloat(document.getElementById("clienteKg")?.value || "0");
  const totalEl = document.getElementById("clienteTotalEstimado");
  const hintEl = document.getElementById("clienteStockHint");
  if (!totalEl) return;

  const cut = CLIENT_CUTS.find(item => item.id === cutId);

  if (hintEl) {
    if (cut && typeof cut.stock === "number") {
      const tooMuch = !isNaN(kg) && kg > cut.stock;
      hintEl.textContent = tooMuch
        ? `Solo tenemos ${formatKg(cut.stock)} kg de ${cut.name}. Baja la cantidad para poder enviar el pedido.`
        : `Disponible: ${formatKg(cut.stock)} kg`;
      hintEl.classList.toggle("warn", tooMuch);
    } else {
      hintEl.textContent = "";
      hintEl.classList.remove("warn");
    }
  }

  if (!cut || isNaN(kg) || kg <= 0) {
    totalEl.textContent = "$0.00";
    return;
  }

  totalEl.textContent = `$${(cut.price * kg).toFixed(2)}`;
}

/* ---------- Pedidos ---------- */

async function submitClienteOrder(event) {
  event.preventDefault();
  const form = event.target;
  const submitBtn = form.querySelector('button[type="submit"]');

  const client = document.getElementById("clienteNombre").value.trim();
  const phone = document.getElementById("clienteTelefono").value.trim();
  const cutId = parseInt(document.getElementById("clienteCorteSelect").value, 10);
  const kg = parseFloat(document.getElementById("clienteKg").value);
  const notes = document.getElementById("clienteNotas").value.trim();

  const cut = CLIENT_CUTS.find(item => item.id === cutId);

  if (!client) return showFeedback("error", "Escribe tu nombre para poder registrar el pedido.");
  if (!cut) return showFeedback("error", "Elige el corte que quieres pedir.");
  if (isNaN(kg) || kg <= 0) return showFeedback("error", "Indica cuántos kilos necesitas (mayor a 0).");

  if (!serverReady) {
    // Intentamos conectar una vez más antes de rendirnos
    await syncCutsFromServer();
    if (!serverReady) {
      return showFeedback("error", "No pudimos conectar con la tienda. Abre la página desde tu servidor PHP y asegúrate de que el archivo se llame api.php.");
    }
    return showFeedback("error", "Actualizamos el catálogo. Vuelve a elegir tu corte y envía el pedido.");
  }

  const formData = new FormData();
  formData.append("action", "create_order");
  formData.append("client", client);
  formData.append("product_id", cut.id);
  formData.append("qty", kg);

  if (submitBtn) submitBtn.disabled = true;
  const data = await callApi(formData);
  if (submitBtn) submitBtn.disabled = false;

  if (!data.success) {
    showFeedback("error", data.message || "No se pudo registrar el pedido.");
    await syncCutsFromServer(); // por si el stock cambió
    return;
  }

  const total = +(cut.price * kg).toFixed(2);
  const code = `PED-${String(101 + clienteOrders.length)}`;

  clienteOrders.unshift({ code, client, phone, cutName: cut.name, kg, total, notes, status: "Enviado" });
  renderClienteOrders();

  form.reset();
  showFeedback("success", data.message || `Pedido ${code} registrado para ${client}.`);
  await syncCutsFromServer();
  updateClienteOrderSummary();
}

function renderClienteOrders() {
  const tbody = document.getElementById("clienteOrdersBody");
  if (!tbody) return;

  if (clienteOrders.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" class="empty-msg">Aún no has hecho pedidos en esta sesión.</td></tr>`;
    return;
  }

  tbody.innerHTML = clienteOrders.map(o => `
    <tr>
      <td><strong>${escapeHTML(o.code)}</strong><br><small>${escapeHTML(o.client)}</small></td>
      <td>${escapeHTML(o.cutName)}${o.notes ? `<br><small>${escapeHTML(o.notes)}</small>` : ""}</td>
      <td>${o.kg} kg</td>
      <td><strong>$${o.total.toFixed(2)}</strong></td>
      <td><span class="status-badge">${o.status}</span></td>
    </tr>
  `).join("");
}