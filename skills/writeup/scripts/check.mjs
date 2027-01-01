// Usage: node check.mjs <page.html or web address>
// Lists problems on a page and saves screenshots of it, for desktop, dark mode and phone.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { previewDir, withChrome } from "./chrome.mjs";

const VIEWS = [
  { name: "desktop", width: 1280, height: 1500 },
  { name: "dark", width: 1280, height: 1500, dark: true },
  { name: "phone", width: 390, height: 1500, scale: 2 },
];

/** Problems that don't depend on the size of the screen. Runs inside the page. */
function findMistakes() {
  const found = [];
  const all = (selector) => [...document.querySelectorAll(selector)];
  const place = (node) => node.closest("[id]")?.id ?? node.tagName.toLowerCase();

  const ids = all("[id]").map((node) => node.id);
  for (const id of new Set(ids.filter((id, i) => ids.indexOf(id) !== i))) {
    found.push(`id "${id}" is used more than once`);
  }
  for (const note of all(".sidenote, .marginnote")) {
    const [toggle, label] = [note.previousElementSibling, note.previousElementSibling?.previousElementSibling];
    if (!toggle?.matches("input.margin-toggle") || label?.htmlFor !== toggle.id) {
      found.push(`note "${note.textContent.trim().slice(0, 40)}" needs a label and checkbox just before it`);
    }
  }
  if (!document.querySelector("article:is(.index, .textbook, .paper, .report, .update)")) {
    found.push('the page doesn\'t say what kind it is; write <article class="textbook">, or paper, report or update');
  }
  if (!document.querySelector("article.index")) {
    const signature = document.querySelector("article > footer:last-child")?.textContent.trim();
    if (!signature) found.push("the page isn't signed; end the article with <footer>Written by [model] on [date].</footer>");
    else if (!/^Written by [^[\]]+ on [^[\]]*\b\d{4}\b/.test(signature)) {
      found.push(`signature "${signature}" needs the full name of the model that wrote the page, and the date`);
    }
  }

  for (const math of all(".katex-error")) found.push(`bad maths: ${math.title}`);

  // Numbers are typed by hand so that they survive on Kindle, so check the counting.
  const numbers = new Map();
  for (const kind of ["Figure", "Table", "Listing"]) {
    const labels = all("figcaption, caption").filter((node) => node.textContent.trim().startsWith(kind));
    labels.forEach((node, i) => {
      const number = node.textContent.trim().match(/\d+/)?.[0];
      if (number !== String(i + 1)) found.push(`${kind} ${number} should be ${kind} ${i + 1}`);
      numbers.set(place(node), `${kind} ${number}`);
    });
  }
  all(".katex-display .katex-tag").forEach((tag, i) => {
    if (tag.textContent !== `(${i + 1})`) found.push(`equation ${tag.textContent} should be (${i + 1})`);
  });
  for (const link of all('a[href^="#"]')) {
    const id = link.getAttribute("href").slice(1);
    if (!document.getElementById(id)) found.push(`link "${link.textContent}" points to missing #${id}`);
    const name = link.textContent.trim().replace(/\s/g, " ");
    if (/^(Figure|Table|Listing) \d+$/.test(name) && numbers.get(id) !== name) {
      found.push(`link "${name}" points to ${numbers.get(id) ?? `#${id}`}`);
    }
  }

  for (const figure of all("figure")) {
    if (!figure.querySelector("figcaption")) found.push(`figure in ${place(figure)} has no caption`);
    const isInteractive = figure.querySelector("input:not(.margin-toggle), button, select");
    for (const edition of ["print", "kindle"]) {
      if (isInteractive && !figure.querySelector(`[data-only~="${edition}"]`)) {
        found.push(`${place(figure)} is interactive but has no ${edition} version`);
      }
    }
  }
  for (const drawing of all("figure :is(svg, canvas), .marginnote :is(svg, canvas)")) {
    if (drawing.closest(".katex")) continue;
    const label = drawing.getAttribute("aria-label");
    if (!label) found.push(`drawing in ${place(drawing)} has no aria-label`);
    else if (label.length > 140) found.push(`aria-label in ${place(drawing)} is over 140 characters`);
  }
  for (const image of all("img:not([alt])")) found.push(`${image.getAttribute("src")} has no alt text`);

  const text = document.createTreeWalker(document.querySelector("article") ?? document.body, NodeFilter.SHOW_TEXT);
  while (text.nextNode()) {
    const node = text.currentNode;
    if (node.parentElement.closest("code, pre, script, style, .katex, .typeset, .margin-toggle")) continue;
    const around = (at) => `"${node.data.slice(Math.max(0, at - 20), at + 15).trim()}"`;
    const quote = node.data.search(/['"]/);
    if (quote >= 0) found.push(`straight quote in ${around(quote)}`);
    // Greek letters, raised or lowered digits, and signs that belong in a formula
    const symbol = node.data.search(/[\u0370-\u03ff\u00b2\u00b3\u00b9\u2070-\u209c\u00d7\u2200-\u2211\u2213-\u22ff]/);
    if (symbol >= 0) found.push(`formula without LaTeX in ${around(symbol)}`);
  }
  const faked = "sub, sup, tspan[baseline-shift], tspan[font-style], tspan[dy]:not([x])";
  for (const node of all(`i, em, ${faked}`)) {
    const letters = node.textContent.trim();
    if (!node.closest(".katex") && (/^[a-zA-Z]$/.test(letters) || node.matches(faked))) {
      found.push(`formula without LaTeX: "${letters}" in ${place(node)}`);
    }
  }
  return found;
}

/** Sentences that deny one thing to say another, or stack up denials. Runs inside the page. */
function findContrasts() {
  const deny = "(no|nobody|nothing|none|never)";
  const be = "(’s|’re| is| are| was| were)";
  const forms = [
    `\\b(is|are|was|were)(n’t| not)\\b[^.?!]*[.;:,—–] (it|they|that|this|you|we)${be}\\b`, // It isn’t X. It’s Y.
    "(n’t|\\bnot|\\bmore than) (just|only|merely|simply)\\b", // not just X
    "\\bnot\\b[^.?!;:]{1,40}\\bbut\\b", // not X but Y
    "(,| and) not (?!\\w+ing\\b)\\w", // X, not Y
    `\\b${deny}\\b[^.?!;]{1,60}([,.;]| and)( and)? ${deny}\\b`, // no X, no Y
    "n’t[.?!]", // X is. Y isn’t.
    "\\b(tempting to|might (think|expect|assume|guess))\\b", // You might think X, but Y
    "\\? No\\b(?! one)", // Does it X? No, Y
  ].map((form) => new RegExp(form, "i"));
  const blocks = "p, li, h1, h2, h3, figcaption, caption, td, th, summary, .sidenote, .marginnote";
  return [...document.querySelectorAll(`article :is(${blocks})`)].flatMap((block) => {
    const copy = block.cloneNode(true);
    for (const math of copy.querySelectorAll(".katex")) math.replaceWith("x");
    for (const node of copy.querySelectorAll(`label, svg, pre, ${blocks}`)) node.remove();
    const text = copy.textContent.replace(/\s+/g, " ").trim();
    const at = forms.map((form) => text.search(form)).find((start) => start >= 0);
    return at === undefined ? [] : [`contrast in "${text.slice(Math.max(0, at - 40), at + 60)}"; say what is true instead`];
  });
}

/** Things that don't fit or can't be read at the current width. Runs inside the page. */
function findMisfits() {
  const found = [];
  const page = document.documentElement;
  const scrolls = (node) => node && (/auto|scroll/.test(getComputedStyle(node).overflowX) || scrolls(node.parentElement));
  if (page.scrollWidth > page.clientWidth) {
    const wide = [...document.querySelectorAll("article *:not(.katex-mathml, .katex-mathml *)")].filter(
      (node) => node.getBoundingClientRect().right > page.clientWidth + 1 && !scrolls(node.parentElement),
    );
    const names = wide.slice(0, 3).map((node) => `${node.tagName.toLowerCase()} in ${node.closest("[id]")?.id}`);
    found.push(`page scrolls sideways: ${names.join(", ") || "cause not found"}`);
  }
  for (const equation of document.querySelectorAll(".katex-display")) {
    const terms = [...equation.querySelectorAll(".katex-base")].map((node) => node.getBoundingClientRect());
    if (!equation.clientWidth || !terms.length) continue; // belongs to another edition
    const tex = equation.querySelector("annotation").textContent.trim().slice(0, 40);
    const number = equation.querySelector(".katex-tag")?.getBoundingClientRect();
    const end = Math.max(...terms.map(({ right }) => right));
    const needed = end - Math.min(...terms.map(({ left }) => left));
    if (needed > equation.clientWidth) {
      found.push(`equation "${tex}" is ${Math.round(needed)}px wide but has ${equation.clientWidth}px; split it with aligned`);
    } else if (number && end > number.left - 6) {
      found.push(`equation "${tex}" runs into its number; shorten it or split it with aligned`);
    }
  }
  const fontSize = (node) => parseFloat(getComputedStyle(node).fontSize);
  const boxOf = (node) => {
    const contents = document.createRange();
    contents.selectNodeContents(node);
    return contents.getBoundingClientRect();
  };
  /** The visible parts of a label set by KaTeX, which also holds a hidden copy for screen readers. */
  const visibleParts = (label) => [
    ...label.querySelectorAll(".katex-html"),
    ...[...label.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE),
  ];
  for (const svg of document.querySelectorAll("article svg:not(.katex svg)")) {
    if (!svg.getClientRects().length) continue; // belongs to another edition
    const place = svg.closest("[id]")?.id;
    const frame = svg.getBoundingClientRect();
    const plain = [...svg.querySelectorAll("text:not(.typeset)")].map((node) => ({
      name: node.textContent.trim(),
      size: node.getScreenCTM().a * fontSize(node),
      boxes: [node.getBoundingClientRect()],
    }));
    const layer = svg.parentElement.matches(".drawing") ? [...svg.nextElementSibling.children] : [];
    const latex = [...svg.querySelectorAll(".typeset")].map((source, i) => ({
      name: source.textContent.trim(),
      size: fontSize(layer[i]),
      boxes: visibleParts(layer[i]).map(boxOf),
    }));
    const labels = [...plain, ...latex].map(({ name, size, boxes }) => {
      const [top, bottom] = [Math.min(...boxes.map((box) => box.top)), Math.max(...boxes.map((box) => box.bottom))];
      const spare = (bottom - top) * 0.2; // boxes are taller than their letters
      return {
        name,
        size,
        left: Math.min(...boxes.map((box) => box.left)),
        right: Math.max(...boxes.map((box) => box.right)),
        top: top + spare,
        bottom: bottom - spare,
      };
    });
    labels.forEach((a, i) => {
      if (a.size < 11) found.push(`"${a.name}" in ${place} is ${a.size.toFixed(1)}px, too small to read`);
      if (a.left < frame.left - 1 || a.right > frame.right + 1 || a.top < frame.top || a.bottom > frame.bottom) {
        found.push(`"${a.name}" in ${place} is cut off at the edge of the drawing`);
      }
      for (const b of labels.slice(i + 1)) {
        if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) {
          found.push(`"${a.name}" and "${b.name}" overlap in ${place}`);
        }
      }
    });
  }
  return found;
}

/** Counts what a reader reads, without notes, captions, formulas and code. Runs inside the page. */
function measureLength() {
  const text = (document.querySelector("article") ?? document.body).cloneNode(true);
  const figures = text.querySelectorAll("figure, section > table").length;
  for (const node of text.querySelectorAll("nav, footer, figure, table, .sidenote, .marginnote, .katex, script, style")) node.remove();
  return { words: text.textContent.match(/[\p{L}\d][^\s]*/gu)?.length ?? 0, figures };
}

const [file] = process.argv.slice(2);
if (!file) throw new Error("Usage: node check.mjs <page.html>");
const dir = previewDir(file, "web");

let length;
const problems = await withChrome(async (open) => {
  const found = new Set();
  await Promise.all(
    VIEWS.map(async ({ name, ...viewport }) => {
      const page = await open(file, viewport);
      length ??= await page.run(measureLength);
      for (const mistake of await page.run(findMistakes)) found.add(mistake);
      for (const contrast of await page.run(findContrasts)) found.add(contrast);
      for (const misfit of await page.run(findMisfits)) found.add(`${name}: ${misfit}`);
      for (const error of page.errors) found.add(error);
      for (const url of page.external) found.add(`loads ${url}, so it breaks offline`);

      const height = await page.run(() => document.documentElement.scrollHeight);
      for (let y = 0, part = 1; y < height; y += viewport.height, part++) {
        const clip = { x: 0, y, width: viewport.width, height: Math.min(viewport.height, height - y) };
        const number = String(part).padStart(2, "0");
        writeFileSync(join(dir, `${name}-${number}.png`), await page.screenshot(clip));
      }
    }),
  );
  return found;
});

console.log(problems.size ? [...problems].map((problem) => `- ${problem}`).join("\n") : "No problems found.");
console.log(`Length: ${length.words} words, ${length.figures} figures and tables.`);
console.log(`Screenshots: ${dir}`);
process.exitCode = problems.size ? 1 : 0;
