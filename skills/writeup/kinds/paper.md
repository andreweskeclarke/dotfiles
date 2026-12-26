# Paper

A paper makes one claim and defends it. The reader knows the field and doubts you. When they finish, they should know what you found, how sure you are, how to repeat it, and where it might break.

These papers are for reading, not submitting, so there's no page limit, no template and no formal tone. If the user wants to submit one somewhere, tell them this skill doesn't make the LaTeX source a venue would ask for.

`examples/paper/index.html` does everything described here.

## Before you write

Write the claim as one sentence that could turn out to be wrong, with its main number: "A run of 2,000 time units is too short to tell 0.043 from 0.048." If you can't, the work isn't ready to be a paper. A report or an update may suit it better.

Then ask what a doubter would ask:

- Is the difference bigger than the noise?
- Did the baseline get the same tuning effort as our method?
- Did we use the test set to choose anything?
- Which of the changes made the difference?
- Would it still hold with another dataset, size or setting?

Run what's missing before you write. What you can't run goes under limits.

## Order

1. **Title.** The finding, not the topic: "Two published growth rates agree after all", not "A study of growth rates".
2. **In short.** A box of four to six sentences: the problem, what we did, what we found with its number, what it means, and the main limit. Someone who stops here has the whole story.
3. **Why it matters.** Who needs the answer, what goes wrong without it, and what was known before. End with your claims as a short list. Make each one specific enough to be wrong, and point to the figure or table that backs it.
4. **How we measured it.** Enough to repeat it: the data and how it was split, the equations, how settings were chosen, the formula for the score, and the number of runs.
5. **What we found.** One finding per section, with the finding as its heading, and the strongest first. Give the question, then the evidence, then what it does and doesn't show.
6. **Does it hold up?** Change one thing at a time and show what happens. Include what didn't work.
7. **How it compares.** The closest work, how yours differs, and whether the numbers can be compared at all. Papers often work out the same score in different ways. Fold this into section 3 if it's short.
8. **What we haven't shown.** What you didn't test, the strongest objection, and the experiment that would settle it.
9. **Repeat it.** The command, the commit, the settings, where the data is, and how long it takes.

Write it in the order of the argument, not the order you did the work in.

## Numbers

- Say what each ± is: a standard deviation, a standard error or a 95% interval. Say what varied (seeds, test cases, starting points), how many there were, and how you worked it out.
- If two results are closer than their spread, say you can't tell them apart.
- Put the baseline in the same table as your result.
- Give only the digits you can defend: \(0.0485 \pm 0.0001\).
- Repeat the main result with fresh random seeds before you publish it. A lucky draw looks just like a finding.
- Name a cause only if you changed that one thing and saw the effect. Otherwise it's a guess, so write "we think".

## Tone

Motivate the question in a few sentences, then get to work. No detours, exercises or guessing games. Every figure answers a question the claim depends on, and its caption opens with the answer. Use an equation where it says something words can't. Don't write "significant" unless you ran a test, and leave out "novel" and "state of the art".

## Length

800 to 2,500 words and two to six figures or tables. Details that only matter for repeating the work go in margin notes.

## Done when

Read it as a reviewer who wants to say no, and write down your three strongest objections. The page should answer each one or admit it under limits.
