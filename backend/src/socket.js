const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const userRepository = require("./repositories/userRepository");

function initializeSocket(server, options) {
  const io = new Server(server, {
    cors: {
      origin: process.env.CORS_ORIGIN || true,
      credentials: true
    }
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth && socket.handshake.auth.token;

      if (!token) {
        next(new Error("Authentication required"));
        return;
      }

      const payload = jwt.verify(token, options.jwtSecret);
      const user = await userRepository.findById(options.db, payload.sub);

      if (!user) {
        next(new Error("Invalid socket token"));
        return;
      }

      socket.user = user;
      next();
    } catch (error) {
      next(new Error("Invalid socket token"));
    }
  });

  io.on("connection", (socket) => {
    socket.join(`user:${socket.user.id}`);
    socket.emit("socket:ready", {
      userId: socket.user.id
    });
  });

  return io;
}

module.exports = {
  initializeSocket
};
