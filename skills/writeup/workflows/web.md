# Write or change a page

## 1. See what exists

Look at the project's `docs/` folder and match the pages already there. If `docs/assets` is missing, copy it in. If it's older than the skill's, copy it again to pick up fixes, but keep any changes the project made to it:

```bash
mkdir -p docs && cp -r "$SKILL/assets" docs/
```

A page lives at `docs/<topic>/index.html`, next to its images and the script that makes them.

## 2. Learn the subject

Read the code the page is about and run it. Write down the numbers you'll quote as you get them. For anything that comes from a paper, open the paper. If the code and the paper disagree, tell the user, because that is worth more to them than the page.

## 3. Outline

Follow the guide for the kind of page you're writing. Write the headings first, in its order, and note under each what the reader will take from it. If the user asked for something broad, show them a list of pages before you write them all.

## 4. Make the figures

Read `references/diagrams.md`. Compute data figures with a script such as `docs/<topic>/figures.py` that uses the project's own code, so that rerunning it updates the page.

## 5. Write

Use the markup in `references/components.md`, and the page of the same kind in `examples/` for how the pieces fit together. Sign it at the bottom with your model's name and the date.

## 6. Check, then look

```bash
node "$SKILL/scripts/check.mjs" docs/<topic>/index.html
```

It prints problems, the length of the page, and the folder of screenshots it took. Fix every problem, then open every desktop and phone screenshot, and at least one dark one. Look for:

- a label sitting on a line, or an arrow that doesn't quite reach
- a note or caption far below the thing it describes
- a figure whose point you can't get without reading the text
- two figures that say the same thing

For an interactive figure, also try the ends of its range. Nothing should overflow, and the readout should still make sense.

## 7. Read it as the reader

Go through the page from the top as the person it's for. Every symbol and term should be explained where it first appears. Where you have to read something twice, add a step. Cut whatever you skim. Stop at every "not", "n't", "no", "never" and "but", and try the sentence in the positive. Then try the test at the end of the kind's guide.

## 8. Publish

- List the page in `docs/index.html` under its kind, with one sentence on what it answers. If that page is missing, `references/components.md` has the markup.
- EPUBs and PDFs are build output, so keep them out of git.
- Send the user the page's web address, as described below. Don't link the HTML file, because the file viewers built into chat apps show these pages badly.
- Tell the user which claims you couldn't check.

### Serving pages

One server shows the write-ups of every project on the machine, and its home page lists them all. See if it's running:

```bash
systemctl --user is-active writeups
```

If it is, there's nothing to start. The page in `~/src/<project>/docs/<topic>/` is already at `http://<machine>:8001/<project>/<topic>/`, with its PDF and EPUB beside it. `<machine>` is the computer's name on Tailscale (`Self.DNSName` in `tailscale status --json`), so the address works on the user's phone too. Open it yourself before you send it, check that the styles and figures load, and check that the page is listed at `http://<machine>:8001/`.

If it isn't, turn it on:

```bash
systemctl --user enable --now "$SKILL/scripts/writeups.service"
```

It comes back by itself after a reboot, as long as `loginctl show-user "$USER" -p Linger` says yes. Tell the user it's there, that only their Tailscale network can reach it, and that `systemctl --user disable --now writeups` removes it.

Two cases need something else:

- **The project isn't in `~/src`**, or you're in a git worktree. Serve its pages on another port for now, and stop that server once they're merged: `systemd-run --user --unit=<branch>-docs python3 -m http.server 8010 --bind "$(tailscale ip -4)" --directory "$PWD/docs"`.
- **The machine has no systemd or no Tailscale.** Run `python3 "$SKILL/scripts/serve.py" ~/src --bind 127.0.0.1`, and tell the user that it only works on that machine and only until it's stopped.
