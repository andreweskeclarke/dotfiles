# Textbook chapter

The reader is technical but new to the topic. They want to understand it well enough to explain it and to make decisions about it. Think of a good colleague at a whiteboard, going one small step at a time.

`examples/textbook/index.html` does everything described here, and the examples below come from it.

## Voice

- **Open with why anyone cared.** Find out who first needed the idea and what they were stuck on. The sample page starts in 1944, with a theory that said every flame should turn ragged, and a gas burner with a flat one. By the time the equation arrives, the reader wants it.
- **Tell short stories that carry the idea.** Lorenz rounding a number and going for coffee explains chaos better than a definition does. Two or three sentences is enough, and one story per section is plenty. If a story is fun but beside the point, put it in a margin note or leave it out.
- **Only tell true stories.** Open a source, check the names, dates and numbers, and cite it in a margin note. The popular version is often wrong. If you can't confirm a detail, leave it out.
- **Name things for what they do.** Calling the three terms "feed", "drain" and "mix" lets the text, the equation and the figure all talk about the same thing.
- **Then be exact.** Follow the relaxed version with the full formula, its conditions and its units. The wording can stay informal while the claim is precise.

## Building up

Take small steps, with one new idea in each paragraph, and keep all of the maths.

1. **Show something.** A picture, a number or a behavior, before any definition.
2. **Say it in plain words.** "At the top of a bump the curve bends downward, and the minus sign turns that into a push up."
3. **Try a number or two.** "For \(k = 0.5\) the feed is \(0.25\) and the drain is \(0.06\). It grows."
4. **Now give the formula.** Use familiar notation, name every symbol, and label the parts.
5. **Say what it tells us that we didn't know,** and connect it to something the reader has already seen. "Now look back at Figure 1."
6. **Work one small case in full,** showing the arithmetic.
7. **Show where it lives in the code.** Give the file and line, and the ten or so lines that matter.
8. **Say where it breaks,** and what that looks like.

A page can skip steps, but it should rarely reorder them. Starting with definitions or the general formula is the most common way to lose a reader. If a paragraph needs a second reading, it's missing a step.

Write headings as the reader's question, asked in the positive, such as "Which waves grow?". The headings alone should read like a sensible conversation.

## Getting the reader to think

- Before a surprising result, ask for a guess. One sentence is enough: "Before you scroll, how much longer do you think the forecast lasts?"
- Give one to three exercises per page, each right after the section it tests. Ask what happens when something changes ("What if the ring is twice as long?"). Questions that only ask for recall can be answered without understanding.
- Show the working in the answer as well as the result.
- Put a slider where the reader should build a feel for one parameter. Leave it out where a static picture makes the same point.

## Length

One question per page, in 1,000 to 2,000 words and up to six figures. Split a bigger topic into chapters, and show the user the list before you write them all.

## Done when

Someone new to the topic can read from top to bottom without going back, do every exercise from the page alone, and explain the idea to someone else afterwards.

## What research supports

| Do this | Because |
|---|---|
| Put words beside the part of the picture they describe | Median effect 1.10 over 22 tests (Mayer and Fiorella, 2014). A separate review of 37 studies found 0.72 (Ginns, 2006). |
| Keep only the stories and pictures that carry the idea | Cutting material that was interesting but beside the point helped learning in 18 of 19 tests, with an effect size of 0.86 (Mayer). |
| Work examples in full before asking questions | Average effect 0.48 in mathematics (Barbieri and others, 2023). |
| Ask questions the reader has to answer | Testing improves later recall more than rereading does (Roediger and Karpicke, 2006). |
| Ask for a guess before showing data | Improves recall and comprehension of the data (Kim, Reinecke and Hullman, 2017). |
| Be choosy about interaction | It can distract or go unused, and evidence on when it pays off is limited (Hohman and others, *Distill*, 2020). |
