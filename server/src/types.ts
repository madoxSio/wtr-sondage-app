export type Participant = {
  pseudo: string;
  room: string | null;
};

export type Poll = {
  id: number;
  room: string;
  question: string;
  choices: string[];
  open: boolean;
};

export type Vote = {
  pollId: Poll["id"];
  pseudo: Participant["pseudo"];
  choice: string;
};

export type PollDraft = Pick<Poll, "room" | "question" | "choices"> & {
  durationSeconds: number | null;
};

export type PollResults = Record<string, number>;

export type PollView = {
  poll: Poll;
  results: PollResults;
  endsAt: number | null;
};

export type JoinResult = {
  poll: PollView | null;
  votedChoice: string | null;
};

export type RoomOverview = {
  room: string;
  members: string[];
  votedCount: number;
  poll: PollView | null;
};

export type PrivateMessage = {
  room: string;
  pseudo: string;
  text: string;
};

export type Result<T> = { ok: true; data: T } | { ok: false; error: string };

export type Callback<T> = (result: Result<T>) => void;

export type NoEvents = Record<string, never>;

export interface ParticipantToServerEvents {
  "room:join": (room: string, callback: Callback<JoinResult>) => void;
  "room:leave": (callback: Callback<null>) => void;
  "vote:cast": (vote: Omit<Vote, "pseudo">, callback: Callback<null>) => void;
}

export interface ServerToParticipantEvents {
  "rooms:list": (rooms: string[]) => void;
  "room:members": (pseudos: string[]) => void;
  "poll:update": (view: PollView) => void;
  "message:receive": (text: string) => void;
}

export interface HostToServerEvents {
  "poll:open": (draft: PollDraft, callback: Callback<Poll>) => void;
  "poll:close": (room: string, callback: Callback<Poll>) => void;
  "message:send": (message: PrivateMessage, callback: Callback<null>) => void;
}

export interface ServerToHostEvents {
  "rooms:overview": (rooms: RoomOverview[]) => void;
}

export type ParticipantSocketData = {
  participant: Participant;
};
