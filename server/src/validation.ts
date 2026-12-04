import { ROOMS } from "./config.js";
import type { PollDraft, PrivateMessage, Result, Vote } from "./types.js";

const MAX_PSEUDO_LENGTH = 20;
const MAX_MESSAGE_LENGTH = 200;
const MIN_CHOICES = 2;
const MAX_CHOICES = 4;
const MIN_DURATION_SECONDS = 10;
const MAX_DURATION_SECONDS = 3600;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item: unknown) => typeof item === "string");
}

function isFilledString(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}

export function isRoom(value: unknown): value is string {
  return typeof value === "string" && ROOMS.includes(value);
}

export function parsePseudo(value: unknown): Result<string> {
  if (!isFilledString(value)) {
    return { ok: false, error: "Le pseudo est obligatoire." };
  }

  const pseudo = value.trim();

  if (pseudo.length > MAX_PSEUDO_LENGTH) {
    return { ok: false, error: `Le pseudo ne doit pas dépasser ${MAX_PSEUDO_LENGTH} caractères.` };
  }

  return { ok: true, data: pseudo };
}

function parseDuration(value: unknown): Result<number | null> {
  if (value === null || value === undefined) {
    return { ok: true, data: null };
  }

  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < MIN_DURATION_SECONDS ||
    value > MAX_DURATION_SECONDS
  ) {
    return {
      ok: false,
      error: `La durée doit être un nombre entier entre ${MIN_DURATION_SECONDS} et ${MAX_DURATION_SECONDS} secondes.`,
    };
  }

  return { ok: true, data: value };
}

export function parsePollDraft(value: unknown): Result<PollDraft> {
  if (!isRecord(value)) {
    return { ok: false, error: "Sondage invalide." };
  }

  if (!isRoom(value.room)) {
    return { ok: false, error: "Salle inconnue." };
  }

  if (!isFilledString(value.question)) {
    return { ok: false, error: "La question est obligatoire." };
  }

  if (!isStringArray(value.choices)) {
    return { ok: false, error: "Les choix sont invalides." };
  }

  const choices = value.choices.map((choice) => choice.trim());

  if (choices.length < MIN_CHOICES || choices.length > MAX_CHOICES) {
    return { ok: false, error: `Un sondage doit avoir entre ${MIN_CHOICES} et ${MAX_CHOICES} choix.` };
  }

  if (choices.some((choice) => choice === "")) {
    return { ok: false, error: "Un choix ne peut pas être vide." };
  }

  if (new Set(choices).size !== choices.length) {
    return { ok: false, error: "Les choix doivent être différents." };
  }

  const duration = parseDuration(value.durationSeconds);

  if (!duration.ok) {
    return duration;
  }

  return {
    ok: true,
    data: {
      room: value.room,
      question: value.question.trim(),
      choices,
      durationSeconds: duration.data,
    },
  };
}

export function parseVote(value: unknown): Result<Omit<Vote, "pseudo">> {
  if (!isRecord(value) || typeof value.pollId !== "number" || typeof value.choice !== "string") {
    return { ok: false, error: "Vote invalide." };
  }

  return { ok: true, data: { pollId: value.pollId, choice: value.choice } };
}

export function parsePrivateMessage(value: unknown): Result<PrivateMessage> {
  if (!isRecord(value) || !isRoom(value.room) || typeof value.pseudo !== "string") {
    return { ok: false, error: "Destinataire invalide." };
  }

  if (!isFilledString(value.text)) {
    return { ok: false, error: "Le message est vide." };
  }

  const text = value.text.trim();

  if (text.length > MAX_MESSAGE_LENGTH) {
    return { ok: false, error: `Le message ne doit pas dépasser ${MAX_MESSAGE_LENGTH} caractères.` };
  }

  return { ok: true, data: { room: value.room, pseudo: value.pseudo, text } };
}
