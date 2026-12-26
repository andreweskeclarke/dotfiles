# Make the PDF edition

Paper keeps the margin notes and the color. It loses interaction and scrolling, and it adds page breaks. The script hides web-only blocks, moves exercise answers to the end and numbers the pages.

## 1. Adapt the page

Interactive figures need panels, and words like "drag" need a print version. `workflows/kindle.md` step 2 says how. If the Kindle edition exists, this is probably done already.

## 2. Build

```bash
node "$SKILL/scripts/pdf.mjs" docs/<topic>/index.html
```

This writes `docs/<topic>/<topic>.pdf` and prints a list of preview sheets, two pages on each.

## 3. Look at every sheet

Page breaks are what goes wrong on paper. Look for:

- **A large blank space at the bottom of a page.** The next figure didn't fit. Move it a paragraph later, make it shorter, or put its parts in a `panels` block, which is allowed to break between panels.
- **A note far below its mark.** Too many notes are close together. Shorten one or move it into the text.
- **Every numbered mark has its note beside it.**
- **Text cut off at the right edge**, usually in code or a wide table.

Fix the page and rebuild. Recheck the web page after moving anything.

## 4. Hand it over

Send the user the file's web address, from the same server as the page (`workflows/web.md`, "Serving pages"). Pages are US Letter. For A4, change `size` under `@page` in `docs/assets/textbook.css`.
