import { io } from "socket.io-client";
import { SERVER_URL } from "./config";
import "./style.css";

const statusElement = document.querySelector<HTMLParagraphElement>("#status")!;

const socket = io(SERVER_URL, { transports: ["websocket"] });

socket.on("connect", () => {
  statusElement.textContent = `Connecté (${socket.id})`;
});

socket.on("disconnect", () => {
  statusElement.textContent = "Déconnecté";
});