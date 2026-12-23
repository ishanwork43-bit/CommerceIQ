import React, { useEffect, useState } from 'react';
import { ProductPhoto } from './ProductPhoto.jsx';
import { Icon } from './Icon.jsx';
import { useInventory, useLoad } from './InventoryContext.jsx';
import { productQuery, stockStatus } from './inventory.js';

function ProductRow({ product }) {
  const { open } = useInventory();
  const status = stockStatus(product);
  const color = product.stock === 0 ? 'danger' : product.stock <= product.safetyStock ? 'warn' : '';
  return <tr>
    <td><div className="product-name"><ProductPhoto product={product} /><strong>{product.name}</strong></div></td>
    <td data-label="SKU">{product.sku}</td>
    <td data-label="Stock">{product.stock.toLocaleString()}</td>
    <td data-label="Status"><span className={'status ' + color}>{status}</span></td>
    <td data-label="Lead time">{product.leadTimeDays} {product.leadTimeDays === 1 ? 'day' : 'days'}</td>
    <td data-label="Safety stock">{product.safetyStock}</td>
    <td><div className="row-actions">
      <button className="link" onClick={() => open('Restock', product)}>Restock</button>
      <button className="icon" aria-label={'Edit ' + product.name} title="Edit product"
        onClick={() => open('Edit product', product)}><Icon name="edit" size={16} /></button>
      <button className="icon" aria-label={'Archive ' + product.name} title="Archive product"
        onClick={() => open('Archive product', product)}><Icon name="archive" size={16} /></button>
    </div></td>
  </tr>;
}

const initial = { page: 1, limit: 10, search: '', status: '', sort: 'name', order: 'asc' };

export default function Products() {
  const { api, refresh, revision, open } = useInventory();
  const [filters, setFilters] = useState(initial);
  const [search, setSearch] = useState('');
  const { data, loading, error } = useLoad(api, productQuery(filters), revision);
  const pagination = data?.pagination;

  function update(changes) {
    setFilters(previous => ({ ...previous, page: 1, ...changes }));
  }

  function resetFilters() {
    setSearch('');
    setFilters(initial);
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      if (search !== filters.search) update({ search });
    }, 250);
    return () => clearTimeout(timer);
  }, [search, filters.search]);

  // Archiving the last item on a page can reduce the page count.
  useEffect(() => {
    if (pagination && filters.page > Math.max(1, pagination.totalPages)) {
      update({ page: Math.max(1, pagination.totalPages) });
    }
  }, [pagination, filters.page]);

  return <section className="panel table-panel">
    <div className="toolbar">
      <h2>Product inventory</h2>
      <div className="input-icon">
        <Icon name="search" />
        <input type="search" aria-label="Search products" placeholder="Search name or SKU"
          maxLength={60} value={search} onChange={e => setSearch(e.target.value)} />
      </div>
      <select aria-label="Stock status" value={filters.status} onChange={e => update({ status: e.target.value })}>
        <option value="">All statuses</option>
        <option value="in-stock">In stock</option>
        <option value="low-stock">Low stock</option>
        <option value="out-of-stock">Out of stock</option>
      </select>
      <select aria-label="Sort products" value={filters.sort + '-' + filters.order} onChange={e => {
        const [sort, order] = e.target.value.split('-');
        update({ sort, order });
      }}>
        <option value="name-asc">Name A–Z</option>
        <option value="name-desc">Name Z–A</option>
        <option value="stock-asc">Stock: low first</option>
        <option value="stock-desc">Stock: high first</option>
      </select>
      <button className="link" onClick={resetFilters}>Reset filters</button>
    </div>
    {loading && !data && <div className="empty" role="status">Loading products…</div>}
    {error && <div className="error" role="alert">{error} <button onClick={refresh}>Retry</button></div>}
    {data && !data.items.length && <div className="empty">
      {filters.search.trim() || filters.status
        ? <>No matching products. <button className="link" onClick={resetFilters}>Clear filters</button></>
        : <>No active products. <button className="link" onClick={() => open('Add product')}>Add your first product</button></>}
    </div>}
    {data && data.items.length > 0 && <>
      <table aria-label="Product inventory">
        <thead><tr>
          <th>Product</th><th>SKU</th><th>Stock</th><th>Status</th><th>Lead time</th><th>Safety stock</th><th>Actions</th>
        </tr></thead>
        <tbody>{data.items.map(product => <ProductRow product={product} key={product.id} />)}</tbody>
      </table>
      <footer>
        <span>{pagination.totalRecords} {pagination.totalRecords === 1 ? 'product' : 'products'}</span>
        <select aria-label="Products per page" value={filters.limit} onChange={e => update({ limit: Number(e.target.value) })}>
          {[10, 25, 50, 100].map(limit => <option key={limit} value={limit}>{limit} per page</option>)}
        </select>
        <div>
          <button disabled={filters.page === 1} aria-label="Previous page"
            onClick={() => update({ page: filters.page - 1 })}><Icon name="left" /></button>
          Page {pagination.currentPage} of {pagination.totalPages}
          <button disabled={filters.page >= pagination.totalPages} aria-label="Next page"
            onClick={() => update({ page: filters.page + 1 })}><Icon name="next" /></button>
        </div>
      </footer>
    </>}
  </section>;
}
