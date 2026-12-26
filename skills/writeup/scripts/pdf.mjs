// Usage: node pdf.mjs <page.html> [out.pdf]
// Prints a page to PDF and saves sheets of its pages to look over.
import { join } from "node:path";
import { contactSheets, previewDir, printPdf, reportName, withChrome } from "./chrome.mjs";

/** Paper can't unfold or follow anything: answers move to the end, other folded text opens in
 * place, and links to other pages of the site become plain text. */
function unfold() {
  const answers = document.createElement("section");
  answers.innerHTML = "<h2>Answers</h2>";
  document.querySelectorAll("details.answer").forEach((details, i) => {
    const answer = document.createElement("div");
    answer.id = `answer-${i + 1}`;
    answer.className = "box";
    details.querySelector("summary").remove();
    answer.append(...details.childNodes);
    answer.querySelector("p").insertAdjacentHTML("afterbegin", `<b>Answer ${i + 1}.</b> `);
    answers.append(answer);
    details.outerHTML = `<p><a href="#${answer.id}">Answer ${i + 1}</a> is at the end.</p>`;
  });
  const article = document.querySelector("article");
  if (answers.children.length > 1) article.insertBefore(answers, article.querySelector(":scope > footer"));
  for (const details of document.querySelectorAll("details")) details.open = true;
  for (const link of document.querySelectorAll("a[href]")) {
    if (!/^(#|https?:|mailto:)/.test(link.getAttribute("href"))) link.replaceWith(...link.childNodes);
  }
}

const [file, out = file && join(file, "..", `${reportName(file)}.pdf`)] = process.argv.slice(2);
if (!file) throw new Error("Usage: node pdf.mjs <page.html> [out.pdf]");

await withChrome(async (open) => {
  const page = await open(file, { width: 816, height: 1056 });
  await page.run(unfold);
  await printPdf(page, out);
  const { pageCount, sheets } = await contactSheets(open, out, previewDir(file, "pdf"), {
    columns: 2,
    rows: 1,
    pageWidth: 900,
  });
  for (const error of page.errors) console.log(`- ${error}`);
  console.log(`${out}: ${pageCount} pages`);
  console.log(`Look at every sheet:\n${sheets.join("\n")}`);
});
