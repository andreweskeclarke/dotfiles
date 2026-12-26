# Choosing and drawing figures

## Decide what it says

Write one sentence that the figure should make obvious, such as "Energy enters at long waves and leaves at short waves." If you can't, the page doesn't need the figure. If the sentence needs "and also", draw two figures.

## Choose a form

| The reader needs to see | Draw |
|---|---|
| How data moves through the system | Boxes and arrows, with the real shape on each arrow: `[8, 2048, 64]` |
| What talks to what, or what contains what | Boxes in labeled regions, one kind of relation per diagram |
| What happens when | A timeline with one row per actor |
| What an operation does to an array | Grids of cells, with one cell or row traced from input to output |
| How a quantity changes | A line chart |
| A field over space and time | A heat map |
| How settings compare | Small panels with the same axes |
| What one parameter does | A slider on the web, panels elsewhere |

For anything with axes and data, use the `dataviz` skill if it's available to pick the chart type and marks. Use the colors below, which come from its palette and are already checked against this page's backgrounds.

## Draw it

Write diagrams as inline SVG, so they follow the page's colors and dark mode.

- **Size.** Use `viewBox="0 0 400 H"` and `font-size="13"`. The checker rejects text that comes out under 11 pixels on a phone. If something can't fit in 400 units, turn it to run top to bottom, or split it.
- **Labels go on the things they name.** Use a legend only when there's no room. Keep labels off lines.
- **Formulas in labels are LaTeX too**: `<text x="63" y="49">state \(\mathbf{r}(t)\)</text>`. Put `x` and `y` on the `<text>` itself, and don't rotate it. In JavaScript, write ``String.raw`\(\lambda_1\)` `` so the backslashes survive.
- **Color.** `var(--series-1)`, `var(--series-2)` and `var(--series-3)`, in that order and no further. Use `var(--ink)` for lines, `var(--ink-2)` for axes, `var(--hairline)` for gridlines and `var(--wash)` for quiet areas. Never write a color directly, or it breaks in dark mode. Dark mode also swaps light and dark, so don't call a mark "dark" or "light" in the text.
- **Gray.** The three series colors turn into similar grays. When a figure uses more than one, also label each directly, or change the dash or fill.
- **Heat maps** run light to dark in one hue. If the sign of the value matters, mark the zero line.
- **Meaning.** Every line, color and dash means something, and the figure or caption says what. Remove what doesn't.
- **Position.** Inputs on the left or top, outputs on the right or bottom. Line up things that the reader should compare.
- **Words for screen readers.** Give every drawing `role="img"` and an `aria-label` under 140 characters that says what it shows. It becomes the image's description on Kindle, where `<` and `>` can break the conversion, so write them as words.

```html
<svg viewBox="0 0 400 90" role="img" aria-label="The reservoir state feeds a linear readout">
  <defs>
    <marker id="tip" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto-start-reverse" markerUnits="userSpaceOnUse"><path d="M0 0L8 4L0 8Z" fill="var(--ink)"/></marker>
  </defs>
  <rect x="8" y="20" width="110" height="50" rx="4" fill="var(--wash)"/>
  <rect x="282" y="20" width="110" height="50" rx="4" fill="var(--wash)"/>
  <path d="M124 45H276" stroke="var(--ink)" stroke-width="1.5" marker-end="url(#tip)"/>
  <g font-size="13" text-anchor="middle">
    <text x="63" y="49">reservoir</text>
    <text x="337" y="49">readout</text>
    <text x="200" y="37">\(\mathbf{r}(t)\)</text>
  </g>
</svg>
```

Marker ids are shared by the whole page, so define each marker once.

## Plot data

Have the figure script write its numbers to `figures.js` as `const figures = {...};`, load that with a `<script>` tag, and draw with a few lines of plain JavaScript. The page then works from disk and offline, and rerunning the script updates it. Save large fields as a PNG and place it in an SVG with `<image>`, so the axis labels stay sharp. `examples/textbook/` does all of this.

Round values to what the drawing can show. A page shouldn't load megabytes of digits.

## Make it interactive

- Change one thing at a time, and let the reader control the input and watch the output.
- Put the control directly above the drawing, with its current value beside it.
- Start on the setting the text talks about. The figure should make its point before anyone touches it.
- Say in the caption what to try and what to notice.
- Use a real `<input>`, `<button>` or `<select>`, so it works by touch and keyboard.
- Add panels for the other editions, drawn by the same function so they can't disagree.
