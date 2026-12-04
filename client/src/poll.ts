import { createElement } from "./dom";
import type { PollView } from "./types";

export function createPollStatus(view: PollView): HTMLParagraphElement {
  const status = createElement("p", "", "poll-status");

  if (!view.poll.open) {
    status.append(createElement("span", "Sondage clos : résultats finaux", "badge closed"));
    return status;
  }

  status.append(createElement("span", "Sondage ouvert", "badge open"));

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
