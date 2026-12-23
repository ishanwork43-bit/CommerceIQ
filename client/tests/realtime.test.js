import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { watchInventory } from '../src/realtime.js';

test('one listener handles reconnects, duplicate events and logout cleanup', () => {
  const socket = new EventEmitter();
  let disconnected = false;
  socket.disconnect = () => { disconnected = true; };
  const notifications = [];
  const states = [];
  let refreshes = 0;
  const stop = watchInventory('test', {
    notify: text => notifications.push(text),
    refresh: () => refreshes++,
    status: value => states.push(value)
  }, () => socket);
  socket.emit('connect');
  const change = { eventId: 'one', reorder: { name: 'Cable', stock: 3, needsReorder: true } };
  socket.emit('inventory:updated', change);
  socket.emit('disconnect', 'transport close');
  socket.emit('connect');
  socket.emit('inventory:updated', change);
  socket.emit('inventory:updated', { eventId: 'two', reorder: null });
  assert.deepEqual(states, ['Live', 'Reconnecting', 'Live']);
  assert.equal(refreshes, 4);
  assert.deepEqual(notifications, ['Reorder Cable · 3 left']);
  assert.equal(socket.listenerCount('inventory:updated'), 1);
  stop();
  assert.ok(disconnected);
  assert.equal(socket.listenerCount('inventory:updated'), 0);
});
