import { io, type Socket } from "socket.io-client";
import { SERVER_URL } from "./config";
import { createElement, getElement, setFeedback } from "./dom";
import { createPollResults, createPollStatus, startCountdowns } from "./poll";
import type { JoinResult, ParticipantToServerEvents, PollView, ServerToParticipantEvents } from "./types";
import "./style.css";

const connectionStatus = getElement<HTMLParagraphElement>("#connection-status");
const loginSection = getElement<HTMLElement>("#login-section");
const loginForm = getElement<HTMLFormElement>("#login-form");
const pseudoInput = getElement<HTMLInputElement>("#pseudo-input");
const loginFeedback = getElement<HTMLParagraphElement>("#login-feedback");
const appSection = getElement<HTMLDivElement>("#app-section");
const pseudoLabel = getElement<HTMLParagraphElement>("#pseudo-label");
const roomButtons = getElement<HTMLDivElement>("#room-buttons");
const leaveButton = getElement<HTMLButtonElement>("#leave-button");
const roomFeedback = getElement<HTMLParagraphElement>("#room-feedback");
const messageSection = getElement<HTMLElement>("#message-section");
const messageList = getElement<HTMLUListElement>("#message-list");
const pollSection = getElement<HTMLElement>("#poll-section");
const pollQuestion = getElement<HTMLHeadingElement>("#poll-question");
const pollStatus = getElement<HTMLDivElement>("#poll-status");
const voteButtons = getElement<HTMLDivElement>("#vote-buttons");
const voteFeedback = getElement<HTMLParagraphElement>("#vote-feedback");
const pollResults = getElement<HTMLDivElement>("#poll-results");
const membersSection = getElement<HTMLElement>("#members-section");
const membersTitle = getElement<HTMLHeadingElement>("#members-title");
const memberList = getElement<HTMLUListElement>("#member-list");

const socket: Socket<ServerToParticipantEvents, ParticipantToServerEvents> = io(SERVER_URL, {
  autoConnect: false,
  transports: ["websocket"],
});

let rooms: string[] = [];
let currentRoom: string | null = null;
let currentPoll: PollView | null = null;
let votedChoice: string | null = null;

function setConnectionStatus(message: string, isOnline: boolean): void {
  connectionStatus.hidden = false;
  connectionStatus.textContent = message;
  connectionStatus.classList.toggle("online", isOnline);
}

function renderRooms(): void {
  roomButtons.replaceChildren(
    ...rooms.map((room) => {
      const button = createElement("button", room, room === currentRoom ? "room-button active" : "room-button");
      button.type = "button";
      button.addEventListener("click", () => joinRoom(room));
      return button;
    }),
  );
  leaveButton.hidden = currentRoom === null;
  membersSection.hidden = currentRoom === null;
  membersTitle.textContent = currentRoom ? `Présents dans la salle ${currentRoom}` : "";
}

function renderMembers(pseudos: string[]): void {
  memberList.replaceChildren(...pseudos.map((pseudo) => createElement("li", pseudo)));
}

function renderPoll(): void {
  pollSection.hidden = currentPoll === null;

  if (!currentPoll) {
    return;
  }

  const { poll } = currentPoll;
  pollQuestion.textContent = poll.question;
  pollStatus.replaceChildren(createPollStatus(currentPoll));
  voteButtons.replaceChildren(
    ...(poll.open
      ? poll.choices.map((choice) => {
          const button = createElement("button", choice, choice === votedChoice ? "vote-button voted" : "vote-button");
          button.type = "button";
          button.addEventListener("click", () => vote(choice));
          return button;
        })
      : []),
  );
  pollResults.replaceChildren(createPollResults(currentPoll, votedChoice));
}

function enterRoom(room: string, joinResult: JoinResult): void {
  currentRoom = room;
  currentPoll = joinResult.poll;
  votedChoice = joinResult.votedChoice;
  setFeedback(roomFeedback, "");
  setFeedback(voteFeedback, votedChoice ? `Vous avez voté : ${votedChoice}` : "");
  renderRooms();
  renderPoll();
}

function leaveRoomLocally(): void {
  currentRoom = null;
  currentPoll = null;
  votedChoice = null;
  renderMembers([]);
  renderRooms();
  renderPoll();
}

function joinRoom(room: string): void {
  socket.emit("room:join", room, (result) => {
    if (!result.ok) {
      setFeedback(roomFeedback, result.error, true);
      return;
    }

    enterRoom(room, result.data);
  });
}

function vote(choice: string): void {
  if (!currentPoll) {
    return;
  }

  socket.emit("vote:cast", { pollId: currentPoll.poll.id, choice }, (result) => {
    if (!result.ok) {
      setFeedback(voteFeedback, result.error, true);
      return;
    }

    votedChoice = choice;
    setFeedback(voteFeedback, `Vote enregistré : ${choice}`);
    renderPoll();
  });
}

loginForm.addEventListener("submit", (event) => {
  event.preventDefault();
  setFeedback(loginFeedback, "");
  socket.auth = { pseudo: pseudoInput.value };
  socket.connect();
});

leaveButton.addEventListener("click", () => {
  socket.emit("room:leave", (result) => {
    if (!result.ok) {
      setFeedback(roomFeedback, result.error, true);
      return;
    }

    leaveRoomLocally();
  });
});

socket.on("connect", () => {
  loginSection.hidden = true;
  appSection.hidden = false;
  pseudoLabel.textContent = `Connecté en tant que ${pseudoInput.value.trim()}`;
  setConnectionStatus("En ligne", true);

  if (currentRoom) {
    joinRoom(currentRoom);
  }
});

socket.on("connect_error", (error) => {
  if (socket.active) {
    setConnectionStatus("Connexion perdue, reconnexion…", false);
    return;
  }

  loginSection.hidden = false;
  appSection.hidden = true;
  connectionStatus.hidden = true;
  setFeedback(loginFeedback, error.message, true);
});

socket.on("disconnect", () => {
  setConnectionStatus("Connexion perdue, reconnexion…", false);
});

socket.on("rooms:list", (roomNames) => {
  rooms = roomNames;
  renderRooms();
});

socket.on("room:members", renderMembers);

socket.on("poll:update", (view) => {
  if (view.poll.room !== currentRoom) {
    return;
  }

  if (currentPoll?.poll.id !== view.poll.id) {
    votedChoice = null;
    setFeedback(voteFeedback, "");
  }

  currentPoll = view;
  renderPoll();
});

socket.on("message:receive", (text) => {
  messageSection.hidden = false;
  messageList.prepend(createElement("li", text));
});

startCountdowns();
