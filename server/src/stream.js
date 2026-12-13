import { Server } from 'socket.io';
import { sessions } from './auth/session.js';

export function attachStream(server, { auth, clientOrigin, simulator }) {
  const io = new Server(server, {
    serveClient: false,
    transports: ['websocket'],
    allowRequest: (req, done) => done(null, req.headers.origin === clientOrigin),
    maxHttpBufferSize: 16384,
  });
  const { verify } = sessions(auth.users, auth.secret);
  const available = () => !auth.available || auth.available();

  io.use(async (socket, next) => {
    try {
      if (!available()) return next(new Error('Unavailable'));
      const session = await verify(socket.handshake.auth?.token);
      if (!session) return next(new Error('Unauthorised'));
      const { user, expiresAt } = session;
      socket.data = { id: String(user._id), version: user.authVersion, expiresAt };
      next();
    } catch {
      next(new Error('Unavailable'));
    }
  });

  function expire(socket) {
    socket.emit('session:expired');
    socket.disconnect(true);
  }

  io.on('connection', socket => {
    const remaining = socket.data.expiresAt - Date.now();
    if (remaining <= 0) return expire(socket);
    const timer = setTimeout(() => expire(socket), remaining);
    timer.unref();
    socket.once('disconnect', () => clearTimeout(timer));
    // On login or reconnection, replay the newest committed snapshot.
    const latest = simulator.latest();
    if (latest) socket.emit('readings:batch', latest);
    else socket.emit('readings:unavailable');
  });

  async function publish(batch) {
    if (!batch || !available()) {
      io.emit('readings:unavailable');
      return;
    }
    await deliver(socket => {
      socket.emit('readings:batch', batch);
      if (batch.alertsChanged) socket.emit('alerts:changed');
    });
  }

  async function deliver(send) {
    // Recheck the account version once per connected account per event.
    // A logout, role change or account removal invalidates existing sockets.
    const accounts = new Map();
    for (const socket of io.of('/').sockets.values()) {
      const { id } = socket.data;
      if (!accounts.has(id)) accounts.set(id, []);
      accounts.get(id).push(socket);
    }
    await Promise.all(Array.from(accounts, async ([id, sockets]) => {
      let user;
      try {
        user = await auth.users.byId(id);
      } catch {
        for (const socket of sockets) socket.emit('readings:unavailable');
        return;
      }
      for (const socket of sockets) {
        if (!socket.connected) continue;
        if (!user || user.authVersion !== socket.data.version || socket.data.expiresAt <= Date.now()) {
          expire(socket);
        } else {
          send(socket);
        }
      }
    }));
  }

  return {
    publish,
    alertsChanged: () => deliver(socket => socket.emit('alerts:changed')),
    close: () => io.close(),
  };
}
