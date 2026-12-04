import type { Namespace } from "socket.io";
import { getRoomMembers, getRoomOverviews } from "./state.js";
import type {
  HostToServerEvents,
  NoEvents,
  ParticipantSocketData,
  ParticipantToServerEvents,
  PollView,
  ServerToHostEvents,
  ServerToParticipantEvents,
} from "./types.js";

export type ParticipantNamespace = Namespace<
  ParticipantToServerEvents,
  ServerToParticipantEvents,
  NoEvents,
  ParticipantSocketData
>;

export type HostNamespace = Namespace<HostToServerEvents, ServerToHostEvents, NoEvents, NoEvents>;

export function createBroadcaster(participants: ParticipantNamespace, hosts: HostNamespace) {
  function overview(): void {
    hosts.emit("rooms:overview", getRoomOverviews());
  }

  function roomMembers(room: string): void {
    participants.to(room).emit("room:members", getRoomMembers(room));
  }

  function pollUpdated(view: PollView): void {
    participants.to(view.poll.room).emit("poll:update", view);
    overview();
  }

  return { overview, roomMembers, pollUpdated };
}

export type Broadcaster = ReturnType<typeof createBroadcaster>;
