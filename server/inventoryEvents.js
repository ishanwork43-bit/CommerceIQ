import { randomUUID } from 'node:crypto';

// Publish only after the write (including any transaction retries) has finished.
export function publishChange(req, type, productId, reorder = null) {
  const events = req.app.locals.inventoryEvents;
  const change = { eventId: randomUUID(), type, productId: String(productId), reorder };
  try {
    events.emit(type, change, req.shopId);
    if (reorder) events.emit('reorder:changed', change, req.shopId);
  } catch {
    // A broken listener must not make the client retry a committed sale.
    console.error('Inventory event handler failed.');
  }
}
