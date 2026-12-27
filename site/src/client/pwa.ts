// The site's only page script: registers the service worker, reports what it
// cannot see, and runs the save action and the offline page's list.
// Everything stays in one module: the worker stores the files a page names,
// not what those files import.
import type { PageMessage, SaveAnswer, SavedBook } from "../sw/messages";

const container = import.meta.env.PROD ? navigator.serviceWorker : undefined;

if (container) {
  const firstVisit = !container.controller;
  container
    .register("/sw.js", { updateViaCache: "none" })
    .then(async () => {
      const worker = (await container.ready).active;
      if (!worker) return;
      if (firstVisit) send(worker, { type: "opened", url: location.href });
      reportBrokenImages(worker);
      const save = document.querySelector<HTMLElement>("[data-save]");
      if (save) setUpSave(worker, save);
      const saved = document.querySelector<HTMLElement>("[data-saved-books]");
      if (saved) listSavedBooks(worker, saved);
    })
    .catch((error) => console.warn("offline reading is not available", error));
}

function send(worker: ServiceWorker, message: PageMessage, onAnswer?: (answer: unknown) => void) {
  if (!onAnswer) return worker.postMessage(message);
  const { port1, port2 } = new MessageChannel();
  port1.onmessage = (event) => onAnswer(event.data);
  worker.postMessage(message, [port2]);
}

function reportBrokenImages(worker: ServiceWorker) {
  const report = (image: HTMLImageElement) => send(worker, { type: "broken-image", url: image.src });
  for (const image of document.images) if (image.complete && image.src && !image.naturalWidth) report(image);
  document.addEventListener("error", ({ target }) => target instanceof HTMLImageElement && report(target), true);
}

function setUpSave(worker: ServiceWorker, root: HTMLElement) {
  const button = root.querySelector("button")!;
  const status = root.querySelector<HTMLElement>("[role=status]")!;
  const url = new URL(root.dataset.save!, location.href).href;
  const showSaved = () => {
    button.hidden = true;
    status.textContent = "Книгу можно читать без интернета.";
  };
  button.addEventListener("click", () => {
    button.disabled = true;
    status.textContent = "Сохраняем…";
    // Ask the browser not to clear the books when the device runs low on space.
    void navigator.storage?.persist?.().catch(() => {});
    send(worker, { type: "save", url }, (data) => {
      const answer = data as SaveAnswer;
      if (answer.state === "saving") {
        status.textContent = `Сохраняем: ${answer.progress.done} из ${answer.progress.total}`;
      } else if (answer.state === "saved") {
        showSaved();
      } else {
        button.disabled = false;
        status.textContent = "Не получилось сохранить. Проверьте интернет и попробуйте ещё раз.";
      }
    });
  });
  send(worker, { type: "status", url }, (stored) => {
    if (stored) showSaved();
    root.hidden = false;
  });
}

function listSavedBooks(worker: ServiceWorker, root: HTMLElement) {
  send(worker, { type: "list" }, (data) => {
    const books = data as SavedBook[];
    if (books.length === 0) return;
    const list = root.querySelector("ul")!;
    for (const book of books) {
      const link = document.createElement("a");
      link.href = book.path;
      link.lang = book.language;
      // The title is escaped HTML text from the stored page.
      link.textContent = new DOMParser().parseFromString(book.title, "text/html").body.textContent;
      const item = document.createElement("li");
      item.appendChild(link);
      list.appendChild(item);
    }
    root.hidden = false;
  });
}
