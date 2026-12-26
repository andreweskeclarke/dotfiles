# Make the Kindle edition

A Kindle page is narrow and usually gray. It has no margin, no hover and no scripts, and the reader picks the font and size. The script handles the mechanical part:

| On the page | On the Kindle |
|---|---|
| Numbered margin notes, exercise answers | Pop-ups, with a list at the end |
| Margin notes without a number | An indented paragraph after the text |
| Simple inline LaTeX | Real text, which resizes with the font |
| Other LaTeX, and all drawings | Images |
| `data-only` blocks without `kindle` | Left out |

What it can't do is decide what a figure should become. That's your job.

## 1. Read the page as a Kindle reader

Go through the page and list everything that relies on interaction, color, width or the margin.

## 2. Adapt the page

Make these changes in the HTML page with `data-only`, so they survive the next build. Most of them help the PDF too.

- **Interactive figures** become two to four panels. Pick the settings where something changes, such as just before and just after a threshold, and title each panel with what it shows.
- **Words about interaction** ("drag", "hover", "the slider") need a version that fits the panels. The same goes for "in the margin" and for colors named in the text.
- **Differences shown only by color** disappear. Add a label, a dash or a hollow marker to the original figure, which improves every edition.
- **Heat maps** should run from light to dark. With two-sided color scales, both extremes turn the same gray.
- **Wide equations** shrink to fit. Split them with `aligned` when the script or the checker says so.
- **Wide tables** get cramped past about five columns. Drop columns, or swap rows and columns.
- **Long unnumbered margin notes** interrupt the text here. Give them a number so they become pop-ups.

## 3. Build

```bash
node "$SKILL/scripts/kindle.mjs" docs/<topic>/index.html
```

This writes `docs/<topic>/<topic>.epub` and prints any warnings and a list of preview sheets.

## 4. Look at every sheet

The previews are gray, at the size of a 7-inch Kindle. Check that:

- every label in every figure is readable, and nothing depended on color
- each figure is near the text that discusses it
- no sentence refers to something that isn't there
- the notes and answers at the end are complete

Fix the page and rebuild until they are. If `epubcheck` is installed, run it on the file as well.

The previews are drawn by Chrome, so they can't show exactly what Amazon's converter does. Page breaks and fonts will differ on a real Kindle.

## 5. Hand it over

Send the user the file's web address, from the same server as the page (`workflows/web.md`, "Serving pages"). On a phone they can open it and share it to the Kindle app. On a computer they can upload it at amazon.com/sendtokindle. Copying it over USB doesn't work, because Kindles can't open an EPUB until Amazon has converted it. Don't send it for them. Say that you checked previews and not a real Kindle, and ask them to tell you if anything looks wrong on theirs.

If Amazon rejects the file with a vague error such as E999, suspect a `>` in an image's alt text first, then unusual characters in the title.
