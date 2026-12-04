import { ROOMS } from "./config.js";
import type {
  JoinResult,
  Participant,
  Poll,
  PollDraft,
  PollResults,
  PollView,
  Result,
  RoomOverview,
  Vote,
} from "./types.js";

const connectedParticipants = new Map<string, Participant>();
const polls: Poll[] = [];
const votes: Vote[] = [];
const pollDeadlines = new Map<number, number>();
let nextPollId = 1;

export function isPseudoTaken(pseudo: string): boolean {
  return connectedParticipants.has(pseudo);
}

export function addParticipant(participant: Participant): void {
  connectedParticipants.set(participant.pseudo, participant);
}

export function removeParticipant(pseudo: string): void {
  connectedParticipants.delete(pseudo);
}

export function getRoomMembers(room: string): string[] {
  return [...connectedParticipants.values()]
    .filter((participant) => participant.room === room)
    .map((participant) => participant.pseudo)
    .sort((first, second) => first.localeCompare(second));
}

function findOpenPoll(room: string): Poll | undefined {
  return polls.find((poll) => poll.room === room && poll.open);
}

function findLatestPoll(room: string): Poll | undefined {
  return polls.filter((poll) => poll.room === room).at(-1);
}

function findVote(pollId: number, pseudo: string): Vote | undefined {
  return votes.find((vote) => vote.pollId === pollId && vote.pseudo === pseudo);
}

function countResults(poll: Poll): PollResults {
  const results: PollResults = Object.fromEntries(poll.choices.map((choice) => [choice, 0]));

  for (const vote of votes) {
    if (vote.pollId === poll.id) {
      results[vote.choice] += 1;
    }
  }

  return results;
}

function toPollView(poll: Poll): PollView {
  return {
    poll,
    results: countResults(poll),
    endsAt: pollDeadlines.get(poll.id) ?? null,
  };
}

export function getJoinResult(room: string, pseudo: string): JoinResult {
  const poll = findLatestPoll(room);

  if (!poll) {
    return { poll: null, votedChoice: null };
  }

  return {
    poll: toPollView(poll),
    votedChoice: findVote(poll.id, pseudo)?.choice ?? null,
  };
}

export function openPoll(draft: PollDraft): Result<PollView> {
  if (findOpenPoll(draft.room)) {
    return { ok: false, error: "Un sondage est déjà ouvert dans cette salle." };
  }

  const poll: Poll = {
    id: nextPollId++,
    room: draft.room,
    question: draft.question,
    choices: draft.choices,
    open: true,
  };
  polls.push(poll);

  if (draft.durationSeconds !== null) {
    pollDeadlines.set(poll.id, Date.now() + draft.durationSeconds * 1000);
  }

  return { ok: true, data: toPollView(poll) };
}

export function closePoll(room: string): Result<PollView> {
  const poll = findOpenPoll(room);

  if (!poll) {
    return { ok: false, error: "Aucun sondage n'est ouvert dans cette salle." };
  }

  poll.open = false;
  pollDeadlines.delete(poll.id);

  return { ok: true, data: toPollView(poll) };
}

export function castVote(participant: Participant, pollId: number, choice: string): Result<PollView> {
  const poll = polls.find((candidate) => candidate.id === pollId);

  if (!poll) {
    return { ok: false, error: "Sondage inconnu." };
  }

  if (!poll.open) {
    return { ok: false, error: "Le sondage est clos." };
  }

  if (participant.room !== poll.room) {
    return { ok: false, error: "Vous n'êtes pas dans la salle de ce sondage." };
  }

  if (!poll.choices.includes(choice)) {
    return { ok: false, error: "Choix inconnu." };
  }

  if (findVote(poll.id, participant.pseudo)) {
    return { ok: false, error: "Vous avez déjà voté pour ce sondage." };
  }

  votes.push({ pollId: poll.id, pseudo: participant.pseudo, choice });

  return { ok: true, data: toPollView(poll) };
}

export function getRoomOverviews(): RoomOverview[] {
  return ROOMS.map((room) => {
    const members = getRoomMembers(room);
    const poll = findLatestPoll(room);
    const votedCount = poll ? members.filter((pseudo) => findVote(poll.id, pseudo)).length : 0;

    return { room, members, votedCount, poll: poll ? toPollView(poll) : null };
  });
}
