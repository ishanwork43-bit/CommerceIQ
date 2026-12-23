import { io } from 'socket.io-client';

export function watchInventory(token, { status, refresh, notify, logout }, connect = io) {
  const socket = connect({ auth: { token } });
  const recent = new Set();
  let retry;

  socket.on('connect', () => {
    status('Live');
    refresh(); // Catch changes missed while offline.
  });
  socket.on('disconnect', reason => {
    if (reason === 'io server disconnect') logout('Session ended. Please sign in again.');
    else status('Reconnecting');
  });
  socket.on('connect_error', error => {
    if (error.message === 'Access denied.') {
      logout('Session ended. Please sign in again.');
      return;
    }
    status('Reconnecting');
    // Socket.IO retries network failures itself, but not a rejected handshake.
    if (!socket.active) retry = setTimeout(() => socket.connect(), 5000);
  });
  socket.on('inventory:updated', ({ eventId, reorder }) => {
    if (recent.has(eventId)) return;
    recent.add(eventId);
    if (recent.size > 100) recent.delete(recent.values().next().value);

    refresh();
    if (reorder) {
      notify(reorder.needsReorder
        ? 'Reorder ' + reorder.name + ' · ' + reorder.stock + ' left'
        : 'Reorder alert cleared for ' + reorder.name);
    }
  });

  return () => {
    clearTimeout(retry);
    socket.removeAllListeners();
    socket.disconnect();
  };
}
