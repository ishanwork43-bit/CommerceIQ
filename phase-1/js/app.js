import { calculateForecast, dayKey } from './forecast.js';
import { addReceivedStock } from './inventory.js';
import { loadState, saveState, clearState, sampleState } from './storage.js';

const productForm = document.querySelector('#product-form');
const saleForm = document.querySelector('#sale-form');
const restockForm = document.querySelector('#restock-form');
const saleProduct = document.querySelector('#sale-product');
const restockProduct = document.querySelector('#restock-product');
const saleDate = document.querySelector('#sale-date');
const message = document.querySelector('#message');

let state;
try {
  state = loadState();
} catch (error) {
  // Do not silently overwrite browser data if an old value is corrupted.
  state = null;
  showMessage(error.message, true);
  productForm.querySelector('button[type="submit"]').disabled = true;
  saleForm.querySelector('button[type="submit"]').disabled = true;
  restockForm.querySelector('button[type="submit"]').disabled = true;
}

saleDate.max = dayKey(new Date());
saleDate.value = saleDate.max;

function showMessage(text, isError = false) {
  message.hidden = false;
  message.textContent = text;
  message.classList.toggle('error', isError);
}

function readNonNegativeInteger(value, label, minimum = 0) {
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < minimum) {
    throw new Error(`${label} must be a whole number of at least ${minimum}.`);
  }
  return number;
}

function makeCell(row, text) {
  const cell = document.createElement('td');
  cell.textContent = text;
  row.append(cell);
  return cell;
}

function render() {
  if (!state) return;

  const forecasts = state.products.map(product => ({
    product,
    forecast: calculateForecast(product, state.sales)
  }));

  document.querySelector('#product-count').textContent = state.products.length;
  document.querySelector('#stock-total').textContent = state.products.reduce((sum, p) => sum + p.stock, 0);
  document.querySelector('#sales-total').textContent = forecasts.reduce((sum, row) => sum + row.forecast.unitsSold, 0);
  document.querySelector('#alert-count').textContent = forecasts.filter(row => row.forecast.needsReorder).length;

  saleProduct.replaceChildren(new Option('Choose product', ''));
  restockProduct.replaceChildren(new Option('Choose product', ''));
  for (const product of state.products) {
    const label = `${product.name} (${product.stock} left)`;
    saleProduct.add(new Option(label, product.id));
    restockProduct.add(new Option(label, product.id));
  }

  const table = document.querySelector('#product-table');
  table.replaceChildren();
  for (const { product, forecast } of forecasts) {
    const row = document.createElement('tr');
    makeCell(row, product.name);
    makeCell(row, String(product.stock));
    makeCell(row, String(forecast.unitsSold));
    makeCell(row, forecast.averageDailyDemand.toFixed(2));
    makeCell(row, String(forecast.reorderPoint));
    const status = makeCell(row, forecast.needsReorder ? 'Reorder now' : 'Healthy');
    status.className = forecast.needsReorder ? 'status warning' : 'status good';
    table.append(row);
  }
  if (!forecasts.length) addEmptyRow(table, 6, 'No products yet. Add one above or load sample data.');

  const salesTable = document.querySelector('#sales-table');
  salesTable.replaceChildren();
  for (const sale of [...state.sales].sort((a, b) => b.date.localeCompare(a.date))) {
    const row = document.createElement('tr');
    const product = state.products.find(item => item.id === sale.productId);
    makeCell(row, sale.date);
    makeCell(row, product?.name ?? 'Unknown product');
    makeCell(row, String(sale.quantity));
    salesTable.append(row);
  }
  if (!state.sales.length) addEmptyRow(salesTable, 3, 'No sales recorded yet.');
}

function addEmptyRow(table, columns, text) {
  const row = document.createElement('tr');
  const cell = makeCell(row, text);
  cell.colSpan = columns;
  cell.className = 'empty';
  table.append(row);
}

productForm.addEventListener('submit', event => {
  event.preventDefault();
  if (!state) return;

  try {
    const form = new FormData(productForm);
    const name = String(form.get('name')).trim();
    const sku = String(form.get('sku')).trim().toUpperCase();
    if (!name || !sku) throw new Error('Product name and SKU are required.');
    if (state.products.some(product => product.sku === sku)) {
      throw new Error('This SKU is already in use. Use a unique product code.');
    }

    const product = {
      id: crypto.randomUUID(),
      name,
      sku,
      stock: readNonNegativeInteger(form.get('stock'), 'Stock'),
      leadTimeDays: readNonNegativeInteger(form.get('leadTimeDays'), 'Lead time', 1),
      safetyStock: readNonNegativeInteger(form.get('safetyStock'), 'Safety stock')
    };
    if (product.leadTimeDays > 365) throw new Error('Lead time must not exceed 365 days.');
    state.products.push(product);
    saveState(state);
    render();
    productForm.reset();
    showMessage(`${name} added. Record some sales to see its demand forecast.`);
  } catch (error) {
    showMessage(error.message, true);
  }
});

saleForm.addEventListener('submit', event => {
  event.preventDefault();
  if (!state) return;

  try {
    const form = new FormData(saleForm);
    const product = state.products.find(item => item.id === form.get('productId'));
    if (!product) throw new Error('Choose an existing product first.');

    const quantity = readNonNegativeInteger(form.get('quantity'), 'Sale quantity', 1);
    const date = String(form.get('date'));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > dayKey(new Date())) {
      throw new Error('Choose a valid sale date that is not in the future.');
    }
    // In Phase 2 this check and update must be atomic on the server.
    if (quantity > product.stock) {
      throw new Error(`Only ${product.stock} units left. This sale would oversell the product.`);
    }

    product.stock -= quantity;
    state.sales.push({ id: crypto.randomUUID(), productId: product.id, quantity, date });
    saveState(state);
    render();
    saleForm.reset();
    saleDate.value = dayKey(new Date());
    showMessage(`Recorded ${quantity} unit(s) of ${product.name}. Inventory updated.`);
  } catch (error) {
    showMessage(error.message, true);
  }
});

restockForm.addEventListener('submit', event => {
  event.preventDefault();
  if (!state) return;

  try {
    const form = new FormData(restockForm);
    const product = state.products.find(item => item.id === form.get('productId'));
    if (!product) throw new Error('Choose an existing product first.');

    const quantity = readNonNegativeInteger(form.get('quantity'), 'Received quantity', 1);
    const newStock = addReceivedStock(product.stock, quantity);

    // Save the next state before showing it, so a storage error leaves the UI unchanged.
    const nextState = {
      ...state,
      products: state.products.map(item =>
        item.id === product.id ? { ...item, stock: newStock } : item
      )
    };
    saveState(nextState);
    state = nextState;
    render();
    restockForm.reset();
    showMessage(`Added ${quantity} unit(s) of ${product.name}. New stock: ${newStock}.`);
  } catch (error) {
    showMessage(error.message, true);
  }
});

document.querySelector('#load-demo').addEventListener('click', () => {
  if (state?.products.length && !confirm('Replace your current products and sales with synthetic sample data?')) return;
  state = sampleState();
  saveState(state);
  productForm.querySelector('button[type="submit"]').disabled = false;
  saleForm.querySelector('button[type="submit"]').disabled = false;
  restockForm.querySelector('button[type="submit"]').disabled = false;
  render();
  showMessage('Sample data loaded. Try finding which products need a reorder.');
});

document.querySelector('#clear-data').addEventListener('click', () => {
  if (!confirm('Delete the products and sales stored by this browser demo?')) return;
  clearState();
  state = { products: [], sales: [] };
  productForm.querySelector('button[type="submit"]').disabled = false;
  saleForm.querySelector('button[type="submit"]').disabled = false;
  restockForm.querySelector('button[type="submit"]').disabled = false;
  render();
  showMessage('Browser demo data cleared.');
});

render();
