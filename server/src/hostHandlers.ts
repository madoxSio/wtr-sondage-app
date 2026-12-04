import type { HostNamespace } from "./broadcaster.js";
import { ADMIN_TOKEN } from "./config.js";
import { getRoomOverviews } from "./state.js";

export function registerHostHandlers(hosts: HostNamespace): void {
  hosts.use((socket, next) => {
    if (socket.handshake.auth.token !== ADMIN_TOKEN) {
      next(new Error("Token animateur invalide."));
      return;
    }

    next();
  });

  hosts.on("connection", (socket) => {
    socket.emit("rooms:overview", getRoomOverviews());

  });
}
