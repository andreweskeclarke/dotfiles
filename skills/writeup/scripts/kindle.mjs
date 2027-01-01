// Usage: node kindle.mjs <page.html> [out.epub]
// Rebuilds a page as an EPUB for Kindle and saves gray, e-reader-sized previews of it.
//
// Kindle has no margins, scripts or reliable SVG and MathML. So notes and answers become
// pop-ups, simple maths becomes text, and drawings and other maths become PNGs.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { contactSheets, previewDir, printPdf, reportName, withChrome } from "./chrome.mjs";

const HERE = fileURLToPath(new URL(".", import.meta.url));

// A phone-width layout suits an e-reader page, which is about as wide. At this scale a
// full-width drawing is over 1200 pixels across, the least Amazon asks for.
const SCREEN = { width: 400, height: 1800, scale: 3.5 };

/** Leaves only what belongs on a Kindle and lists what must be drawn. Runs in the page. */
function prepare() {
  for (const node of document.querySelectorAll("[data-only]")) {
    if (node.dataset.only.split(" ").includes("kindle")) node.removeAttribute("data-only");
    else node.remove();
  }
  for (const node of document.querySelectorAll("nav, .controls, .readout")) node.remove();
  for (const details of document.querySelectorAll("details")) details.open = true;
  document.head.insertAdjacentHTML(
    "beforeend",
    `<style>
      :root { --paper: #fff; }
      .sidenote, .marginnote { display: block !important; }
      .katex { display: inline-block; }
      /* A formula in a line of text sits close to the lines around it, so hide them. */
      .picturing * { visibility: hidden; }
      .picturing .pictured, .picturing .pictured * { visibility: visible; }
    </style>`,
  );

  const escape = (text) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;");

  /** Maths as HTML text, which reflows and resizes, or null if it has to be drawn. */
  function asText(node, tight = false) {
    const text = node.textContent;
    if (node.nodeType === Node.TEXT_NODE) return tight ? "" : "\u00a0"; // how KaTeX writes \,
    const join = (nodes) => {
      const parts = nodes.map((child) => asText(child, tight));
      return parts.includes(null) ? null : parts.join("");
    };
    switch (node.localName) {
      case "math":
      case "mrow":
      case "mstyle":
        return join([...node.childNodes]);
      case "semantics":
        return join([node.firstElementChild]);
      case "mi": {
        const letters = escape(text);
        switch (node.getAttribute("mathvariant")) {
          case null:
            return text.length === 1 ? `<i>${letters}</i>` : letters;
          case "normal":
            return letters;
          case "bold":
            return `<b>${letters}</b>`;
          case "bold-italic":
            return `<b><i>${letters}</i></b>`;
          default:
            return null; // blackboard bold, script and so on carry meaning
        }
      }
      case "mn":
      case "mtext":
        return escape(text);
      case "mspace":
        return tight ? "" : " ";
      case "mo": {
        if (/^[\u2061-\u2064]$/.test(text)) return ""; // invisible operators
        const before = node.previousElementSibling;
        const isPrefix = !before || (before.localName === "mo" && !/[)\]|]/.test(before.textContent));
        // = < > + − × ± →, and the relations from ∈ to ⊥
        const isSpaced = /^[=<>+−×±→\u2208-\u220d\u223c-\u22a5]$/.test(text) && !isPrefix && !tight;
        if (isSpaced) return `\u00a0${escape(text)}\u00a0`;
        return text === "," && !tight ? ", " : escape(text);
      }
      case "msub":
      case "msup":
      case "msubsup": {
        const [base, ...scripts] = [...node.children];
        const parts = [asText(base, tight), ...scripts.map((script) => asText(script, true))];
        if (parts.includes(null)) return null;
        const tags = { msub: ["sub"], msup: ["sup"], msubsup: ["sub", "sup"] }[node.localName];
        return parts[0] + tags.map((tag, i) => `<${tag}>${parts[i + 1]}</${tag}>`).join("");
      }
      default:
        return null;
    }
  }

  const pictures = [];
  const draw = (node, kind, alt) => {
    node.dataset.picture = pictures.length;
    pictures.push({ kind, alt });
  };
  for (const maths of document.querySelectorAll(".katex")) {
    if (maths.closest(".drawing")) continue; // a label, which is drawn with its figure
    const display = maths.closest(".katex-display");
    const text = display ? null : asText(maths.querySelector("math"));
    // Amazon's converter fails on > in alt text, and \gt means the same in TeX.
    const tex = maths.querySelector("annotation").textContent.trim();
    const alt = tex.replaceAll(">", "\\gt ").replaceAll("<", "\\lt ").slice(0, 140);
    if (text === null) draw(display ?? maths, display ? "equation" : "inline", alt);
    else maths.outerHTML = `<span class="${tex.length < 24 ? "short" : ""}">${text}</span>`;
  }
  for (const drawing of document.querySelectorAll(
    "figure :is(svg, canvas, img), .marginnote :is(svg, canvas, img)",
  )) {
    if (drawing.closest(".katex, [data-picture]")) continue;
    draw(drawing.closest(".drawing") ?? drawing, "drawing", drawing.getAttribute("aria-label") ?? drawing.getAttribute("alt") ?? "");
  }
  return pictures;
}

/** Scrolls a picture into view and measures it. Runs in the page. */
function measure(index, kind) {
  const node = document.querySelector(`[data-picture="${index}"]`);
  document.body.classList.toggle("picturing", kind !== "drawing");
  document.querySelector(".pictured")?.classList.remove("pictured");
  node.classList.add("pictured");
  const column = node.parentElement.clientWidth || node.closest("p, li, figure, section").clientWidth;
  let squeeze = 1;
  if (kind === "equation" && node.scrollWidth > node.clientWidth) {
    squeeze = node.clientWidth / node.scrollWidth;
    node.style.width = `${node.scrollWidth}px`;
  }
  node.scrollIntoView({ block: "center" });
  // Letters can reach outside the box of their formula, so take in every one of them.
  const letters = [...node.querySelectorAll(".katex-html *")].filter((part) => !part.children.length && part.textContent.trim());
  const boxes = [node, ...(kind === "drawing" ? [] : letters)].map((part) => part.getBoundingClientRect());
  const left = Math.min(...boxes.map((box) => box.left));
  const right = Math.max(...boxes.map((box) => box.right));
  const top = Math.min(...boxes.map((box) => box.top));
  const bottom = Math.max(...boxes.map((box) => box.bottom));

  const number = node.querySelector(".katex-tag")?.getBoundingClientRect();
  const terms = [...node.querySelectorAll(".katex-base")].map((term) => term.getBoundingClientRect());

  const baseline = document.createElement("span");
  baseline.style.display = "inline-block";
  node.after(baseline);
  const depth = bottom - baseline.getBoundingClientRect().bottom;
  baseline.remove();

  return {
    clip: { x: left + scrollX, y: top + scrollY, width: right - left, height: bottom - top },
    percent: Math.min(100, Math.round((100 * (right - left)) / column)),
    fontSize: parseFloat(getComputedStyle(node.parentElement).fontSize),
    depth,
    squeeze,
    crowded: Boolean(number) && terms.some((term) => term.right > number.left - 6),
  };
}

/** Puts an image where the picture was. Runs in the page. */
function replace(index, kind, src, alt, style) {
  const image = document.createElement("img");
  Object.assign(image, { src, alt, className: kind });
  image.style.cssText = style;
  document.querySelector(`[data-picture="${index}"]`).replaceWith(image);
}

/** Rearranges what's left for a single column and returns it as XHTML. Runs in the page. */
function finish() {
  const article = document.querySelector("article");
  const all = (selector) => [...article.querySelectorAll(selector)];
  const popUps = [];

  /** Two links that point at each other are what Kindle shows as a pop-up note. */
  function popUp(id, label, content) {
    const note = document.createElement("aside");
    note.id = id;
    note.setAttribute("epub:type", "footnote");
    note.append(...content);
    if (!note.querySelector("p")) note.innerHTML = `<p>${note.innerHTML}</p>`;
    note.querySelector("p").insertAdjacentHTML("afterbegin", `<a href="#${id}-ref">${label}.</a> `);
    popUps.push(note);

    const link = document.createElement("a");
    link.id = `${id}-ref`;
    link.href = `#${id}`;
    link.setAttribute("epub:type", "noteref");
    link.textContent = label;
    return link;
  }

  all(".sidenote").forEach((note, i) => {
    const mark = document.createElement("sup");
    mark.append(popUp(`note-${i + 1}`, `${i + 1}`, note.childNodes));
    note.replaceWith(mark);
  });
  all("details.answer").forEach((details, i) => {
    details.querySelector("summary").remove();
    const line = document.createElement("p");
    line.append(popUp(`answer-${i + 1}`, `Answer ${i + 1}`, details.childNodes));
    details.replaceWith(line);
  });
  for (const details of all("details")) {
    const opened = document.createElement("div");
    opened.innerHTML = `<p><b>${details.querySelector("summary").innerHTML}</b></p>`;
    details.querySelector("summary").remove();
    opened.append(...details.childNodes);
    details.replaceWith(opened);
  }

  const lastAfter = new Map();
  for (const note of all(".marginnote")) {
    const host = note.closest("p, ul, ol, dl, table, figure, blockquote");
    const block = document.createElement("div");
    block.className = "margin-note";
    block.append(...note.childNodes);
    note.remove();
    (lastAfter.get(host) ?? host).after(block);
    lastAfter.set(host, block);
  }
  for (const figure of all("figure")) {
    // Several panels may run over a page, so there the caption stays first.
    if (figure.querySelector(".panels")) figure.className = "long";
    else figure.append(figure.querySelector("figcaption") ?? "");
  }
  for (const node of all("label, input, button, select, output, script, style")) node.remove();

  if (popUps.length) {
    const notes = document.createElement("section");
    notes.className = "notes";
    const hasAnswers = popUps.some(({ id }) => id.startsWith("answer"));
    notes.innerHTML = `<h2>${hasAnswers ? "Notes and answers" : "Notes"}</h2>`;
    notes.append(...popUps);
    article.insertBefore(notes, article.querySelector(":scope > footer"));
  }

  for (const link of all("a[href]")) {
    const href = link.getAttribute("href");
    const works = /^(https?|mailto):/.test(href) || (href[0] === "#" && document.getElementById(href.slice(1)));
    if (!works) link.replaceWith(...link.childNodes);
  }
  const headings = all("h2").map((heading, i) => {
    heading.id ||= `heading-${i + 1}`;
    return { id: heading.id, text: heading.textContent };
  });

  const KEEP = new Set(["id", "class", "href", "src", "alt", "epub:type", "colspan", "rowspan", "lang"]);
  for (const node of all("*")) {
    for (const { name } of [...node.attributes]) {
      // Images are all ours by now, and their style is their size.
      const isSize = name === "style" && node.localName === "img";
      if (!KEEP.has(name) && !isSize) node.removeAttribute(name);
    }
    if (node.className === "") node.removeAttribute("class");
  }
  const meta = (name) => document.querySelector(`meta[name="${name}"]`)?.content ?? "";
  const serializer = new XMLSerializer();
  return {
    body: [...article.children]
      .map((node) => serializer.serializeToString(node))
      .join("\n")
      .replaceAll(' xmlns="http://www.w3.org/1999/xhtml"', ""),
    headings,
    title: document.title,
    subtitle: article.querySelector(".subtitle")?.textContent ?? "",
    author: meta("author"),
    language: document.documentElement.lang || "en",
  };
}

const xml = (text) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");

const xhtml = ({ title, language }, body) => `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="${language}" xml:lang="${language}">
<head><title>${xml(title)}</title><link rel="stylesheet" href="kindle.css"/></head>
<body>
${body}
</body>
</html>
`;

const contents = ({ headings }) => `<nav epub:type="toc"><h1>Contents</h1><ol>
<li><a href="text.xhtml">Start</a></li>
${headings.map(({ id, text }) => `<li><a href="text.xhtml#${id}">${xml(text)}</a></li>`).join("\n")}
</ol></nav>`;

function packageFile({ title, author, language }, pictures) {
  const hash = createHash("sha256").update(title).digest("hex");
  const id = [hash.slice(0, 8), hash.slice(8, 12), hash.slice(12, 16), hash.slice(16, 20), hash.slice(20, 32)].join("-");
  return `<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
<dc:identifier id="id">urn:uuid:${id}</dc:identifier>
<dc:title>${xml(title)}</dc:title>
<dc:language>${language}</dc:language>
${author && `<dc:creator>${xml(author)}</dc:creator>`}
<meta property="dcterms:modified">${new Date().toISOString().slice(0, 19)}Z</meta>
</metadata>
<manifest>
<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
<item id="text" href="text.xhtml" media-type="application/xhtml+xml"/>
<item id="css" href="kindle.css" media-type="text/css"/>
<item id="cover" href="cover.png" media-type="image/png" properties="cover-image"/>
${pictures.map((_, i) => `<item id="picture-${i}" href="picture-${i}.png" media-type="image/png"/>`).join("\n")}
</manifest>
<spine><itemref idref="text"/></spine>
</package>
`;
}

const cover = ({ title, subtitle, author }) => `<!doctype html><meta charset="utf-8">
<link rel="stylesheet" href="file://${resolve(HERE, "../assets/tufte.css")}">
<style>
  body { box-sizing: border-box; width: 800px; height: 1280px; margin: 0; padding: 200px 90px 90px;
         display: flex; flex-direction: column; background: #fffff8; color: #111; }
  h1 { margin: 0 0 36px; font-size: 76px; line-height: 1.1; }
  p { margin: 0; font-size: 36px; line-height: 1.3; font-style: italic; }
  p + p { margin-top: auto; padding-top: 24px; border-top: 1px solid #111; font-style: normal; }
</style>
<h1>${xml(title)}</h1><p>${xml(subtitle)}</p><p>${xml(author)}</p>`;

/** Draws every picture, swaps them into the page, and returns warnings about them. */
async function drawPictures(page, pictures, book) {
  const warnings = [];
  const styles = [];
  for (const [i, { kind, alt }] of pictures.entries()) {
    const { clip, percent, fontSize, depth, squeeze, crowded } = await page.run(measure, i, kind);
    writeFileSync(join(book, `picture-${i}.png`), await page.screenshot(clip));
    const em = (pixels) => `${(pixels / fontSize).toFixed(3)}em`;
    styles.push(
      kind === "inline" ? `height: ${em(clip.height)}; vertical-align: ${em(-depth)}` : `width: ${percent}%`,
    );

    if (squeeze < 0.8) warnings.push(`equation "${alt.slice(0, 40)}" shrinks to ${Math.round(squeeze * 100)}%; split it for Kindle`);
    if (crowded) warnings.push(`equation "${alt.slice(0, 40)}" runs into its number; shorten it or split it`);
    if (kind === "drawing" && !alt) warnings.push(`picture-${i}.png has no alt text`);
    if (kind === "drawing" && /[<>]/.test(alt)) warnings.push(`"${alt}" contains < or >, which breaks Amazon's converter`);
  }
  // Swap them in last. A new image moves the page as it loads, which would crop the next picture.
  for (const [i, { kind, alt }] of pictures.entries()) {
    await page.run(replace, i, kind, `picture-${i}.png`, alt, styles[i]);
  }
  return warnings;
}

const [file, out = file && join(file, "..", `${reportName(file)}.epub`)] = process.argv.slice(2);
if (!file) throw new Error("Usage: node kindle.mjs <page.html> [out.epub]");
const dir = previewDir(file, "kindle");
const book = join(dir, "book/OEBPS");
mkdirSync(join(dir, "book/META-INF"), { recursive: true });
mkdirSync(book);

await withChrome(async (open) => {
  const page = await open(file, SCREEN);
  const pictures = await page.run(prepare);
  const warnings = [...page.errors, ...(await drawPictures(page, pictures, book))];
  const text = await page.run(finish);

  writeFileSync(join(dir, "cover.html"), cover(text));
  const front = await open(join(dir, "cover.html"), { width: 800, height: 1280, scale: 2 });
  writeFileSync(join(book, "cover.png"), await front.screenshot({ x: 0, y: 0, width: 800, height: 1280 }));

  copyFileSync(join(HERE, "kindle.css"), join(book, "kindle.css"));
  writeFileSync(join(book, "text.xhtml"), xhtml(text, text.body));
  writeFileSync(join(book, "nav.xhtml"), xhtml({ ...text, title: "Contents" }, contents(text)));
  writeFileSync(join(book, "content.opf"), packageFile(text, pictures));
  writeFileSync(
    join(dir, "book/META-INF/container.xml"),
    `<?xml version="1.0"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
<rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles>
</container>
`,
  );
  writeFileSync(join(dir, "book/mimetype"), "application/epub+zip");
  rmSync(out, { force: true });
  const zip = (...args) => execFileSync("zip", ["-q", "-X", ...args], { cwd: join(dir, "book") });
  zip("-0", resolve(out), "mimetype"); // has to come first, uncompressed
  zip("-9", "-r", resolve(out), "META-INF", "OEBPS");

  const reader = await open(join(book, "text.xhtml"), { width: 400, height: 540 });
  await reader.run(() => {
    const style = document.createElement("style");
    style.textContent = `@page { size: 4.2in 5.6in; margin: 0.35in 0.3in; }
      html { font: 10.5pt/1.4 Georgia, "Noto Serif", serif; }`;
    document.head.append(style);
  });
  await printPdf(reader, join(dir, "preview.pdf"));
  const { sheets } = await contactSheets(open, join(dir, "preview.pdf"), dir, {
    columns: 4,
    rows: 2,
    pageWidth: 480,
    gray: true,
  });

  for (const warning of warnings) console.log(`- ${warning}`);
  console.log(`${out}: ${(statSync(out).size / 1e6).toFixed(1)} MB, ${pictures.length} pictures`);
  console.log(`Look at every sheet:\n${sheets.join("\n")}`);
});
