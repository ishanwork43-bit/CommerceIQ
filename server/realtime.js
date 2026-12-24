import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { createApp } from './app.js';
import { findAuthUser, verifyAccessToken, hasAccess } from './auth.js';

export function createInventoryServer(options = {}) {
  const { jwtSecret = process.env.JWT_SECRET, findUser = findAuthUser } = options;
  const app = createApp(options);
  const server = createServer(app);
  const origin = options.render && process.env.RENDER_EXTERNAL_URL;
  const io = new Server(server, {
    serveClient: false,
    maxHttpBufferSize: 20 * 1024,
    allowRequest(req, done) {
      done(null, !origin || !req.headers.origin || req.headers.origin === origin);
    }
  });

  io.use(async (socket, next) => {
    const claims = verifyAccessToken(socket.handshake.auth?.token, jwtSecret);
    if (!claims) return next(new Error('Access denied.'));
    try {
      const user = await findUser(claims.sub);
      if (!hasAccess(user, claims) || claims.exp * 1000 <= Date.now()) {
        return next(new Error('Access denied.'));
      }
      socket.data.claims = claims;
      socket.data.expires = claims.exp * 1000;
      next();
    } catch {
      next(new Error('Authentication unavailable.'));
    }
  });

  io.on('connection', socket => {
    socket.join('shop:' + socket.data.claims.sub);
    const timer = setTimeout(() => socket.disconnect(true), socket.data.expires - Date.now());
    socket.once('disconnect', () => clearTimeout(timer));
  });

  async function broadcast(change, shopId) {
    const room = io.in('shop:' + shopId);
    const sockets = await room.fetchSockets();
    if (!sockets.length) return;
    const user = await findUser(shopId);
    for (const socket of sockets) {
      if (!hasAccess(user, socket.data.claims) || socket.data.expires <= Date.now()) {
        socket.disconnect(true);
      } else if (socket.connected) {
        socket.emit('inventory:updated', change);
      }
    }
  }

  // Preserve commit notification order while account checks run asynchronously.
  let pending = Promise.resolve();
  function enqueue(change, shopId) {
    pending = pending.then(() => broadcast(change, shopId)).catch(() => {
      console.error('Inventory notification failed.');
    });
  }

  const events = app.locals.inventoryEvents;
  const disconnectShop = id => io.in('shop:' + id).disconnectSockets(true);
  events.on('account:disabled', disconnectShop);
  const types = ['sale:recorded', 'stock:updated', 'product:created', 'product:updated', 'product:archived'];
  for (const type of types) events.on(type, enqueue);
  server.once('close', () => {
    events.off('account:disabled', disconnectShop);
    for (const type of types) events.off(type, enqueue);
  });
  return { app, server, io };
}
