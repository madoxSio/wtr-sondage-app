import type { Broadcaster, ParticipantNamespace } from "./broadcaster.js";
import { ROOMS } from "./config.js";
import { addParticipant, isPseudoTaken, removeParticipant } from "./state.js";
import { parsePseudo } from "./validation.js";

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

    socket.on("disconnect", () => {
      removeParticipant(participant.pseudo);

      if (participant.room) {
        broadcaster.roomMembers(participant.room);
      }

      broadcaster.overview();
    });
  });
}
