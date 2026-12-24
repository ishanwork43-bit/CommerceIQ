import React, { useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { request } from './api.js';
import { InventoryContext, useInventory, useInventorySync, useLoad } from './InventoryContext.jsx';
import { summarize } from './inventory.js';
import { Brand, Icon } from './Icon.jsx';
import ThemeToggle from './ThemeToggle.jsx';
import Login from './Login.jsx';
import { Dashboard, Forecast } from './Overview.jsx';
import UserManagement from './UserManagement.jsx';
import Products from './Products.jsx';
import InventoryDialog from './InventoryDialog.jsx';
import './style.css';

const pages = { Dashboard: 'grid', Products: 'box', Forecast: 'chart', 'Reorder alerts': 'bell' };

function Sidebar({ session, logout, current, navigate }) {
  const { email, role, shopName } = session;
  const links = role === 'superadmin' ? { ...pages, 'User Management': 'users' } : pages;
  const { summary, connection } = useInventory();
  return <aside>
    <Brand />
    <nav aria-label="Inventory">
      {Object.entries(links).map(([name, icon]) =>
        <button key={name} aria-current={current === name ? 'page' : undefined} onClick={() => navigate(name)}>
          <Icon name={icon} size={20} />{name}
          {icon === 'bell' && summary && <span>{summary.alerts.length}</span>}
        </button>)}
    </nav>
    <div className="account">
      <span className="session-tools">
        <span role="status" className={'connection' + (connection === 'Live' ? ' live' : '')}>{connection}</span>
        <ThemeToggle />
      </span>
      <span className="avatar">{email[0].toUpperCase()}</span>
      <div><strong title={shopName}>{role === 'superadmin' ? 'Super Admin' : shopName}</strong><small title={email}>{email}</small></div>
      <button className="icon" title="Log out" aria-label="Log out" onClick={() => logout()}><Icon name="exit" /></button>
    </div>
  </aside>;
}

function Workspace({ session, logout, api }) {
  const [page, setPage] = useState('Dashboard');
  const managing = session.role === 'superadmin' && page === 'User Management';
  const [dialog, setDialog] = useState(null);
  const [notice, setNotice] = useState('');
  const { connection, revision, refresh } = useInventorySync(session.token, setNotice, logout);
  const { data, loading, error } = useLoad(api, '/inventory/forecast', revision);
  const summary = data && summarize(data.items);

  function open(action, product) { setDialog({ action, product }); }
  function navigate(name) {
    setPage(name);
    window.scrollTo(0, 0);
  }
  function saved(text) {
    setDialog(null);
    setNotice(text);
    refresh();
  }

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 4500);
    return () => clearTimeout(timer);
  }, [notice]);

  return <InventoryContext.Provider value={{ summary, items: data?.items, api, revision, open, refresh, connection }}>
    <Sidebar session={session} current={page} navigate={navigate} logout={logout} />
    <main className="workspace">
      <header>
        <div>
          <h1>{page}</h1>
          <p>{managing && 'Manage access to registered shops'}
            {page === 'Dashboard' && session.shopName}
            {page === 'Products' && 'Manage stock levels and product details'}
            {page === 'Forecast' && 'Demand based on the last seven calendar days'}
            {page === 'Reorder alerts' && 'Products at or below their forecast reorder point'}</p>
        </div>
        {managing ? <button onClick={refresh}><Icon name="refresh" />Refresh accounts</button> :
        <div className="actions">
          <button className="icon" aria-label="Refresh inventory" title="Refresh inventory"
            onClick={refresh} disabled={loading}><Icon name="refresh" /></button>
          <button onClick={() => open('Record sale')} disabled={!summary?.products}>
            <Icon name="sale" />Record sale
          </button>
          <button className="primary" onClick={() => open('Add product')}><Icon name="plus" />Add product</button>
        </div>}
      </header>
      {managing && <UserManagement />}
      {!managing && loading && !data && <p role="status">Loading inventory…</p>}
      {!managing && error && <div className="error" role="alert">{error} <button onClick={refresh}>Retry</button></div>}
      {data && page === 'Dashboard' && <Dashboard navigate={navigate} />}
      {(page === 'Products' || page === 'Dashboard') && <Products />}
      {data && (page === 'Forecast' || page === 'Reorder alerts') &&
        <Forecast alertsOnly={page === 'Reorder alerts'} />}
      {notice && <div className="notice" role="status"><Icon name="check" />{notice}</div>}
      {dialog && <InventoryDialog {...dialog} close={() => setDialog(null)} saved={saved} />}
    </main>
  </InventoryContext.Provider>;
}

function App() {
  const [session, setSession] = useState(null);
  const [message, setMessage] = useState('');
  const logout = useCallback((reason = '') => {
    setMessage(reason);
    setSession(null);
  }, []);
  const api = useCallback(async (path, options) => {
    try {
      return await request(path, { ...options, token: session.token });
    } catch (error) {
      if (error.status === 401 || error.status === 403) logout('Session ended. Please sign in again.');
      throw error;
    }
  }, [session, logout]);

  return session
    ? <Workspace session={session} logout={logout} api={api} />
    : <Login onLogin={setSession} message={message} />;
}

createRoot(document.getElementById('root')).render(<App />);
