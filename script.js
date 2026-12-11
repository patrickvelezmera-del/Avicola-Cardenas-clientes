// ============================================================================
// AVÍCOLA CÁRDENAS - ADMIN JAVASCRIPT
// Sincronización con Firebase Realtime Database para GitHub Pages
// ============================================================================

let products = [];
let orders = [];
let salesHistory = [];
let purchasesHistory = [];
let despieceHistory = [];

document.addEventListener("DOMContentLoaded", () => {
  fetchServerData();
  initSubpartRows();
  initCharts();
  setInterval(fetchServerData, 5000);
});

async function fetchServerData() {
  if (typeof cloudGetState !== "function") {
    console.error("cloudStore.js no está cargado.");
    return;
  }

  try {
    const data = await cloudGetState();
    products = data.products || [];
    orders = data.orders || [];
    salesHistory = data.sales || [];
    purchasesHistory = data.purchases || [];
    despieceHistory = data.despiece || [];

    renderAll();
    renderOrdersTable();
    renderSalesTable();
    renderDespieceHistory();
  } catch (err) {
    console.error("Error al sincronizar con la nube:", err);
  }
}

function switchTab(tabId, element) {
  document.querySelectorAll(".tab-content").forEach(tab => tab.classList.remove("active"));
  document.querySelectorAll(".nav-btn").forEach(btn => btn.classList.remove("active"));

  const target = document.getElementById(tabId);
  if (target) target.classList.add("active");
  if (element) element.classList.add("active");
}

function renderAll() {
  renderSelects();
  renderCatalogTable();
  renderProductsTable();
  renderInventoryTable();
  renderMetrics();
}

function renderSelects() {
  const productSelect = document.getElementById("productSelect");
  const purchaseSelect = document.getElementById("purchaseProductSelect");
  const parentSelect = document.getElementById("parentProductSelect");

  const prevProd = productSelect ? productSelect.value : "";
  const prevPurch = purchaseSelect ? purchaseSelect.value : "";
  const prevParent = parentSelect ? parentSelect.value : "";

  let optionsHTML = '<option value="">-- Seleccionar Producto --</option>';
  let parentOptionsHTML = '<option value="">-- Seleccionar Pieza Matriz --</option>';

  products.forEach(p => {
    optionsHTML += `<option value="${p.id}">${p.name} ($${Number(p.price).toFixed(2)}/kg)</option>`;
    parentOptionsHTML += `<option value="${p.id}">${p.name}</option>`;
  });

  if (productSelect) {
    productSelect.innerHTML = optionsHTML;
    productSelect.value = prevProd;
  }
  if (purchaseSelect) {
    purchaseSelect.innerHTML = optionsHTML;
    purchaseSelect.value = prevPurch;
  }
  if (parentSelect) {
    parentSelect.innerHTML = parentOptionsHTML;
    parentSelect.value = prevParent;
  }

  updateStockDisplay();
  updateParentStockInfo();
  updateSubpartOptions();
}

function renderCatalogTable() {
  const tbody = document.getElementById("catalogTableBody");
  if (!tbody || products.length === 0) return;

  tbody.innerHTML = "";
  products.forEach(p => {
    const catLabel = p.type === "producto" ? "Producto Entero" : "Pieza / Corte";
    tbody.innerHTML += `
      <tr>
        <td>#${p.id}</td>
        <td>${catLabel}</td>
        <td><strong>${p.name}</strong></td>
        <td>$${Number(p.price).toFixed(2)}</td>
      </tr>
    `;
  });
}

function renderProductsTable() {
  const tbody = document.getElementById("productsTableBody");
  if (!tbody) return;

  tbody.innerHTML = "";
  products.forEach(p => {
    let badgeClass = "badge-available";
    let badgeText = "Disponible";

    if (Number(p.qty) === 0) {
      badgeClass = "badge-out";
      badgeText = "Agotado";
    } else if (Number(p.qty) < 10) {
      badgeClass = "badge-warning";
      badgeText = "Stock Bajo";
    }

    tbody.innerHTML += `
      <tr>
        <td><strong>${p.name}</strong></td>
        <td>${p.qty} kg</td>
        <td>$${Number(p.price).toFixed(2)}</td>
        <td><span class="badge ${badgeClass}">${badgeText}</span></td>
      </tr>
    `;
  });
}

function renderInventoryTable() {
  const tbody = document.getElementById("inventoryTableBody");
  if (!tbody) return;

  tbody.innerHTML = "";
  products.forEach(p => {
    const totalValue = Number(p.qty) * Number(p.price);
    const badgeClass = Number(p.qty) > 0 ? "badge-available" : "badge-out";
    const badgeText = Number(p.qty) > 0 ? "En Cámara" : "Sin Stock";

    tbody.innerHTML += `
      <tr>
        <td>#${p.id}</td>
        <td><strong>${p.name}</strong></td>
        <td>${p.qty} kg</td>
        <td>$${Number(p.price).toFixed(2)}</td>
        <td><strong>$${totalValue.toFixed(2)}</strong></td>
        <td><span class="badge ${badgeClass}">${badgeText}</span></td>
      </tr>
    `;
  });
}

function renderMetrics() {
  const countProductos = document.getElementById("countProductos");
  const countVentas = document.getElementById("countVentas");
  const countPedidos = document.getElementById("countPedidos");

  if (countProductos) countProductos.textContent = products.length;
  if (countVentas) countVentas.textContent = salesHistory.length;
  if (countPedidos) countPedidos.textContent = orders.length;
}

async function addNewProduct(e) {
  e.preventDefault();
  const typeEl = document.getElementById("newProdType");
  const type = typeEl ? typeEl.value : "pieza";
  const name = document.getElementById("newProdName").value.trim();
  const price = parseFloat(document.getElementById("newProdPrice").value);
  const qty = parseFloat(document.getElementById("newProdQty").value);

  if (!name || isNaN(price) || price <= 0 || isNaN(qty) || qty < 0) {
    alert("Por favor complete todos los datos requeridos correctamente.");
    return;
  }

  try {
    const state = await cloudGetState();
    const newId = state.products.length > 0
      ? Math.max(...state.products.map(p => Number(p.id) || 0)) + 1
      : 1;

    state.products.push({
      id: newId,
      name,
      type,
      price: Number(price.toFixed(2)),
      qty: Number(qty.toFixed(2))
    });

    await cloudSaveState(state);
    alert("¡Producto registrado con éxito!");
    document.getElementById("productForm").reset();
    await fetchServerData();
  } catch (err) {
    console.error("Error al registrar producto:", err);
    alert(err.message);
  }
}

async function addStock(e) {
  e.preventDefault();
  const prodId = parseInt(document.getElementById("purchaseProductSelect").value, 10);
  const qty = parseFloat(document.getElementById("purchaseQty").value);
  const costInput = document.getElementById("purchaseCost");
  const cost = costInput ? (parseFloat(costInput.value) || 0) : 0;

  if (!prodId || isNaN(qty) || qty <= 0) {
    alert("Ingrese una cantidad válida mayor a 0.");
    return;
  }

  try {
    const state = await cloudGetState();
    const prod = state.products.find(p => Number(p.id) === prodId);
    if (!prod) {
      alert("Producto no encontrado.");
      return;
    }

    prod.qty = Number((Number(prod.qty) + qty).toFixed(2));
    state.purchases.push({
      date: formatTodayDate(),
      product_id: prodId,
      product: prod.name,
      qty: Number(qty.toFixed(2)),
      cost: Number(Math.max(0, cost).toFixed(2))
    });

    await cloudSaveState(state);
    alert(`Se añadieron ${qty} kg a ${prod.name} correctamente.`);
    document.getElementById("purchaseForm").reset();
    await fetchServerData();
  } catch (err) {
    console.error("Error al registrar compra:", err);
    alert(err.message);
  }
}

function updateStockDisplay() {
  const select = document.getElementById("productSelect");
  const display = document.getElementById("stockDisplay");
  if (!select || !display) return;

  const prodId = parseInt(select.value, 10);
  const product = products.find(p => Number(p.id) === prodId);
  display.textContent = product ? product.qty : 0;
}

async function handleOrder(e) {
  e.preventDefault();
  const client = document.getElementById("clientName").value.trim();
  const prodId = parseInt(document.getElementById("productSelect").value, 10);
  const qty = parseFloat(document.getElementById("orderQty").value);

  const alertSuccess = document.getElementById("alertSuccess");
  const alertWarning = document.getElementById("alertWarning");
  const alertDanger = document.getElementById("alertDanger");

  [alertSuccess, alertWarning, alertDanger].forEach(a => {
    if (a) a.style.display = "none";
  });

  if (!client || !prodId || isNaN(qty) || qty <= 0) {
    document.getElementById("alertErrorMsg").textContent = "Complete todos los campos del pedido.";
    if (alertDanger) alertDanger.style.display = "flex";
    return;
  }

  try {
    const state = await cloudGetState();
    const prod = state.products.find(p => Number(p.id) === prodId);
    if (!prod) {
      throw new Error("Producto no encontrado.");
    }
    if (Number(prod.qty) < qty) {
      throw new Error(`Stock insuficiente. Solo quedan ${prod.qty} kg disponibles de ${prod.name}.`);
    }

    const total = Number((qty * Number(prod.price)).toFixed(2));
    const factura = `FAC-${1000 + state.sales.length + 1}`;
    const today = formatTodayDate();

    prod.qty = Number((Number(prod.qty) - qty).toFixed(2));

    state.orders.push({
      factura,
      client,
      phone: "",
      notes: "",
      date: today,
      product: prod.name,
      qty: Number(qty.toFixed(2)),
      total,
      status: "Completado"
    });

    state.sales.push({
      factura,
      client,
      date: today,
      product: prod.name,
      total
    });

    await cloudSaveState(state);

    document.getElementById("alertMsg").textContent = `Pedido completado exitosamente. Total: $${total.toFixed(2)}`;
    if (alertSuccess) alertSuccess.style.display = "flex";
    document.getElementById("orderForm").reset();
    await fetchServerData();
  } catch (err) {
    document.getElementById("alertErrorMsg").textContent = err.message || "Error al registrar pedido.";
    if (alertDanger) alertDanger.style.display = "flex";
  }
}

function renderOrdersTable() {
  const tbody = document.getElementById("ordersTableBody");
  if (!tbody) return;

  if (orders.length === 0) {
    tbody.innerHTML = '<tr><td colspan="4" class="empty-table-msg">No se han realizado pedidos.</td></tr>';
    return;
  }

  tbody.innerHTML = "";
  orders.slice().reverse().forEach(o => {
    const phoneInfo = o.phone ? `<br><small>Tel: ${o.phone}</small>` : "";
    const notesInfo = o.notes ? `<br><small>Nota: ${o.notes}</small>` : "";
    tbody.innerHTML += `
      <tr>
        <td><strong>${o.client}</strong>${phoneInfo}</td>
        <td>${o.product}${notesInfo}</td>
        <td>${o.qty} kg</td>
        <td><span class="badge badge-available">${o.status}</span></td>
      </tr>
    `;
  });
}

function renderSalesTable() {
  const tbody = document.getElementById("salesTableBody");
  if (!tbody) return;

  if (salesHistory.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" class="empty-table-msg">No hay ventas registradas aún.</td></tr>';
    return;
  }

  tbody.innerHTML = "";
  salesHistory.slice().reverse().forEach(s => {
    tbody.innerHTML += `
      <tr>
        <td><strong>${s.factura}</strong></td>
        <td>${s.client}</td>
        <td>${s.date}</td>
        <td>${s.product}</td>
        <td><strong>$${Number(s.total).toFixed(2)}</strong></td>
      </tr>
    `;
  });
}

function updateParentStockInfo() {
  const select = document.getElementById("parentProductSelect");
  const display = document.getElementById("parentStockDisplay");
  if (!select || !display) return;

  const prodId = parseInt(select.value, 10);
  const product = products.find(p => Number(p.id) === prodId);
  display.textContent = product ? product.qty : 0;
}

function initSubpartRows() {
  const container = document.getElementById("subpartsContainer");
  if (!container) return;

  container.innerHTML = "";
  addSubpartRow();
  addSubpartRow();
}

function addSubpartRow() {
  const container = document.getElementById("subpartsContainer");
  if (!container) return;

  const div = document.createElement("div");
  div.className = "subpart-row";
  div.innerHTML = `
    <select class="form-control subpart-select" required></select>
    <input type="number" step="0.1" class="form-control subpart-qty" placeholder="Kg obtenidos" min="0.1" oninput="calculateLoss()" required>
    <button type="button" class="btn-delete-row" onclick="removeSubpartRow(this)"><i class="fa-solid fa-trash"></i></button>
  `;

  container.appendChild(div);
  updateSubpartOptions();
}

function removeSubpartRow(btn) {
  const rows = document.querySelectorAll(".subpart-row");
  if (rows.length > 1) {
    btn.closest(".subpart-row").remove();
    calculateLoss();
  } else {
    alert("Debe conservar al menos un sub-corte para el despiece.");
  }
}

function updateSubpartOptions() {
  const selects = document.querySelectorAll(".subpart-select");
  let optionsHTML = '<option value="">-- Corte Derivado --</option>';
  products.forEach(p => {
    optionsHTML += `<option value="${p.id}">${p.name}</option>`;
  });

  selects.forEach(select => {
    const val = select.value;
    select.innerHTML = optionsHTML;
    select.value = val;
  });
}

function calculateLoss() {
  const parentWeight = parseFloat(document.getElementById("parentWeightToProcess").value) || 0;
  const qtyInputs = document.querySelectorAll(".subpart-qty");

  let totalObtained = 0;
  qtyInputs.forEach(input => {
    totalObtained += parseFloat(input.value) || 0;
  });

  const merma = Math.max(0, parentWeight - totalObtained);

  document.getElementById("totalObtainedDisplay").textContent = `${totalObtained.toFixed(2)} kg`;
  document.getElementById("mermaDisplay").textContent = `${merma.toFixed(2)} kg`;
}

async function processDespiece(e) {
  e.preventDefault();
  const parentId = parseInt(document.getElementById("parentProductSelect").value, 10);
  const parentWeight = parseFloat(document.getElementById("parentWeightToProcess").value);

  const rows = document.querySelectorAll(".subpart-row");
  const subparts = [];

  for (const row of rows) {
    const subId = parseInt(row.querySelector(".subpart-select").value, 10);
    const subQty = parseFloat(row.querySelector(".subpart-qty").value);

    if (!subId || isNaN(subQty) || subQty <= 0) {
      alert("Por favor complete correctamente todos los campos de los sub-cortes.");
      return;
    }

    subparts.push({ id: subId, qty: subQty });
  }

  try {
    const state = await cloudGetState();
    const parentProd = state.products.find(p => Number(p.id) === parentId);
    if (!parentProd) {
      throw new Error("Pieza matriz no seleccionada o inexistente.");
    }
    if (Number(parentProd.qty) < parentWeight) {
      throw new Error(`Stock insuficiente. Solo hay ${parentProd.qty} kg de ${parentProd.name}.`);
    }

    const totalObtained = subparts.reduce((acc, s) => acc + s.qty, 0);
    if (totalObtained > parentWeight) {
      throw new Error(`Los kilos obtenidos (${totalObtained.toFixed(2)} kg) no pueden superar el peso de la pieza matriz (${parentWeight.toFixed(2)} kg).`);
    }

    parentProd.qty = Number((Number(parentProd.qty) - parentWeight).toFixed(2));
    const derivedSummary = [];

    for (const sub of subparts) {
      const target = state.products.find(p => Number(p.id) === sub.id);
      if (target) {
        target.qty = Number((Number(target.qty) + sub.qty).toFixed(2));
        derivedSummary.push(`${target.name} (${sub.qty}kg)`);
      }
    }

    const merma = Number(Math.max(0, parentWeight - totalObtained).toFixed(2));
    state.despiece.push({
      date: formatTodayDate(),
      parent: parentProd.name,
      processedWeight: Number(parentWeight.toFixed(2)),
      derived: derivedSummary.join(", "),
      merma
    });

    await cloudSaveState(state);
    alert("Proceso de despiece ejecutado y stock actualizado en la nube.");
    document.getElementById("despieceForm").reset();
    initSubpartRows();
    calculateLoss();
    await fetchServerData();
  } catch (err) {
    console.error("Error al procesar despiece:", err);
    alert(err.message);
  }
}

function renderDespieceHistory() {
  const tbody = document.getElementById("despieceHistoryTableBody");
  if (!tbody) return;

  if (despieceHistory.length === 0) {
    tbody.innerHTML = '<tr><td colspan="4" class="empty-table-msg">No se han registrado procesos de despiece aún.</td></tr>';
    return;
  }

  tbody.innerHTML = "";
  despieceHistory.slice().reverse().forEach(h => {
    tbody.innerHTML += `
      <tr>
        <td>${h.date}</td>
        <td><strong>${h.parent}</strong></td>
        <td>${h.processedWeight} kg</td>
        <td><span class="badge badge-purple">${h.derived}</span> (Merma: ${parseFloat(h.merma).toFixed(2)}kg)</td>
      </tr>
    `;
  });
}

function initCharts() {
  const ctx1 = document.getElementById("chartMasVendidos");
  const ctx2 = document.getElementById("chartBalance");

  if (ctx1) {
    new Chart(ctx1, {
      type: "bar",
      data: {
        labels: ["Pechuga", "Pollo Entero", "Muslo", "Costilla", "Alas"],
        datasets: [{
          label: "Ventas (Kg)",
          data: [120, 95, 80, 60, 45],
          backgroundColor: "#A30818"
        }]
      },
      options: { responsive: true, plugins: { legend: { display: false } } }
    });
  }

  if (ctx2) {
    new Chart(ctx2, {
      type: "line",
      data: {
        labels: ["Sem 1", "Sem 2", "Sem 3", "Sem 4"],
        datasets: [
          { label: "Ventas ($)", data: [2100, 2400, 1980, 2440], borderColor: "#008000", fill: false },
          { label: "Compras ($)", data: [1100, 950, 1050, 1150], borderColor: "#A30818", fill: false }
        ]
      },
      options: { responsive: true }
    });
  }

  window.addEventListener("focus", () => {
    fetchServerData();
  });

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      fetchServerData();
    }
  });
}
