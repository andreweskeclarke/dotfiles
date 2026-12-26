// Drives headless Chrome over its DevTools pipe, so there is nothing to install.
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const CHROME = [
  process.env.CHROME,
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
].find((path) => path && existsSync(path));

/** Starts Chrome, passes `open` to `work`, and always shuts Chrome down again. */
export async function withChrome(work) {
  if (!CHROME) throw new Error("Chrome not found. Set CHROME to its path.");
  const profile = mkdtempSync(join(tmpdir(), "writeup-chrome-"));
  const chrome = spawn(
    CHROME,
    [
      "--headless=new",
      "--remote-debugging-pipe",
      `--user-data-dir=${profile}`,
      "--allow-file-access-from-files",
      "--password-store=basic", // or web pages hang while Chrome waits for a locked keyring
      "--hide-scrollbars",
      "--no-first-run",
    ],
    { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] },
  );
  const exited = new Promise((done) => chrome.once("exit", done));
  const { open, quit } = connect(chrome);
  try {
    return await work(open);
  } finally {
    // Killing it instead would leave its helpers writing to the profile we delete next.
    await quit().catch(() => chrome.kill());
    await exited;
    rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
}

/** Returns `open(page, viewport)`, which loads a file or web address in a tab, and `quit()`. */
function connect(chrome) {
  const [, , , input, output] = chrome.stdio;
  const pending = new Map();
  const listeners = new Map(); // session id -> function(method, params)
  let lastId = 0;
  let unread = "";

  output.setEncoding("utf8");
  output.on("data", (chunk) => {
    const messages = (unread + chunk).split("\0");
    unread = messages.pop();
    for (const text of messages) {
      const { id, sessionId, method, params, result, error } = JSON.parse(text);
      if (!id) {
        listeners.get(sessionId)?.(method, params);
        continue;
      }
      const { done, fail, sent } = pending.get(id);
      pending.delete(id);
      error ? fail(new Error(`${sent}: ${error.message}`)) : done(result);
    }
  });
  chrome.once("exit", () => {
    for (const { fail, sent } of pending.values()) fail(new Error(`Chrome quit during ${sent}`));
  });

  const send = (method, params = {}, sessionId) =>
    new Promise((done, fail) => {
      const id = ++lastId;
      pending.set(id, { done, fail, sent: method });
      input.write(JSON.stringify({ id, method, params, sessionId }) + "\0");
    });

  async function open(file, { width, height, scale = 1, dark = false }) {
    const { targetId } = await send("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
    const call = (method, params) => send(method, params, sessionId);

    const errors = [];
    const external = new Set();
    let loaded;
    const load = new Promise((done) => (loaded = done));
    listeners.set(sessionId, (method, params) => {
      if (method === "Page.loadEventFired") loaded();
      if (method === "Runtime.exceptionThrown") {
        const { exception, text } = params.exceptionDetails;
        errors.push(exception?.description ?? text);
      }
      if (method === "Runtime.consoleAPICalled" && params.type === "error") {
        errors.push(params.args.map((arg) => arg.value ?? arg.description).join(" "));
      }
      const isIcon = params.entry?.url?.endsWith("/favicon.ico");
      if (method === "Log.entryAdded" && params.entry.level === "error" && !isIcon) {
        errors.push(`${params.entry.text} ${params.entry.url ?? ""}`);
      }
      if (method === "Network.requestWillBeSent") {
        const { url } = params.request;
        const isOwn = /^https?:/.test(file) && new URL(url).origin === new URL(file).origin;
        if (/^https?:/.test(url) && !isOwn) external.add(url);
      }
    });

    for (const domain of ["Page", "Runtime", "Log", "Network"]) await call(`${domain}.enable`);
    await call("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor: scale,
      mobile: width < 600,
    });
    await call("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-color-scheme", value: dark ? "dark" : "light" }],
    });
    await call("Page.navigate", {
      url: /^https?:/.test(file) ? file : pathToFileURL(resolve(file)).href,
    });
    await load;

    /** Runs a self-contained function inside the page and returns its JSON result. */
    const run = async (fn, ...args) => {
      const { result, exceptionDetails } = await call("Runtime.evaluate", {
        expression: `(${fn})(...${JSON.stringify(args)})`,
        awaitPromise: true,
        returnByValue: true,
      });
      if (exceptionDetails) {
        throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
      }
      return result.value;
    };
    await run(() => document.fonts.ready.then(() => null));

    /** Returns a PNG of `clip`, given in CSS pixels from the top left of the page. */
    const screenshot = async (clip) => {
      const { data } = await call("Page.captureScreenshot", {
        captureBeyondViewport: true,
        clip: { ...clip, scale: 1 },
      });
      return Buffer.from(data, "base64");
    };

    const close = () => send("Target.closeTarget", { targetId });
    return { run, call, screenshot, errors, external, close };
  }

  return { open, quit: () => send("Browser.close") };
}

/** Prints the open page to a PDF file, sized by its own `@page` rule. */
export async function printPdf(page, file) {
  const { data } = await page.call("Page.printToPDF", {
    preferCSSPageSize: true,
    printBackground: true,
    generateTaggedPDF: true,
    generateDocumentOutline: true,
  });
  writeFileSync(file, Buffer.from(data, "base64"));
}

/** Turns a PDF into numbered sheets of page images, for looking over a whole document. */
export async function contactSheets(open, pdf, dir, { columns, rows, pageWidth, gray = false }) {
  const pages = join(dir, "page");
  execFileSync("pdftoppm", [
    ...(gray ? ["-gray"] : []),
    ...["-png", "-scale-to-x", String(pageWidth), "-scale-to-y", "-1", pdf, pages],
  ]);
  const images = readdirSync(dir).filter((name) => /^page-\d+\.png$/.test(name)).sort();
  const sheets = [];
  for (let i = 0; i < images.length; i += columns * rows) {
    const cells = images
      .slice(i, i + columns * rows)
      .map((name, n) => `<figure><img src="${name}"><figcaption>${i + n + 1}</figcaption></figure>`);
    const html = join(dir, "sheet.html");
    writeFileSync(
      html,
      `<!doctype html><style>
        body { margin: 0; padding: 12px; width: max-content; background: #777; display: grid;
               grid-template-columns: repeat(${columns}, ${pageWidth}px); gap: 12px; }
        figure { margin: 0; } img { display: block; }
        figcaption { font: 14px sans-serif; color: #fff; text-align: center; padding-top: 4px; }
      </style>${cells.join("")}`,
    );
    const page = await open(html, { width: columns * (pageWidth + 12) + 12, height: 800 });
    const size = await page.run(() => {
      const { width, height } = document.body.getBoundingClientRect();
      return { x: 0, y: 0, width, height };
    });
    const sheet = join(dir, `sheet-${String(sheets.length + 1).padStart(2, "0")}.png`);
    writeFileSync(sheet, await page.screenshot(size));
    await page.close();
    sheets.push(sheet);
  }
  return { pageCount: images.length, sheets };
}

/** `docs/ks/index.html` is called "ks", and `docs/ks.html` is too. */
export function reportName(file) {
  const name = basename(file, ".html");
  return name === "index" ? basename(dirname(resolve(file))) : name;
}

export function previewDir(file, edition) {
  return mkdtempSync(join(tmpdir(), `writeup-${reportName(file)}-${edition}-`));
}
