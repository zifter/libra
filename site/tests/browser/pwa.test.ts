// The installed app in a real Chrome with a phone profile: the built Worker
// behind a small proxy that can go offline, change an edition, unpublish a
// book or deploy a new version. The media domain is answered from the fixture.
import { createServer, request as forward, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { chromium, devices, type Browser, type BrowserContext, type Page } from "playwright-core";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, inject, it } from "vitest";

const upstream = new URL(inject("baseUrl"));
const MEDIA = "https://libra-media.zifter.dev";
const READER = "/books/moon-lantern/read";
const JPEG = Buffer.from(
  "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=",
  "base64",
);

let proxy: Server;
let site: string;
let browser: Browser;
let context: BrowserContext;
let tab: Page;

let online: boolean;
let deploy: string;
let edition: string | null;
let unpublished: boolean;
let mediaFailing: boolean;
/** The media domain does not allow the site's origin. */
let mediaRefuses: boolean;
/** Images that never arrive although the site is reachable. */
let mediaDown: boolean;

beforeAll(async () => {
  proxy = createServer((incoming, outgoing) => {
    if (!online) return void incoming.socket.destroy();
    const gone = unpublished && incoming.url!.startsWith("/books/moon-lantern");
    const headers = { ...incoming.headers, host: upstream.host, "accept-encoding": "identity" };
    const path = gone ? "/books/gone" : incoming.url!;
    forward({ hostname: upstream.hostname, port: upstream.port, path, headers }, (response) => {
      const chunks: Buffer[] = [];
      response.on("data", (chunk) => chunks.push(chunk));
      response.on("end", () => {
        let body = Buffer.concat(chunks);
        if (incoming.url === "/sw.js") body = Buffer.from(body.toString().replace(/[0-9a-f]{16}/, deploy));
        if (edition && response.headers["content-type"]?.includes("text/html")) {
          body = Buffer.from(body.toString().replace(/editions\/[0-9a-f]{16}\//g, `editions/${edition}/`));
        }
        const { "content-length": _length, "transfer-encoding": _encoding, ...rest } = response.headers;
        // The browser's HTTP cache must not hide what the worker does.
        outgoing.writeHead(response.statusCode!, { ...rest, "cache-control": "no-store" }).end(body);
      });
    })
      .on("error", () => outgoing.destroy())
      .end();
  });
  await new Promise<void>((resolve) => proxy.listen(0, "localhost", resolve));
  site = `http://localhost:${(proxy.address() as AddressInfo).port}`;
  browser = await chromium.launch({ channel: "chrome" });
});

afterAll(async () => {
  await browser?.close();
  proxy?.closeAllConnections();
  proxy?.close();
});

beforeEach(async () => {
  online = true;
  deploy = "first";
  edition = null;
  unpublished = false;
  mediaFailing = false;
  mediaRefuses = false;
  mediaDown = false;
  context = await browser.newContext({ ...devices["Pixel 7"], locale: "ru-RU" });
  context.setDefaultTimeout(10_000);
  await context.route(`${MEDIA}/**`, (route) => {
    if (!online || mediaDown) return route.abort("internetdisconnected");
    // Playwright adds the header itself when it is missing, so a refusal names another origin.
    const allowed = mediaRefuses ? "https://other.example" : site;
    const headers = { "cache-control": "no-store", "access-control-allow-origin": allowed };
    if (mediaFailing) return route.fulfill({ status: 503, body: "busy", headers });
    return route.fulfill({ body: JPEG, contentType: "image/jpeg", headers });
  });
  tab = await context.newPage();
});

afterEach(() => context?.close());

const go = (path: string) => tab.goto(site + path);
const cached = (name: string) =>
  tab.evaluate(async (cache) => (await (await caches.open(cache)).keys()).map((entry) => entry.url), name);
const until = (check: () => Promise<unknown>) => expect.poll(check, { timeout: 10_000 }).toBeTruthy();
const storedImages = async () => (await cached("libra-images-v1")).filter((url) => url.includes("/editions/")).length;
const editionStored = () => until(async () => (await storedImages()) === 3);

/** Opens the site once so that the worker controls the next pages. */
async function install() {
  await go("/");
  await tab.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await until(async () => (await cached("libra-pages-v1")).length > 0);
}

/** Every scene has its text and a picture that is really decoded. */
async function expectReadable(sentence: string) {
  expect(await tab.locator("main.reader").innerText()).toContain(sentence);
  const pictures = tab.locator(".scene img");
  expect(await pictures.count()).toBe(3);
  for (const picture of await pictures.all()) {
    await picture.scrollIntoViewIfNeeded();
    await until(() => picture.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0));
  }
}

describe("installed app", { timeout: 60_000 }, () => {
  it("is installable", async () => {
    await install();
    const session = await context.newCDPSession(tab);
    const { errors } = await session.send("Page.getAppManifest");
    expect(errors).toEqual([]);
    // Playwright's contexts are incognito, the one reason that is not about the site.
    const { installabilityErrors } = await session.send("Page.getInstallabilityErrors");
    expect(installabilityErrors.map(({ errorId }) => errorId).filter((id) => id !== "in-incognito")).toEqual([]);
  });

  it.each([
    ["Russian", READER, "Однажды вечером Ася поднялась на чердак"],
    ["English", `${READER}?lang=en`, "One evening Asya climbed up to the attic"],
  ])("reads an opened book offline: %s", async (_name, path, sentence) => {
    await install();
    await go(path);
    await editionStored();
    await until(async () => (await cached("libra-pages-v1")).length === 3);
    online = false;
    await tab.reload();
    await expectReadable(sentence);
    expect(await tab.evaluate(() => getComputedStyle(document.querySelector("main")!).maxWidth)).not.toBe("none");
    await tab.getByRole("link", { name: "← О книге" }).click();
    await tab.getByRole("link", { name: "Читать" }).click();
    await expectReadable(sentence);
  });

  it("stores a book that was opened before the worker existed", async () => {
    await go(READER);
    await tab.waitForFunction(() => navigator.serviceWorker.controller !== null);
    await editionStored();
    online = false;
    await tab.reload();
    await expectReadable("Однажды вечером Ася поднялась на чердак");
  });

  it("offline, other languages and books lead to the list of stored books", async () => {
    await install();
    await go(READER);
    await editionStored();
    online = false;
    for (const path of [`${READER}?lang=en`, "/books/xss-probe/read"]) {
      await go(path);
      expect(await tab.locator("h1").innerText()).toBe("Нет соединения");
      await tab.getByRole("link", { name: "Лунный фонарик" }).click();
      await expectReadable("Однажды вечером Ася поднялась на чердак");
    }
    await go("/");
    expect(await tab.locator(".shelf").first().innerText()).toContain("Лунный фонарик");
  });

  it("replaces a stored edition, and keeps the old one if the new one is incomplete", async () => {
    await install();
    await go(READER);
    await editionStored();
    const old = await cached("libra-images-v1");
    edition = "feedfeedfeedfeed";
    mediaDown = true;
    await go(READER);
    await tab.waitForTimeout(500);
    online = false;
    await tab.reload();
    expect(await tab.content()).not.toContain("feedfeedfeedfeed");
    await expectReadable("Однажды вечером Ася поднялась на чердак");

    online = true;
    mediaDown = false;
    await go(READER);
    expect(await tab.content()).toContain("feedfeedfeedfeed");
    await until(async () => (await cached("libra-images-v1")).filter((url) => url.includes("feedfeed")).length === 3);
    await until(async () => !(await cached("libra-images-v1")).some((url) => url.includes("/editions/") && old.includes(url)));
    online = false;
    await tab.reload();
    expect(await tab.content()).toContain("feedfeedfeedfeed");
    await expectReadable("Однажды вечером Ася поднялась на чердак");
  });

  it("a new deploy takes over without reloading and keeps stored books", async () => {
    await install();
    await go(READER);
    await editionStored();
    await tab.evaluate(() => {
      Object.assign(window, { stillOpen: true });
      navigator.serviceWorker.addEventListener("controllerchange", () => Object.assign(window, { tookOver: true }));
    });
    deploy = "second";
    await tab.evaluate(async () => (await navigator.serviceWorker.getRegistration())!.update());
    await tab.waitForFunction(() => "tookOver" in window);
    expect(await tab.evaluate(() => "stillOpen" in window)).toBe(true);
    const shells = () => tab.evaluate(async () => (await caches.keys()).filter((name) => name.startsWith("libra-shell-")).join());
    await until(async () => (await shells()) === "libra-shell-second");
    online = false;
    await tab.reload();
    await expectReadable("Однажды вечером Ася поднялась на чердак");
  });

  it("deletes an unpublished book", async () => {
    await install();
    await go(READER);
    await editionStored();
    unpublished = true;
    expect((await go(READER))!.status()).toBe(404);
    await until(async () => !(await cached("libra-pages-v1")).some((url) => url.includes("moon-lantern")));
    await until(async () => (await storedImages()) === 0);
  });

  it("says when illustrations do not arrive, and saves them later", async () => {
    await install();
    mediaFailing = true;
    await go("/books/moon-lantern");
    const status = tab.getByRole("status");
    const button = tab.getByRole("button", { name: "Сохранить на устройство" });
    await button.click();
    await until(async () => (await status.innerText()).startsWith("Не получилось сохранить"));
    expect(await storedImages()).toBe(0);
    mediaFailing = false;
    await button.click();
    await until(async () => (await status.innerText()) === "Книгу можно читать без интернета.");
    expect(await storedImages()).toBe(3);
  });

  it("shows illustrations when the media domain refuses the origin, without storing them", async () => {
    await install();
    mediaRefuses = true;
    await go(READER);
    await expectReadable("Однажды вечером Ася поднялась на чердак");
    expect(await storedImages()).toBe(0);
  });

  it("saves a book from its page without opening it", async () => {
    await install();
    await go("/books/moon-lantern?lang=en");
    const status = tab.getByRole("status");
    await tab.getByRole("button", { name: "Сохранить на устройство" }).click();
    await until(async () => (await status.innerText()) === "Книгу можно читать без интернета.");
    online = false;
    await tab.reload();
    await until(async () => (await status.innerText()) === "Книгу можно читать без интернета.");
    await tab.getByRole("link", { name: "Читать" }).click();
    await expectReadable("One evening Asya climbed up to the attic");
  });

  it("says when saving fails", async () => {
    await install();
    await go("/books/moon-lantern");
    const button = tab.getByRole("button", { name: "Сохранить на устройство" });
    await button.waitFor();
    online = false;
    await button.click();
    await until(async () => (await tab.getByRole("status").innerText()).startsWith("Не получилось сохранить"));
    expect(await button.isEnabled()).toBe(true);
  });
});
