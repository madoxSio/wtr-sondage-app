import { createElement } from "./dom";
import type { PollView } from "./types";

const COUNTDOWN_ATTRIBUTE = "data-ends-at";

function formatRemainingTime(endsAt: number): string {
  const totalSeconds = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = String(totalSeconds % 60).padStart(2, "0");

  return `Fin dans ${minutes}:${seconds}`;
}

export function createPollStatus(view: PollView): HTMLParagraphElement {
  const status = createElement("p", "", "poll-status");

  if (!view.poll.open) {
    status.append(createElement("span", "Sondage clos : résultats finaux", "badge closed"));
    return status;
  }

  status.append(createElement("span", "Sondage ouvert", "badge open"));

  if (view.endsAt !== null) {
    const countdown = createElement("span", formatRemainingTime(view.endsAt), "countdown");
    countdown.setAttribute(COUNTDOWN_ATTRIBUTE, String(view.endsAt));
    status.append(countdown);
  }

  return status;
}

export function createPollResults(view: PollView, highlightedChoice: string | null): HTMLDivElement {
  const container = createElement("div", "", "results");
  const totalVotes = Object.values(view.results).reduce((sum, count) => sum + count, 0);

  for (const choice of view.poll.choices) {
    const count = view.results[choice] ?? 0;
    const percentage = totalVotes === 0 ? 0 : Math.round((count / totalVotes) * 100);
    const row = createElement("div", "", choice === highlightedChoice ? "result-row voted" : "result-row");
    const label = createElement("div", "", "result-label");
    label.append(createElement("span", choice), createElement("span", `${count} (${percentage} %)`));
    const bar = createElement("div", "", "result-bar");
    const fill = createElement("div", "", "result-fill");
    fill.style.width = `${percentage}%`;
    bar.append(fill);
    row.append(label, bar);
    container.append(row);
  }

  container.append(createElement("p", `${totalVotes} vote(s)`, "muted"));

  return container;
}

export function startCountdowns(): void {
  setInterval(() => {
    document.querySelectorAll<HTMLElement>(`[${COUNTDOWN_ATTRIBUTE}]`).forEach((element) => {
      element.textContent = formatRemainingTime(Number(element.getAttribute(COUNTDOWN_ATTRIBUTE)));
    });
  }, 1000);
}
