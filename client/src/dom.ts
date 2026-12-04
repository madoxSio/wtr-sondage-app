export function getElement<T extends HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);

  if (!element) {
    throw new Error(`Element not found: ${selector}`);
  }

  return element;
}

export function createElement<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  text = "",
  className = "",
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.textContent = text;

  if (className) {
    element.className = className;
  }

  return element;
}

export function setFeedback(element: HTMLElement, message: string, isError = false): void {
  element.textContent = message;
  element.classList.toggle("error", isError);
  element.classList.toggle("success", message !== "" && !isError);
}
