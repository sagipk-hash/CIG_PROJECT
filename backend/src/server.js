require("dotenv").config();

const { createApp } = require("./app");
const pool = require("./db/pool");
const { initializeSocket } = require("./socket");
const { createSocketNotificationService } = require("./services/notificationService");

const port = Number(process.env.PORT || 4000);
const app = createApp({ db: pool });

const server = app.listen(port, "0.0.0.0", () => {
  console.log(`Event Media Platform API listening on port ${port}`);
});
const io = initializeSocket(server, {
  db: pool,
  jwtSecret: process.env.JWT_SECRET
});
app.locals.notificationService = createSocketNotificationService(io);

async function shutdown() {
  server.close(async () => {
    io.close();
    await pool.end();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
