import type { Broadcaster, HostNamespace } from "./broadcaster.js";
import { ADMIN_TOKEN } from "./config.js";
import { closePoll, getRoomOverviews, openPoll } from "./state.js";
import type { PollView, Result } from "./types.js";
import { isRoom, parsePollDraft } from "./validation.js";

export function registerHostHandlers(hosts: HostNamespace, broadcaster: Broadcaster): void {
  function finishPoll(room: string): Result<PollView> {
    const result = closePoll(room);

    if (result.ok) {
      broadcaster.pollUpdated(result.data);
    }

    return result;
  }

  hosts.use((socket, next) => {
    if (socket.handshake.auth.token !== ADMIN_TOKEN) {
      next(new Error("Token animateur invalide."));
      return;
    }

    next();
  });

  hosts.on("connection", (socket) => {
    socket.emit("rooms:overview", getRoomOverviews());

    socket.on("poll:open", (draft, callback) => {
      if (typeof callback !== "function") {
        return;
      }

      const parsedDraft = parsePollDraft(draft);

      if (!parsedDraft.ok) {
        callback(parsedDraft);
        return;
      }

      const result = openPoll(parsedDraft.data);

      if (!result.ok) {
        callback(result);
        return;
      }

      callback({ ok: true, data: result.data.poll });
      broadcaster.pollUpdated(result.data);
    });

    socket.on("poll:close", (room, callback) => {
      if (typeof callback !== "function") {
        return;
      }

      if (!isRoom(room)) {
        callback({ ok: false, error: "Salle inconnue." });
        return;
      }

      const result = finishPoll(room);
      callback(result.ok ? { ok: true, data: result.data.poll } : result);
    });

  });
}
