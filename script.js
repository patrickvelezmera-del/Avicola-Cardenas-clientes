// ============================================================================
// CRÍO POLLO - CLIENT SIDE JAVASCRIPT
// Sincronización en vivo con el backend PHP (api.php)
// ============================================================================

let products = [];
let orders = [];
let salesHistory = [];
let despieceHistory = [];

document.addEventListener('DOMContentLoaded', () => {
    fetchServerData();
    initSubpartRows();
    initCharts();
});

// Petición AJAX para obtener el estado completo del backend PHP (api.php)
function fetchServerData() {
    const formData = new FormData();
    formData.append('action', 'get_data');

    fetch('api.php', {
        method: 'POST',
        body: formData
    })
    .then(res => res.json())
    .then(data => {
        if (data.success) {
            products = data.products || [];
            orders = data.orders || [];
            salesHistory = data.sales || [];
            despieceHistory = data.despiece || [];

            renderAll();
            renderOrdersTable();
            renderSalesTable();
            renderDespieceHistory();
        }
    })
    .catch(err => console.error("Error al conectar con api.php:", err));
}

// Navegación de pestañas
function switchTab(tabId, element) {
    document.querySelectorAll('.tab-content').forEach(tab => tab.classList.remove('active'));
    document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.remove('active'));
    
    document.getElementById(tabId).classList.add('active');
    if (element) element.classList.add('active');
}

// Renderizado de vistas y elementos
function renderAll() {
    renderSelects();
    renderProductsTable();
    renderInventoryTable();
    renderMetrics();
}

function renderSelects() {
    const productSelect = document.getElementById('productSelect');
    const purchaseSelect = document.getElementById('purchaseProductSelect');
    const parentSelect = document.getElementById('parentProductSelect');

    let optionsHTML = '<option value="">-- Seleccionar Producto --</option>';
    let parentOptionsHTML = '<option value="">-- Seleccionar Producto --</option>';
    products.forEach(p => {
        optionsHTML += `<option value="${p.id}">${p.name} ($${p.price.toFixed(2)}/kg)</option>`;
        parentOptionsHTML += `<option value="${p.id}">${p.name}</option>`;
    });

    if (productSelect) productSelect.innerHTML = optionsHTML;
    if (purchaseSelect) purchaseSelect.innerHTML = optionsHTML;
    if (parentSelect) parentSelect.innerHTML = parentOptionsHTML;

    updateStockDisplay();
    updateParentStockInfo();
    updateSubpartOptions();
}

function renderProductsTable() {
    const tbody = document.getElementById('productsTableBody');
    if (!tbody) return;

    tbody.innerHTML = '';
    products.forEach(p => {
        let badgeClass = 'badge-available';
        let badgeText = 'Disponible';

        if (p.qty === 0) {
            badgeClass = 'badge-out';
            badgeText = 'Agotado';
        } else if (p.qty < 10) {
            badgeClass = 'badge-warning';
            badgeText = 'Stock Bajo';
        }

        tbody.innerHTML += `
            <tr>
                <td><strong>${p.name}</strong></td>
                <td>${p.qty} kg</td>
                <td>$${p.price.toFixed(2)}</td>
                <td><span class="badge ${badgeClass}">${badgeText}</span></td>
            </tr>
        `;
    });
}

function renderInventoryTable() {
    const tbody = document.getElementById('inventoryTableBody');
    if (!tbody) return;

    tbody.innerHTML = '';
    products.forEach(p => {
        const totalValue = p.qty * p.price;
        let badgeClass = p.qty > 0 ? 'badge-available' : 'badge-out';
        let badgeText = p.qty > 0 ? 'En Cámara' : 'Sin Stock';

        tbody.innerHTML += `
            <tr>
                <td>#${p.id}</td>
                <td><strong>${p.name}</strong></td>
                <td>${p.qty} kg</td>
                <td>$${p.price.toFixed(2)}</td>
                <td><strong>$${totalValue.toFixed(2)}</strong></td>
                <td><span class="badge ${badgeClass}">${badgeText}</span></td>
            </tr>
        `;
    });
}

function renderMetrics() {
    const countProductos = document.getElementById('countProductos');
    const countVentas = document.getElementById('countVentas');
    const countPedidos = document.getElementById('countPedidos');

    if (countProductos) countProductos.textContent = products.length;
    if (countVentas) countVentas.textContent = salesHistory.length;
    if (countPedidos) countPedidos.textContent = orders.length;
}

// Envío de Formularios mediante AJAX a api.php

function addNewProduct(e) {
    e.preventDefault();
    const name = document.getElementById('newProdName').value.trim();
    const price = parseFloat(document.getElementById('newProdPrice').value);
    const qty = parseFloat(document.getElementById('newProdQty').value);

    const formData = new FormData();
    formData.append('action', 'add_product');
    formData.append('name', name);
    formData.append('price', price);
    formData.append('qty', qty);

    fetch('api.php', { method: 'POST', body: formData })
    .then(res => res.json())
    .then(res => {
        alert(res.message);
        if (res.success) {
            document.getElementById('productForm').reset();
            fetchServerData();
        }
    });
}

function addStock(e) {
    e.preventDefault();
    const prodId = parseInt(document.getElementById('purchaseProductSelect').value);
    const qty = parseFloat(document.getElementById('purchaseQty').value);

    const formData = new FormData();
    formData.append('action', 'add_stock');
    formData.append('product_id', prodId);
    formData.append('qty', qty);

    fetch('api.php', { method: 'POST', body: formData })
    .then(res => res.json())
    .then(res => {
        alert(res.message);
        if (res.success) {
            document.getElementById('purchaseForm').reset();
            fetchServerData();
        }
    });
}

function updateStockDisplay() {
    const select = document.getElementById('productSelect');
    const display = document.getElementById('stockDisplay');
    if (!select || !display) return;

    const prodId = parseInt(select.value);
    const product = products.find(p => p.id === prodId);
    display.textContent = product ? product.qty : 0;
}

function handleOrder(e) {
    e.preventDefault();
    const client = document.getElementById('clientName').value.trim();
    const prodId = parseInt(document.getElementById('productSelect').value);
    const qty = parseFloat(document.getElementById('orderQty').value);

    const alertSuccess = document.getElementById('alertSuccess');
    const alertWarning = document.getElementById('alertWarning');
    const alertDanger = document.getElementById('alertDanger');

    [alertSuccess, alertWarning, alertDanger].forEach(a => a.style.display = 'none');

    const formData = new FormData();
    formData.append('action', 'create_order');
    formData.append('client', client);
    formData.append('product_id', prodId);
    formData.append('qty', qty);

    fetch('api.php', { method: 'POST', body: formData })
    .then(res => res.json())
    .then(res => {
        if (res.success) {
            document.getElementById('alertMsg').textContent = res.message;
            alertSuccess.style.display = 'flex';
            document.getElementById('orderForm').reset();
            fetchServerData();
        } else {
            document.getElementById('alertErrorMsg').textContent = res.message;
            alertDanger.style.display = 'flex';
        }
    });
}

function renderOrdersTable() {
    const tbody = document.getElementById('ordersTableBody');
    if (!tbody) return;

    if (orders.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" class="empty-table-msg">No se han realizado pedidos.</td></tr>';
        return;
    }

    tbody.innerHTML = '';
    orders.forEach(o => {
        tbody.innerHTML += `
            <tr>
                <td><strong>${o.client}</strong></td>
                <td>${o.product}</td>
                <td>${o.qty} kg</td>
                <td><span class="badge badge-available">${o.status}</span></td>
            </tr>
        `;
    });
}

function renderSalesTable() {
    const tbody = document.getElementById('salesTableBody');
    if (!tbody) return;

    if (salesHistory.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="empty-table-msg">No hay ventas registradas aún.</td></tr>';
        return;
    }

    tbody.innerHTML = '';
    salesHistory.forEach(s => {
        tbody.innerHTML += `
            <tr>
                <td><strong>${s.factura}</strong></td>
                <td>${s.client}</td>
                <td>${s.date}</td>
                <td>${s.product}</td>
                <td><strong>$${s.total.toFixed(2)}</strong></td>
            </tr>
        `;
    });
}

// Módulo de Despiece Dinámico
function updateParentStockInfo() {
    const select = document.getElementById('parentProductSelect');
    const display = document.getElementById('parentStockDisplay');
    if (!select || !display) return;

    const prodId = parseInt(select.value);
    const product = products.find(p => p.id === prodId);
    display.textContent = product ? product.qty : 0;
}

function initSubpartRows() {
    const container = document.getElementById('subpartsContainer');
    if (!container) return;

    container.innerHTML = '';
    addSubpartRow();
    addSubpartRow();
}

function addSubpartRow() {
    const container = document.getElementById('subpartsContainer');
    if (!container) return;

    const div = document.createElement('div');
    div.className = 'subpart-row';
    div.innerHTML = `
        <select class="form-control subpart-select" required></select>
        <input type="number" step="0.1" class="form-control subpart-qty" placeholder="Kg obtenidos" min="0" oninput="calculateLoss()" required>
        <button type="button" class="btn-delete-row" onclick="removeSubpartRow(this)"><i class="fa-solid fa-trash"></i></button>
    `;

    container.appendChild(div);
    updateSubpartOptions();
}

function removeSubpartRow(btn) {
    const rows = document.querySelectorAll('.subpart-row');
    if (rows.length > 1) {
        btn.closest('.subpart-row').remove();
        calculateLoss();
    } else {
        alert('Debe conservar al menos un sub-corte para el despiece.');
    }
}

function updateSubpartOptions() {
    const selects = document.querySelectorAll('.subpart-select');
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
    const parentWeight = parseFloat(document.getElementById('parentWeightToProcess').value) || 0;
    const qtyInputs = document.querySelectorAll('.subpart-qty');
    
    let totalObtained = 0;
    qtyInputs.forEach(input => {
        totalObtained += parseFloat(input.value) || 0;
    });

    const merma = Math.max(0, parentWeight - totalObtained);

    document.getElementById('totalObtainedDisplay').textContent = `${totalObtained.toFixed(2)} kg`;
    document.getElementById('mermaDisplay').textContent = `${merma.toFixed(2)} kg`;
}

function processDespiece(e) {
    e.preventDefault();
    const parentId = parseInt(document.getElementById('parentProductSelect').value);
    const parentWeight = parseFloat(document.getElementById('parentWeightToProcess').value);

    const rows = document.querySelectorAll('.subpart-row');
    let subparts = [];

    for (let row of rows) {
        const subId = parseInt(row.querySelector('.subpart-select').value);
        const subQty = parseFloat(row.querySelector('.subpart-qty').value);

        if (!subId || isNaN(subQty) || subQty <= 0) {
            alert('Por favor complete correctamente todos los campos de los sub-cortes.');
            return;
        }

        subparts.push({ id: subId, qty: subQty });
    }

    const formData = new FormData();
    formData.append('action', 'process_despiece');
    formData.append('parent_id', parentId);
    formData.append('parent_weight', parentWeight);
    
    subparts.forEach((sub, idx) => {
        formData.append(`subparts[${idx}][id]`, sub.id);
        formData.append(`subparts[${idx}][qty]`, sub.qty);
    });

    fetch('api.php', { method: 'POST', body: formData })
    .then(res => res.json())
    .then(res => {
        alert(res.message);
        if (res.success) {
            document.getElementById('despieceForm').reset();
            initSubpartRows();
            calculateLoss();
            fetchServerData();
        }
    });
}

function renderDespieceHistory() {
    const tbody = document.getElementById('despieceHistoryTableBody');
    if (!tbody) return;

    if (despieceHistory.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" class="empty-table-msg">No se han registrado procesos de despiece aún.</td></tr>';
        return;
    }

    tbody.innerHTML = '';
    despieceHistory.forEach(h => {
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

// Inicialización de Gráficos (Chart.js)
function initCharts() {
    const ctx1 = document.getElementById('chartMasVendidos');
    const ctx2 = document.getElementById('chartBalance');

    if (ctx1) {
        new Chart(ctx1, {
            type: 'bar',
            data: {
                labels: ['Pechuga', 'Pollo Entero', 'Muslo', 'Costilla', 'Alas'],
                datasets: [{
                    label: 'Ventas (Kg)',
                    data: [120, 95, 80, 60, 45],
                    backgroundColor: '#A30818'
                }]
            },
            options: { responsive: true, plugins: { legend: { display: false } } }
        });
    }

    if (ctx2) {
        new Chart(ctx2, {
            type: 'line',
            data: {
                labels: ['Sem 1', 'Sem 2', 'Sem 3', 'Sem 4'],
                datasets: [
                    { label: 'Ventas ($)', data: [2100, 2400, 1980, 2440], borderColor: '#008000', fill: false },
                    { label: 'Compras ($)', data: [1100, 950, 1050, 1150], borderColor: '#A30818', fill: false }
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