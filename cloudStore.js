// ============================================================================
// AVÍCOLA CÁRDENAS - CONEXIÓN EN LA NUBE (cloudStore.js)
// Persistencia compartida para GitHub Pages mediante Firebase Realtime Database
// ============================================================================

const FIREBASE_DB_URL = "https://avicola-cardenas-default-rtdb.firebaseio.com/";
const CLOUD_NODE_URL = `${FIREBASE_DB_URL}/avicola_cardenas.json`;

const DEFAULT_CLOUD_STATE = {
  products: [
    { id: 1, name: "Pollo Entero", type: "producto", price: 3.5, qty: 50 },
    { id: 2, name: "Pierna con Muslo", type: "pieza", price: 3.8, qty: 40 },
    { id: 3, name: "Pechuga Entera", type: "pieza", price: 4.2, qty: 30 },
    { id: 4, name: "Filete de Pechuga", type: "pieza", price: 5.8, qty: 25 },
    { id: 5, name: "Alas Enteras", type: "pieza", price: 4.0, qty: 20 },
    { id: 6, name: "Costilla Matriz", type: "producto", price: 3.2, qty: 60 },
    { id: 7, name: "Menudencias", type: "pieza", price: 2.0, qty: 15 },
    { id: 8, name: "Mitad de Pechuga", type: "pieza", price: 4.3, qty: 20 },
    { id: 9, name: "Mollejas", type: "pieza", price: 2.5, qty: 15 },
    { id: 10, name: "Rabadilla", type: "pieza", price: 1.8, qty: 18 },
    { id: 11, name: "Entrepierna", type: "pieza", price: 3.9, qty: 25 },
    { id: 12, name: "Muslo", type: "pieza", price: 3.7, qty: 25 }
  ],
  orders: [],
  sales: [],
  purchases: [],
  despiece: []
};

function formatTodayDate() {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, "0");
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const yyyy = now.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

async function cloudGetState() {
  const res = await fetch(CLOUD_NODE_URL, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Error al leer Firebase (${res.status}). Verifica la URL de tu base de datos.`);
  }

  const raw = await res.json();
  if (!raw) {
    await cloudSaveState(DEFAULT_CLOUD_STATE);
    return structuredClone(DEFAULT_CLOUD_STATE);
  }

  return {
    products: Array.isArray(raw.products) ? raw.products : [],
    orders: Array.isArray(raw.orders) ? raw.orders : [],
    sales: Array.isArray(raw.sales) ? raw.sales : [],
    purchases: Array.isArray(raw.purchases) ? raw.purchases : [],
    despiece: Array.isArray(raw.despiece) ? raw.despiece : []
  };
}

async function cloudSaveState(state) {
  const res = await fetch(CLOUD_NODE_URL, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(state)
  });

  if (!res.ok) {
    throw new Error(`Error al guardar en Firebase (${res.status}). Revisa las reglas de escritura.`);
  }

  return await res.json();
}