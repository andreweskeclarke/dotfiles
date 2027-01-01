# Markup

Load only the files in `docs/assets/`. A page that loads anything from the internet breaks offline, and the checker reports it.

## Page

```html
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Same as the h1</title>
<meta name="author" content="Name of the project">
<meta name="description" content="One sentence on what the reader will understand.">
<link rel="stylesheet" href="../assets/katex/katex.min.css">
<link rel="stylesheet" href="../assets/tufte.css">
<link rel="stylesheet" href="../assets/textbook.css">
<script defer src="../assets/katex/katex.min.js"></script>
<script defer src="../assets/katex/auto-render.min.js"></script>
<script defer src="../assets/textbook.js"></script>
</head>
<body>
<article class="[textbook, paper, report or update]">
<nav><a href="../index.html">All pages</a></nav>
<h1>Title</h1>
<p class="subtitle">One line that adds to the title</p>
<section id="short-name">
<h2>A question the reader would ask</h2>
<p>Text.</p>
</section>
<footer>Written by [model] on [date].</footer>
</article>
</body>
</html>
```

The title, the description, the kind in `article` and the signature also appear on the home page that lists every write-up, so they should make sense there on their own.

The footer is the page's signature, and it stays last in every edition. Fill in the full name of the model you're running as and today's date: "Written by Claude Opus 5.6 on December 26, 2026." When you revise a page, leave that sentence alone and add one after it, "Revised by … on …", in place of any earlier revision.

On screens 1,200 pixels or wider, `textbook.js` lists the title and every `h2` in the left margin and marks the section being read. Don't write that list by hand. Keep headings short enough to read well there.

Using the project's name as the author keeps its reports together in a Kindle library. Paragraphs, figures, tables, boxes and lists go directly inside a `section`, which is what sets their width. Use `h3` sparingly and nothing deeper.

## Index page

`docs/index.html` lists every page under its kind, with updates newest first. It uses the same head, with `assets/` in place of `../assets/`, and needs no signature:

```html
<article class="index">
<nav><a href="../">All projects</a></nav>
<h1>Project name</h1>
<p class="subtitle">What the project is about</p>
<section id="chapters">
<h2>Chapters</h2>
<ul>
<li><a href="topic/index.html">Title of the page</a>. One sentence on what it answers.</li>
</ul>
</section>
</article>
```

If the project has other web pages, such as a data explorer, list those too, with their full address and how to start them. The home page copies any item that begins with a link to an `http` address.

## Margin notes

A numbered note, for sources and side facts. The label, checkbox and note must stay together in this order, with a new id each time:

```html
<p>The claim.<label for="sn-source" class="margin-toggle sidenote-number"></label><input type="checkbox" id="sn-source" class="margin-toggle"><span class="sidenote">Where it comes from.</span> The text goes on.</p>
```

A note without a number, for a remark or a small picture beside a paragraph:

```html
<label for="mn-slice" class="margin-toggle">&#8853;</label><input type="checkbox" id="mn-slice" class="margin-toggle"><span class="marginnote"><svg …></svg>What it shows.</span>
```

Notes sit inside a paragraph, so they can hold text, links, LaTeX and drawings, but no paragraphs or lists.

## LaTeX

Every formula is LaTeX, even a single letter, and also in captions, table headings and drawings. Write `\(k\)` inside text. An equation on its own line gets a number typed in `\tag`:

```html
<p>\[ \sigma(k) = k^2 - k^4 \tag{2} \]</p>
```

Plain numbers such as 0.048 can stay as text. Write `<` as `&lt;`.

The first time an equation appears, use the most familiar notation and label its parts with names that the text and figures then reuse. Introduce shorthand such as \(u_{xx}\) later, in a margin note:

```html
<p>\[ \frac{\partial u}{\partial t} =
-\underbrace{\frac{\partial^2 u}{\partial x^2}}_{\text{feed}}
-\underbrace{\frac{\partial^4 u}{\partial x^4}}_{\text{drain}}
-\underbrace{u\,\frac{\partial u}{\partial x}}_{\text{mix}} \tag{1} \]</p>
```

Let LaTeX choose the spacing. The only space to add by hand is `\,` between the factors of a product.

Split an equation that is too wide for a phone:

```html
<p>\[ \begin{aligned}
\mathbf{r}(t+1) = {}& (1-\alpha)\,\mathbf{r}(t) \\
& {}+ \alpha \tanh\!\big(\mathbf{W}\,\mathbf{r}(t) \\
& \qquad {}+ \mathbf{W}_{\text{in}}\,\mathbf{u}(t)\big)
\end{aligned} \tag{1} \]</p>
```

## Figures

The caption comes first in the HTML. It appears in the margin on a wide screen and below the drawing on a phone.

```html
<figure id="fig-name">
<figcaption><b>Figure 1.</b> What to notice, then how to read it.</figcaption>
<svg viewBox="0 0 400 200" role="img" aria-label="What it shows">…</svg>
</figure>
```

An interactive figure, with panels for the editions that can't run it:

```html
<figure id="fig-name">
<figcaption><b>Figure 2.</b> What it shows. <span data-only="web">Drag the slider to …</span><span data-only="print kindle">From top to bottom, …</span></figcaption>
<div data-only="web">
  <div class="controls"><label for="size">Size</label><input type="range" id="size" min="1" max="9" value="3"><output id="size-value" for="size">3</output></div>
  <svg …></svg>
  <p class="readout" id="size-readout"></p>
</div>
<div class="panels" data-only="print kindle"><svg …></svg><svg …></svg></div>
</figure>
```

`class="wide"` lets a figure run across the margin, with its caption on top. Its text shrinks on a phone, so a wide drawing needs larger text than usual.

Refer to a nearby figure as plain "Figure 1". Link to one that is further away: `<a href="#fig-name">Figure 1</a>`.

## Boxes

One style for definitions, worked examples and exercises, and for the summary that opens a paper ("In short.") or a report ("Answer."). The bold opening says which it is.

```html
<div class="box">
<p><b>Worked example: a ring of 22.</b> …</p>
</div>

<div class="box">
<p><b>Try it.</b> The question?</p>
<details class="answer"><summary>Answer</summary><p>The working and the result.</p></details>
</div>
```

`class="answer"` moves the answer to the end in print and into a pop-up on Kindle. A plain `<details>` is for an optional derivation, and opens in place in both.

## Tables

```html
<table id="table-name">
<caption><b>Table 1.</b> What the numbers show.</caption>
<thead><tr><th>name</th><th class="num">value</th></tr></thead>
<tbody><tr><td>first</td><td class="num">0.048</td></tr></tbody>
</table>
```

Wrap a table wider than the text column in `<div class="table-wrapper">`.

## Code

```html
<figure id="listing-name">
<figcaption><b>Listing 1.</b> What it does, from <code>package/module.py:42</code>.</figcaption>
<pre><code>…</code></pre>
</figure>
```

Show about ten lines, and keep them under 60 characters wide.
