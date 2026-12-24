import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { createApp } from './app.js';
import { findAuthUser, verifyAccessToken } from './auth.js';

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
    if (claims?.role !== 'admin') return next(new Error('Access denied.'));
    try {
      const user = await findUser(claims.sub);
      if (user?.role !== 'admin' || claims.exp * 1000 <= Date.now()) {
        return next(new Error('Access denied.'));
      }
      socket.data.userId = claims.sub;
      socket.data.expires = claims.exp * 1000;
      next();
    } catch {
      next(new Error('Authentication unavailable.'));
    }
  });

  io.on('connection', socket => {
    const timer = setTimeout(() => socket.disconnect(true), socket.data.expires - Date.now());
    socket.once('disconnect', () => clearTimeout(timer));
  });

  // Check access again before delivery, including accounts removed since login.
  async function broadcast(change) {
    const accounts = new Map();
    const clients = [...io.sockets.sockets.values()];
    for (const socket of clients) {
      const { userId } = socket.data;
      if (!accounts.has(userId)) accounts.set(userId, await findUser(userId));
      const user = accounts.get(userId);
      if (user?.role !== 'admin' || socket.data.expires <= Date.now()) {
        socket.disconnect(true);
      } else if (socket.connected) {
        socket.emit('inventory:updated', change);
      }
    }
  }

  // Preserve commit notification order while account checks run asynchronously.
  let pending = Promise.resolve();
  function enqueue(change) {
    pending = pending.then(() => broadcast(change)).catch(() => {
      console.error('Inventory notification failed.');
    });
  }

  const events = app.locals.inventoryEvents;
  const types = ['sale:recorded', 'stock:updated', 'product:created', 'product:updated', 'product:archived'];
  for (const type of types) events.on(type, enqueue);
  server.once('close', () => {
    for (const type of types) events.off(type, enqueue);
  });
  return { app, server, io };
}
