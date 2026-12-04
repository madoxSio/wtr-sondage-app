import express from "express";
import { createServer } from "node:http";
import { Server } from "socket.io";
import { CLIENT_ORIGIN, PORT } from "./config.js";
import type {
  NoEvents,
  ParticipantSocketData,
  ParticipantToServerEvents,
  ServerToParticipantEvents,
} from "./types.js";

const app = express();
const httpServer = createServer(app);
const io = new Server<ParticipantToServerEvents, ServerToParticipantEvents, NoEvents, ParticipantSocketData>(
  httpServer,
  {
    cors: { origin: CLIENT_ORIGIN },
    transports: ["websocket"],
  },
);

io.on("connection", (socket) => {
  console.log(`Socket connected: ${socket.id}`);

  socket.on("disconnect", () => {
    console.log(`Socket disconnected: ${socket.id}`);
  });
});

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

httpServer.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
