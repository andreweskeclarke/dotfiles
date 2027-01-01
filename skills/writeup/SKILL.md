---
name: writeup
description: Write up research, results or a topic as a well-made web page that can also go to Kindle or PDF. It covers four kinds of page, a textbook chapter that teaches how something works, a paper that makes a claim and defends it, a report that answers a question so someone can decide, and an update on what changed. Use whenever the user asks to explain, teach, document or write up something, or asks for a paper, report, chapter, explainer, tutorial, literature review, research update or diagram to keep and learn from, even if they don't name a kind. Also use to put an existing page on a Kindle or e-reader, print it, or turn it into a PDF. Not for quick status answers in chat, READMEs, API reference, code comments, dashboards, slides, or LaTeX source for submitting to a journal or conference.
argument-hint: "[textbook | paper | report | update] [topic], or [kindle | pdf] [page]"
---

# Writeup

Every write-up is one hand-written web page in the style of Edward Tufte's books: one column of text, a wide margin for notes and captions, and figures right beside the words that explain them.

## Pick the kind

| Kind | The reader wants to | Guide |
|---|---|---|
| Textbook chapter | understand how something works | `kinds/textbook.md` |
| Paper | judge whether a finding holds up | `kinds/paper.md` |
| Report | decide what to do | `kinds/report.md` |
| Update | catch up on what changed | `kinds/update.md` |

If the user didn't name one, go by what the reader will do with the page, and say in your reply which you picked. Read that guide before you outline. It sets the order, the length and the tone, and ends with a test the page has to pass. Don't carry advice over from the other guides. Stories help a chapter and get in the way of a report.

## Voice

Write the way a good colleague talks: relaxed, concrete and exact. Use short sentences, "we" and "you", and contractions. Give the real formula, its conditions and its source on every kind of page, papers included.

**Always write in the positive.** Each sentence says what something is, does or needs, and the next one builds on it. Setting up an idea to knock it down, or stacking up things that are absent, reads as AI filler. Go straight to the true statement:

| Draft | Write |
|---|---|
| The state isn't a number. It's the whole strip of tape. | The state is the last 17 days of the count. |
| Nobody is stirring. Nothing random is added. It still never settles. | One fixed rule makes all of it, and it stays this busy for as long as you run it. |
| How far back you look matters more than how many counts you keep. | Six counts spread over the month do as well as all 31. |
| Why isn't today's count enough? | What do you need to know to forecast it? |

Do the same with "not just X but Y", "X, not Y", "no X, no Y", "it's tempting to think X, but Y" and "Does it X? No, Y", and with a clever last line that only repeats the point. The rule covers titles, headings, captions, labels and margin notes too. The checker points out the common forms.

When the fact itself is negative, such as a test that failed or a case you left out, say it once and plainly, with what would settle it: "We tried one ring length. A run at 60 would show whether this holds there."

## Rules for every page

What you claim:

- **Use real numbers.** Every number, curve and claim comes from running the project's code or from a source you opened. Keep the script that makes the figures beside the page. If something is only illustrative, its caption says so.
- **Say how sure you are.** Give the spread of every measured result and what it covers, such as "± is the standard deviation over 5 seeds". Say "we found" for what you measured and "we think" for what you suspect.
- **Cite only what you've opened**, and check the number in the source itself. Sources go in numbered margin notes, with a link.
- **Sign the page.** The last line says who wrote it and when: "Written by Claude Opus 5.6 on December 26, 2026." Fill in the model you're running as and today's date.

How you say it:

- **Define what you measure before you use it.** Everyday words can hide a calculation, such as "gap", "error" or "score". Show it on a picture, say in words how it's worked out, and give the formula.
- **Use one name for each thing.** Where the code has a name for it, use that or say how the two connect.
- **Give numbers a comparison:** "The cells are about nine units wide, and the ring is 60 around."
- **Keep side facts in margin notes.** The main text has to make sense to someone who skips every note.
- **Cut** "simply" and "obviously", summaries of what was just said, and introductions to what is about to be said.
- **Punctuate properly:** curly quotes, a real minus sign (−), and an en dash in ranges (5–10).

How it's built:

- **Write every formula in LaTeX**, down to a single \(k\), in text, captions, tables and drawings alike. The checker reports formulas faked with italics, `<sub>` or Unicode symbols.
- **Make figures work without color, hover or motion.** The same drawing ends up on gray e-ink and on paper. Tell things apart by label, shape, dash or fill, with color as an extra.
- **Draw 400 units wide, with text at 13.** That is full size on a phone, on paper and on a Kindle, so one drawing serves all of them.
- **Type the numbers** in "Figure 3" and "(2)". Kindle drops numbers generated by CSS. The checker makes sure they count correctly.
- **Mark what belongs to some editions only** with `data-only`, for example `data-only="web"` on a slider and `data-only="print kindle"` on the panels that replace it.

## One page, three editions

The Kindle and PDF editions are built from the web page, so fix problems in the page and rebuild. An edit to an exported file is lost at the next build.

| Edition | Follow | When |
|---|---|---|
| Web | `workflows/web.md` | Writing or changing a page. Also the default if no edition is named. |
| Kindle | `workflows/kindle.md` | Kindle, EPUB, e-reader |
| PDF | `workflows/pdf.md` | PDF, print, paper copy |

Every workflow ends the same way: run its script, look at every image it saves, fix the page, run it again. The scripts catch what can be measured, such as overlapping labels or a missing file. Whether a diagram is clear and sits near its text is yours to judge, and that looking is what makes the page good.

## Files

This skill's folder is `${CLAUDE_SKILL_DIR}`. Its other files call it `$SKILL`.

- `kinds/`: one guide for each kind of page. Read only the one you need.
- `references/diagrams.md`: choosing and drawing figures. Read it before drawing.
- `references/components.md`: the markup for everything on a page. Read it before writing HTML.
- `references/sources.md`: the best examples and advice online. Open one when a page needs something these files don't cover.
- `examples/`: a finished page of each kind, all about the same equation. They set the standard to match.
- `assets/`: the styles, fonts and LaTeX library that pages load.
- `scripts/`: the checker, the Kindle and PDF builds, and the server whose home page lists every write-up on the machine.

The scripts need Chrome, Node, Python, `zip` and `pdftoppm`.
