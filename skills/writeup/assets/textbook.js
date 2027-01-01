// Typesets LaTeX: \( inline \) and \[ display \] in text, and \( \) in the labels of drawings.
// Also lists the page's sections in the left margin of a wide screen.
// Load after katex.min.js and auto-render.min.js.

function typeset(node) {
  renderMathInElement(node, {
    delimiters: [
      { left: "\\[", right: "\\]", display: true },
      { left: "\\(", right: "\\)", display: false },
    ],
    ignoredTags: ["svg", "script", "style", "pre", "code"],
    throwOnError: false,
  });
}

/** Where a label sits, in the drawing's own units, after any transforms around it. */
function placeOf(text, svg) {
  let point = new DOMPoint(text.x.baseVal[0]?.value ?? 0, text.y.baseVal[0]?.value ?? 0);
  for (let node = text; node !== svg; node = node.parentNode) {
    const transform = node.transform?.baseVal.consolidate();
    if (transform) point = point.matrixTransform(transform.matrix);
  }
  return point;
}

/**
 * KaTeX makes HTML, and Safari puts HTML inside an SVG in the wrong place (WebKit bug 23113).
 * So labels that contain LaTeX are hidden and set in a layer over the drawing instead, at the
 * same place and size.
 */
function typesetLabels(svg) {
  const labels = [...svg.querySelectorAll("text")].filter((text) => text.textContent.includes("\\("));
  if (!svg.parentElement.matches(".drawing")) {
    if (!labels.length) return;
    const drawing = document.createElement("div");
    drawing.className = "drawing";
    if (svg.dataset.only) drawing.dataset.only = svg.dataset.only;
    svg.replaceWith(drawing);
    drawing.append(svg, document.createElement("div"));
  }
  const layer = svg.nextElementSibling;
  const frame = svg.viewBox.baseVal;
  layer.replaceChildren(
    ...labels.map((text) => {
      text.classList.add("typeset");
      const { fontSize, fontWeight, textAnchor } = getComputedStyle(text);
      const { x, y } = placeOf(text, svg);
      const label = document.createElement("span");
      label.className = `label ${textAnchor}`;
      label.textContent = text.textContent;
      label.style.left = `${(100 * (x - frame.x)) / frame.width}%`;
      label.style.top = `${(100 * (y - frame.y)) / frame.height}%`;
      label.style.fontSize = `${(100 * parseFloat(fontSize)) / frame.width}cqw`;
      label.style.fontWeight = fontWeight;
      return label;
    }),
  );
  typeset(layer);
}

typeset(document.body);
for (const svg of document.querySelectorAll("figure svg, .marginnote svg")) {
  if (svg.closest(".katex")) continue;
  typesetLabels(svg);
  // Interactive figures redraw themselves, so set their labels again when they do.
  new MutationObserver(() => typesetLabels(svg)).observe(svg, { childList: true, subtree: true });
}

/** Lists the title and every h2 beside the article, and marks the one being read. */
function addContents(article) {
  const entries = [...article.querySelectorAll("h1, h2")].map((heading, i) => {
    const target = heading.closest("section[id]") ?? heading;
    target.id ||= `heading-${i}`;
    const link = document.createElement("a");
    link.href = `#${target.id}`;
    link.append(...heading.cloneNode(true).childNodes);
    for (const note of link.querySelectorAll("label, input, .sidenote, .marginnote")) note.remove();
    return { heading, link };
  });

  const nav = document.createElement("nav");
  nav.className = "contents";
  nav.setAttribute("aria-label", "On this page");
  const list = document.createElement("ol");
  for (const { link } of entries) {
    const item = document.createElement("li");
    item.append(link);
    list.append(item);
  }
  nav.append(list);
  article.before(nav);

  function markCurrent() {
    const isAtEnd = scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
    const started = entries.filter(({ heading }) => heading.getBoundingClientRect().top < innerHeight / 3);
    const current = (isAtEnd ? entries : started).at(-1) ?? entries[0];
    for (const { link } of entries) {
      if (link === current?.link) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
  }
  addEventListener("scroll", markCurrent, { passive: true });
  addEventListener("resize", markCurrent);
  markCurrent();
}

const article = document.querySelector("body > article:not(.index)");
if (article) addContents(article);
