import React from 'react';
import { ProductPhoto } from './ProductPhoto.jsx';
import { Icon } from './Icon.jsx';
import { useInventory } from './InventoryContext.jsx';

function Restock({ item }) {
  const { open } = useInventory();
  return <button className="link" onClick={() => open('Restock', { ...item, id: item.productId })}>
    Restock <Icon name="right" size={15} />
  </button>;
}

export function Dashboard({ navigate }) {
  const { summary, items } = useInventory();
  const { alerts, products, stock, sold } = summary;
  const leaders = items.filter(item => item.unitsSold > 0)
    .sort((a, b) => b.unitsSold - a.unitsSold).slice(0, 4);
  const stats = [
    ['box', 'Active products', products],
    ['stock', 'Units in stock', stock],
    ['sale', 'Units sold · 7 days', sold],
    ['bell', 'Reorder alerts', alerts.length]
  ];

  return <>
    <section className="stats" aria-label="Inventory totals">
      {stats.map(([icon, label, value]) =>
        <div className="panel stat" key={icon}>
          <span><Icon name={icon} size={21} /></span>
          <div>{label}<strong>{value.toLocaleString()}</strong></div>
        </div>)}
    </section>
    {products > 0 && <div className="overview">
      <section className="panel">
        <div className="section-heading"><h2>Top sellers</h2><small>Units sold · 7 days</small></div>
        {!leaders.length && <div className="empty">No units sold in the last seven days.</div>}
        {leaders.map(item => <div className="bar-row" key={item.productId}>
          <span title={item.name}>{item.name}</span>
          <div><div style={{ width: (100 * item.unitsSold / leaders[0].unitsSold) + '%' }} /></div>
          <strong>{item.unitsSold.toLocaleString()}</strong>
        </div>)}
      </section>
      <section className="panel">
        <div className="section-heading">
          <h2>Reorder alerts</h2>
          <button className="link" onClick={() => navigate('Reorder alerts')}>View all <Icon name="right" size={15} /></button>
        </div>
        {!alerts.length && <div className="empty">All products are above their reorder points.</div>}
        {alerts.slice(0, 3).map(item => <div className="alert-row" key={item.productId}>
          <div><strong>{item.name}</strong><small>{item.stock} left · Reorder point {item.reorderPoint}</small></div>
          <Restock item={item} />
        </div>)}
      </section>
    </div>}
  </>;
}

export function Forecast({ alertsOnly }) {
  const { items, summary } = useInventory();
  const rows = alertsOnly ? summary.alerts : items;
  if (!rows.length) return <section className="panel empty">
    {items.length ? 'All products are above their reorder points.' : 'Add a product to start forecasting.'}
  </section>;

  return <section className="panel table-panel">
    <table aria-label="Demand forecast">
      <thead><tr>
        <th>Product</th><th>In stock</th><th>Sold · 7 days</th><th>Avg. daily demand</th>
        <th>Reorder point</th><th>Recommendation</th><th aria-label="Actions" />
      </tr></thead>
      <tbody>{rows.map(item => <tr key={item.productId}>
        <td><div className="product-name"><ProductPhoto product={item} /><strong>{item.name}</strong></div></td>
        <td data-label="In stock">{item.stock}</td>
        <td data-label="Sold · 7 days">{item.unitsSold}</td>
        <td data-label="Avg. daily demand">{item.averageDailyDemand.toFixed(2)}</td>
        <td data-label="Reorder point">{item.reorderPoint}</td>
        <td data-label="Recommendation">
          <span className={item.needsReorder ? 'status warn' : 'status'}>
            {item.needsReorder ? 'Reorder now' : 'Stock sufficient'}
          </span>
        </td>
        <td>{item.needsReorder && <Restock item={item} />}</td>
      </tr>)}</tbody>
    </table>
    <p className="footnote">Reorder point = average daily demand × lead time + safety stock, rounded up. Demand includes days with zero sales.</p>
  </section>;
}
