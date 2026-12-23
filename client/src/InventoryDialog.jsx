import React, { useEffect, useRef, useState } from 'react';
import { dayKey } from '../../phase-1/js/forecast.js';
import { restockBody } from './inventory.js';
import { useInventory, useLoad } from './InventoryContext.jsx';
import { PhotoField, savePhoto } from './ProductPhoto.jsx';
import { Icon } from './Icon.jsx';

function ProductFields({ product }) {
  return <>
    <label>Product name
      <input name="name" required maxLength={60} defaultValue={product?.name} />
    </label>
    <label>SKU
      <input name="sku" required minLength={2} maxLength={24} pattern="[A-Za-z0-9\-]{2,24}"
        title="Use 2–24 letters, numbers or hyphens" defaultValue={product?.sku} />
    </label>
    {!product && <label>Initial stock<input name="stock" type="number" min="0" required /></label>}
    <div className="pair">
      <label>Lead time (days)
        <input name="leadTimeDays" type="number" min="1" max="365" required defaultValue={product?.leadTimeDays} />
      </label>
      <label>Safety stock
        <input name="safetyStock" type="number" min="0" required defaultValue={product?.safetyStock} />
      </label>
    </div>
  </>;
}

function SaleFields({ value, change, detail }) {
  const { items = [] } = useInventory();
  const today = dayKey(new Date());
  const product = detail.data?.product;
  const quantity = Number(value.quantity);
  const showRemaining = product && !detail.loading && Number.isSafeInteger(quantity)
    && quantity > 0 && quantity <= product.stock;
  return <>
    <label>Product
      <select value={value.productId} onChange={e => change({ ...value, productId: e.target.value })} required>
        <option value="">Select a product</option>
        {items.map(item => <option key={item.productId} value={item.productId} disabled={!item.stock}>
          {item.name} · {item.stock} in stock
        </option>)}
      </select>
    </label>
    {value.productId && detail.loading && <small role="status">Checking stock…</small>}
    {detail.error && <p className="error" role="alert">{detail.error}</p>}
    {product && <small role="status">
      SKU {product.sku} · {product.stock} available
      {showRemaining && ` · Remaining stock: ${product.stock - quantity}`}
    </small>}
    <div className="pair">
      <label>Quantity sold
        <input type="number" min="1" required value={value.quantity}
          onChange={e => change({ ...value, quantity: e.target.value })} />
      </label>
      <label>Sale date
        <input type="date" required max={today} value={value.date}
          onChange={e => change({ ...value, date: e.target.value })} />
      </label>
    </div>
    {!items.some(item => item.stock > 0) && <p>All products are out of stock. Restock a product first.</p>}
  </>;
}

export default function InventoryDialog({ action, product, close, saved }) {
  const { api, refresh, revision } = useInventory();
  const dialog = useRef(null);
  const [sale, setSale] = useState({ productId: '', quantity: '', date: dayKey(new Date()) });
  const detail = useLoad(api, sale.productId ? '/products/' + sale.productId : null, revision);
  // Undefined keeps the existing photo, null removes it, a File replaces it.
  const [photo, setPhoto] = useState(undefined);
  const [photoError, setPhotoError] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [stale, setStale] = useState(false);

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  function dismiss() {
    if (busy) return;
    close();
    if (stale) refresh();
  }

  async function submit(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    const path = product ? '/products/' + product.id : '/products';
    let detailsSaved = false;
    setBusy(true);
    setError('');
    try {
      if (action === 'Archive product') {
        await api(path, { method: 'DELETE' });
        saved('Product archived');
      } else if (action === 'Restock') {
        const body = restockBody(product.stock, Number(fields.received));
        await api(path, { method: 'PATCH', body });
        saved('Stock updated');
      } else if (action === 'Record sale') {
        const quantity = Number(sale.quantity);
        const selected = detail.data?.product;
        if (!selected?.stock) throw new Error('Select a product with available stock.');
        if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > selected.stock) {
          throw new Error('Enter a whole quantity between 1 and ' + selected.stock + '.');
        }
        await api('/sales', { method: 'POST', body: { ...sale, quantity } });
        saved('Sale recorded');
      } else {
        if (!fields.name.trim()) throw new Error('Enter a product name.');
        const body = {
          name: fields.name.trim(), sku: fields.sku.toUpperCase(),
          leadTimeDays: Number(fields.leadTimeDays), safetyStock: Number(fields.safetyStock)
        };
        if (!product) body.stock = Number(fields.stock);
        let id = product?.id;
        if (!product || Object.keys(body).some(key => body[key] !== product[key])) {
          const result = await api(path, { method: product ? 'PATCH' : 'POST', body });
          id = result.product.id;
          detailsSaved = true;
        }
        if (photo !== undefined) await savePhoto(api, id, photo);
        saved(product ? 'Product updated' : 'Product added');
      }
    } catch (err) {
      if (detailsSaved) {
        setError('Product details saved. Image change failed. ' + err.message + ' Reopen Edit to retry.');
        setStale(true);
      } else {
        setError(err.message);
        setStale(err.status === 404 || (err.status === 409 && ['Restock', 'Record sale'].includes(action)));
      }
      setBusy(false);
    }
  }

  return <dialog ref={dialog} aria-labelledby="action-title" onCancel={e => { e.preventDefault(); dismiss(); }}>
    <form onSubmit={submit}>
      <div className="section-heading">
        <h2 id="action-title">{action}</h2>
        <button type="button" className="icon" aria-label="Close" onClick={dismiss} disabled={busy}><Icon name="close" /></button>
      </div>
      <fieldset disabled={busy}>
        {action === 'Archive product' &&
          <p>Archive <strong>{product.name}</strong>? It will leave active inventory and forecasts. Sales history stays intact and the SKU remains reserved.</p>}
        {action === 'Restock' && <>
          <p><strong>{product.name}</strong> · {product.stock} in stock</p>
          <label>Units received<input name="received" type="number" min="1" required /></label>
        </>}
        {action === 'Record sale' && <SaleFields value={sale} change={setSale} detail={detail} />}
        {(action === 'Edit product' || action === 'Add product') && <>
          <PhotoField product={product} photo={photo} setPhoto={setPhoto} error={photoError} setError={setPhotoError} />
          <ProductFields product={product} />
        </>}
      </fieldset>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="actions">
        <button type="button" disabled={busy} onClick={dismiss}>{stale ? 'Close and refresh' : 'Cancel'}</button>
        <button disabled={busy || stale || Boolean(photoError) || Boolean(sale.productId && (detail.loading || !detail.data))} className={action === 'Archive product' ? 'remove' : 'primary'}>
          {busy ? 'Saving…' : action === 'Edit product' ? 'Save changes' : action}
        </button>
      </div>
    </form>
  </dialog>;
}
