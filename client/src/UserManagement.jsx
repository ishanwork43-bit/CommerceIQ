import React, { useState } from 'react';
import { useInventory, useLoad } from './InventoryContext.jsx';
import { Icon } from './Icon.jsx';

export default function UserManagement() {
  const { api, revision, refresh } = useInventory();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const query = new URLSearchParams({ page, search });
  const { data, loading, error } = useLoad(api, '/users?' + query, revision);

  async function changeStatus(user) {
    if (user.active && !window.confirm('Deactivate ' + user.shopName + '? This will sign the owner out.')) return;
    setBusy(true);
    setMessage('');
    try {
      await api('/users/' + user._id, { method: 'PATCH', body: { active: !user.active } });
      refresh();
    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  }

  return <>
    {data && <section className="stats user-stats" aria-label="Shop totals">
      <div className="panel stat"><div>Registered shops<strong>{data.counts.total}</strong></div></div>
      <div className="panel stat"><div>Active accounts<strong>{data.counts.active}</strong></div></div>
      <div className="panel stat"><div>Disabled accounts<strong>{data.counts.disabled}</strong></div></div>
    </section>}
    <section className="panel table-panel">
      <div className="toolbar">
        <h2>Shopkeepers</h2>
        <div className="input-icon">
          <Icon name="search" />
          <input type="search" aria-label="Search accounts" placeholder="Owner, shop or email"
            maxLength={100} value={search} onChange={event => {
              setSearch(event.target.value);
              setPage(1);
            }} />
        </div>
      </div>
      {loading && !data && <p className="empty" role="status">Loading accounts…</p>}
      {(message || error) && <p className="error" role="alert">{message || error}</p>}
      {data && !data.items.length && <p className="empty">{search ? 'No matching accounts.' : 'No registered shops yet.'}</p>}
      {data && data.items.length > 0 && <>
        <table aria-label="Shopkeepers">
          <thead><tr><th>Owner</th><th>Shop</th><th>Email</th><th>Registered</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>{data.items.map(user => <tr key={user._id}>
            <td data-label="Owner"><strong>{user.ownerName}</strong></td>
            <td data-label="Shop">{user.shopName}</td>
            <td data-label="Email">{user.email}</td>
            <td data-label="Registered">{new Date(user.createdAt).toLocaleDateString()}</td>
            <td data-label="Status"><span className={user.active ? 'status' : 'status warn'}>
              {user.active ? 'Active' : 'Disabled'}
            </span></td>
            <td><button className={user.active ? 'link remove-photo' : 'link'}
              disabled={busy || loading} onClick={() => changeStatus(user)}>
              {user.active ? 'Deactivate' : 'Activate'}
            </button></td>
          </tr>)}</tbody>
        </table>
        <footer>
          <span>{data.pagination.totalRecords} accounts</span>
          <div>
            <button disabled={page === 1} aria-label="Previous page" onClick={() => setPage(page - 1)}><Icon name="left" /></button>
            Page {page} of {data.pagination.totalPages}
            <button disabled={page >= data.pagination.totalPages} aria-label="Next page" onClick={() => setPage(page + 1)}><Icon name="next" /></button>
          </div>
        </footer>
      </>}
    </section>
  </>;
}
