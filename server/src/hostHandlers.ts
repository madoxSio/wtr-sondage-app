import type { Broadcaster, HostNamespace, ParticipantNamespace } from "./broadcaster.js";
import { ADMIN_TOKEN } from "./config.js";
import { closePoll, getRoomOverviews, openPoll } from "./state.js";
import type { PollView, Result } from "./types.js";
import { isRoom, parsePollDraft, parsePrivateMessage } from "./validation.js";

export function registerHostHandlers(
  hosts: HostNamespace,
  participants: ParticipantNamespace,
  broadcaster: Broadcaster,
): void {
  const closingTimers = new Map<string, NodeJS.Timeout>();

  function finishPoll(room: string): Result<PollView> {
    const result = closePoll(room);

    if (result.ok) {
      clearTimeout(closingTimers.get(room));
      closingTimers.delete(room);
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

      const { room, durationSeconds } = parsedDraft.data;

      if (durationSeconds !== null) {
        closingTimers.set(
          room,
          setTimeout(() => finishPoll(room), durationSeconds * 1000),
        );
      }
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

    socket.on("message:send", async (message, callback) => {
      if (typeof callback !== "function") {
        return;
      }

      const parsedMessage = parsePrivateMessage(message);

      if (!parsedMessage.ok) {
        callback(parsedMessage);
        return;
      }

      const { room, pseudo, text } = parsedMessage.data;
      const roomSockets = await participants.in(room).fetchSockets();
      const recipient = roomSockets.find((roomSocket) => roomSocket.data.participant.pseudo === pseudo);

      if (!recipient) {
        callback({ ok: false, error: "Ce participant n'est pas présent dans cette salle." });
        return;
      }

      recipient.emit("message:receive", text);
      callback({ ok: true, data: null });
    });
  });
}
