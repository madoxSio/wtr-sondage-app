import type { Broadcaster, ParticipantNamespace } from "./broadcaster.js";
import { ROOMS } from "./config.js";
import { addParticipant, castVote, getJoinResult, isPseudoTaken, removeParticipant } from "./state.js";
import { isRoom, parsePseudo, parseVote } from "./validation.js";

export function registerParticipantHandlers(participants: ParticipantNamespace, broadcaster: Broadcaster): void {
  participants.use((socket, next) => {
    const pseudo = parsePseudo(socket.handshake.auth.pseudo);

    if (!pseudo.ok) {
      next(new Error(pseudo.error));
      return;
    }

    if (isPseudoTaken(pseudo.data)) {
      next(new Error("Ce pseudo est déjà utilisé par un participant connecté."));
      return;
    }

    socket.data.participant = { pseudo: pseudo.data, room: null };
    next();
  });

  participants.on("connection", (socket) => {
    const participant = socket.data.participant;
    addParticipant(participant);
    socket.emit("rooms:list", [...ROOMS]);
    broadcaster.overview();

    socket.on("room:join", (room, callback) => {
      if (typeof callback !== "function") {
        return;
      }

      if (!isRoom(room)) {
        callback({ ok: false, error: "Salle inconnue." });
        return;
      }

      const previousRoom = participant.room;
      const isSwitchingRoom = previousRoom !== null && previousRoom !== room;

      if (isSwitchingRoom) {
        socket.leave(previousRoom);
      }

      socket.join(room);
      participant.room = room;

      callback({ ok: true, data: getJoinResult(room, participant.pseudo) });

      if (isSwitchingRoom) {
        broadcaster.roomMembers(previousRoom);
      }

      broadcaster.roomMembers(room);
      broadcaster.overview();
    });

    socket.on("room:leave", (callback) => {
      if (typeof callback !== "function") {
        return;
      }

      const room = participant.room;

      if (!room) {
        callback({ ok: false, error: "Vous n'êtes dans aucune salle." });
        return;
      }

      socket.leave(room);
      participant.room = null;

      callback({ ok: true, data: null });
      broadcaster.roomMembers(room);
      broadcaster.overview();
    });

    socket.on("vote:cast", (vote, callback) => {
      if (typeof callback !== "function") {
        return;
      }

      const parsedVote = parseVote(vote);

      if (!parsedVote.ok) {
        callback(parsedVote);
        return;
      }

      const result = castVote(participant, parsedVote.data.pollId, parsedVote.data.choice);

      if (!result.ok) {
        callback(result);
        return;
      }

      callback({ ok: true, data: null });
      broadcaster.pollUpdated(result.data);
    });

    socket.on("disconnect", () => {
      removeParticipant(participant.pseudo);

      if (participant.room) {
        broadcaster.roomMembers(participant.room);
      }

      broadcaster.overview();
    });
  });
}
