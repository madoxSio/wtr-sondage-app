import express from "express";
import { createServer } from "node:http";
import { Server } from "socket.io";
import { createBroadcaster, type HostNamespace } from "./broadcaster.js";
import { CLIENT_ORIGIN, PORT } from "./config.js";
import { registerHostHandlers } from "./hostHandlers.js";
import { registerParticipantHandlers } from "./participantHandlers.js";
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

const participants = io.of("/");
const hosts = io.of("/admin") as unknown as HostNamespace;
const broadcaster = createBroadcaster(participants, hosts);

registerParticipantHandlers(participants, broadcaster);
registerHostHandlers(hosts, participants, broadcaster);

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

httpServer.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
