import { io, type Socket } from "socket.io-client";
import { SERVER_URL } from "./config";
import { createElement, getElement, setFeedback } from "./dom";
import { createPollResults, createPollStatus, startCountdowns } from "./poll";
import type { HostToServerEvents, RoomOverview, ServerToHostEvents } from "./types";
import "./style.css";

const connectionStatus = getElement<HTMLParagraphElement>("#connection-status");
const loginSection = getElement<HTMLElement>("#login-section");
const loginForm = getElement<HTMLFormElement>("#login-form");
const tokenInput = getElement<HTMLInputElement>("#token-input");
const loginFeedback = getElement<HTMLParagraphElement>("#login-feedback");
const dashboard = getElement<HTMLDivElement>("#dashboard");
const pollForm = getElement<HTMLFormElement>("#poll-form");
const pollRoomSelect = getElement<HTMLSelectElement>("#poll-room");
const pollQuestionInput = getElement<HTMLInputElement>("#poll-question");
const pollDurationInput = getElement<HTMLInputElement>("#poll-duration");
const pollFeedback = getElement<HTMLParagraphElement>("#poll-feedback");
const choiceInputs = [...document.querySelectorAll<HTMLInputElement>(".poll-choice")];
const messageForm = getElement<HTMLFormElement>("#message-form");
const messageRoomSelect = getElement<HTMLSelectElement>("#message-room");
const messagePseudoSelect = getElement<HTMLSelectElement>("#message-pseudo");
const messageTextInput = getElement<HTMLTextAreaElement>("#message-text");
const messageFeedback = getElement<HTMLParagraphElement>("#message-feedback");
const closeFeedback = getElement<HTMLParagraphElement>("#close-feedback");
const roomOverviews = getElement<HTMLDivElement>("#room-overviews");

const socket: Socket<ServerToHostEvents, HostToServerEvents> = io(`${SERVER_URL}/admin`, {
  autoConnect: false,
  transports: ["websocket"],
});

let overviews: RoomOverview[] = [];

function setConnectionStatus(message: string, isOnline: boolean): void {
  connectionStatus.hidden = false;
  connectionStatus.textContent = message;
  connectionStatus.classList.toggle("online", isOnline);
}

function fillSelect(select: HTMLSelectElement, values: string[], emptyLabel: string): void {
  const previousValue = select.value;
  const options = values.map((value) => {
    const option = createElement("option", value);
    option.value = value;
    return option;
  });

  if (options.length === 0) {
    const placeholder = createElement("option", emptyLabel);
    placeholder.value = "";
    options.push(placeholder);
  }

  select.replaceChildren(...options);

  if (values.includes(previousValue)) {
    select.value = previousValue;
  }
}

function renderRecipients(): void {
  const overview = overviews.find((room) => room.room === messageRoomSelect.value);
  fillSelect(messagePseudoSelect, overview?.members ?? [], "Aucun participant présent");
}

function closePoll(room: string): void {
  socket.emit("poll:close", room, (result) => {
    setFeedback(
      closeFeedback,
      result.ok ? `Sondage « ${result.data.question} » clos dans la salle ${room}.` : result.error,
      !result.ok,
    );
  });
}

function createRoomCard(overview: RoomOverview): HTMLElement {
  const card = createElement("section", "", "card room-card");
  card.append(
    createElement("h3", overview.room),
    createElement("p", `Présents : ${overview.members.length} · Ont voté : ${overview.votedCount}`, "muted"),
  );

  const memberList = createElement("ul", "", "member-list");
  memberList.append(...overview.members.map((pseudo) => createElement("li", pseudo)));
  card.append(memberList);

  if (!overview.poll) {
    card.append(createElement("p", "Aucun sondage pour le moment.", "muted"));
    return card;
  }

  card.append(
    createElement("h4", overview.poll.poll.question),
    createPollStatus(overview.poll),
    createPollResults(overview.poll, null),
  );

  if (overview.poll.poll.open) {
    const closeButton = createElement("button", "Clore le sondage", "danger");
    closeButton.type = "button";
    closeButton.addEventListener("click", () => closePoll(overview.room));
    card.append(closeButton);
  }

  return card;
}

function renderOverviews(): void {
  const roomNames = overviews.map((overview) => overview.room);
  fillSelect(pollRoomSelect, roomNames, "Aucune salle");
  fillSelect(messageRoomSelect, roomNames, "Aucune salle");
  renderRecipients();
  roomOverviews.replaceChildren(...overviews.map(createRoomCard));
}

loginForm.addEventListener("submit", (event) => {
  event.preventDefault();
  setFeedback(loginFeedback, "");
  socket.auth = { token: tokenInput.value };
  socket.connect();
});

pollForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const durationValue = pollDurationInput.value.trim();
  const draft = {
    room: pollRoomSelect.value,
    question: pollQuestionInput.value,
    choices: choiceInputs.map((input) => input.value.trim()).filter((choice) => choice !== ""),
    durationSeconds: durationValue === "" ? null : Number(durationValue),
  };

  socket.emit("poll:open", draft, (result) => {
    if (!result.ok) {
      setFeedback(pollFeedback, result.error, true);
      return;
    }

    setFeedback(pollFeedback, `Sondage ouvert dans la salle ${result.data.room}.`);
    pollQuestionInput.value = "";
    pollDurationInput.value = "";
    choiceInputs.forEach((input) => {
      input.value = "";
    });
  });
});

messageRoomSelect.addEventListener("change", renderRecipients);

messageForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const message = {
    room: messageRoomSelect.value,
    pseudo: messagePseudoSelect.value,
    text: messageTextInput.value,
  };

  socket.emit("message:send", message, (result) => {
    if (!result.ok) {
      setFeedback(messageFeedback, result.error, true);
      return;
    }

    setFeedback(messageFeedback, `Message envoyé à ${message.pseudo}.`);
    messageTextInput.value = "";
  });
});

socket.on("connect", () => {
  loginSection.hidden = true;
  dashboard.hidden = false;
  setConnectionStatus("En ligne", true);
});

socket.on("connect_error", (error) => {
  if (socket.active) {
    setConnectionStatus("Connexion perdue, reconnexion…", false);
    return;
  }

  loginSection.hidden = false;
  dashboard.hidden = true;
  connectionStatus.hidden = true;
  setFeedback(loginFeedback, error.message, true);
});

socket.on("disconnect", () => {
  setConnectionStatus("Connexion perdue, reconnexion…", false);
});

socket.on("rooms:overview", (rooms) => {
  overviews = rooms;
  renderOverviews();
});

startCountdowns();
