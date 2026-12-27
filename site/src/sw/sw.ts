/// <reference lib="webworker" />
// Service worker of the site: offline page, network-first pages, stored books.
// Bundled to /sw.js by scripts/service-worker.mjs; see openspec offline-reading.
import { isPage, Library } from "./library";
import type { PageMessage, SaveAnswer } from "./messages";
import { MEDIA_ORIGIN, pageOf, references, type PageRef } from "./policy";

declare const self: ServiceWorkerGlobalScope;
/** Hash of the site's sources, set by the build. */
declare const __VERSION__: string;

const SHELL_PREFIX = "libra-shell-";
const SHELL = SHELL_PREFIX + __VERSION__;
const OFFLINE = "/offline";
const SHELL_FILES = [
  "/manifest.webmanifest",
  "/favicon.svg",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/maskable-512.png",
  "/icons/apple-touch-icon.png",
];
/** How long a page with a stored copy may wait for the network. */
const NETWORK_TIMEOUT = 4000;

const library = new Library(self.location.origin, self.caches, (request, init) => self.fetch(request, init));

self.addEventListener("install", (event) => {
  event.waitUntil(installShell().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await self.caches.keys()) {
        if (name.startsWith(SHELL_PREFIX) && name !== SHELL) await self.caches.delete(name);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (request.mode === "navigate" && url.origin === self.location.origin) {
    event.respondWith(navigate(event, pageOf(url)));
  } else if (url.origin === MEDIA_ORIGIN && request.destination === "image") {
    event.respondWith(
      library.image(url.href).then(({ response, stored }) => {
        event.waitUntil(stored);
        return response;
      }),
    );
  } else if (url.origin === self.location.origin && url.pathname.startsWith("/_astro/")) {
    event.respondWith(library.asset(url.href));
  } else if (url.origin === self.location.origin && SHELL_FILES.includes(url.pathname)) {
    event.respondWith(self.caches.match(url.pathname, { cacheName: SHELL }).then((hit) => hit ?? self.fetch(request)));
  }
});

self.addEventListener("message", (event) => {
  if (event.origin !== self.location.origin) return;
  const work = answer(event.data as PageMessage, event.ports[0]);
  event.waitUntil(work.catch(() => {}));
});

async function installShell(): Promise<void> {
  const shell = await self.caches.open(SHELL);
  const offline = await self.fetch(OFFLINE, { cache: "reload" });
  if (!offline.ok) throw new Error(`${OFFLINE}: ${offline.status}`);
  const { assets } = references(await offline.clone().text(), self.location.origin);
  await shell.put(OFFLINE, offline);
  await shell.addAll([...SHELL_FILES.map((path) => new Request(path, { cache: "reload" })), ...assets]);
}

/** Network first; the stored copy when the network fails, errs or is too slow. */
async function navigate(event: FetchEvent, page: PageRef | null): Promise<Response> {
  const network = self.fetch(event.request).then((response) => {
    if (page) {
      if (isPage(response)) {
        event.waitUntil(library.opened(page, response.clone(), { images: !savesData() }).catch(() => {}));
      } else if (response.status === 404 && page.book) {
        event.waitUntil(library.remove(page.book).catch(() => {}));
      }
    }
    return response;
  });
  event.waitUntil(network.catch(() => {}));

  const stored = page ? await library.find(page) : undefined;
  if (stored) {
    return Promise.race([
      network.then(
        (response) => (response.status >= 500 ? stored : response),
        () => stored,
      ),
      new Promise<Response>((resolve) => setTimeout(resolve, NETWORK_TIMEOUT, stored)),
    ]);
  }
  try {
    return await network;
  } catch {
    return (await self.caches.match(OFFLINE, { cacheName: SHELL, ignoreVary: true })) ?? Response.error();
  }
}

async function answer(message: PageMessage, port: MessagePort | undefined): Promise<void> {
  if (message?.type === "list") {
    port?.postMessage(await library.list());
    return;
  }
  if (typeof message?.url !== "string") return;
  const url = new URL(message.url);
  if (message.type === "broken-image") {
    if (url.origin === MEDIA_ORIGIN) await library.forgetImage(url.href);
    return;
  }
  const page = url.origin === self.location.origin ? pageOf(url) : null;
  if (!page) return;
  if (message.type === "opened") {
    await library.save(page, { images: !savesData() });
  } else if (message.type === "status") {
    port?.postMessage(await library.isComplete(page));
  } else if (message.type === "save") {
    const reply = (state: SaveAnswer) => port?.postMessage(state);
    const saved = await library
      .save(page, { images: true, onProgress: (progress) => reply({ state: "saving", progress }) })
      .catch(() => false);
    reply({ state: saved ? "saved" : "failed" });
  }
}

/** The browser's data saver is on. */
function savesData(): boolean {
  return Boolean((self.navigator as { connection?: { saveData?: boolean } }).connection?.saveData);
}
