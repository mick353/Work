import { chromium } from "playwright";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import AxeBuilder from "@axe-core/playwright";

const url = process.env.WORKSHOP_HELP_URL || pathToFileURL(resolve("Course-Authoring-Studio.html")).href;
const browser = await chromium.launch({ channel: process.env.WORKSHOP_BROWSER || undefined });
const ctx = await browser.newContext({ viewport: { width: 1366, height: 800 } });
ctx.setDefaultTimeout(9000);
const errors = [], network = [];
let total = 0;
const check = (ok, label) => { assert.ok(ok, label); total++; console.log("PASS", label); };
ctx.on("page", page => page.on("pageerror", err => errors.push(err.message)));
const p = await ctx.newPage();
const btn = (page, name) => page.getByRole("button", {name, exact:true});
const panel = p.getByRole("dialog", {name:"Help & guidance"});
const help = btn(p, "Help & guidance");
const find = panel.getByRole("searchbox");
const nav = i => p.locator(".desktop-step-nav button").nth(i).click();
async function scan(label) {
  const axe = await new AxeBuilder({page:p}).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  const violations = axe.violations.filter(v => ["critical", "serious"].includes(v.impact));
  if (violations.length) console.log(violations.map(v => [v.id,v.nodes[0].target,v.nodes[0].failureSummary]));
  check(!violations.length, label + " · no serious or critical axe findings");
}
const download = async (page, name) => {
  const [file] = await Promise.all([p.waitForEvent("download"), btn(page, name).click()]);
  return await readFile(await file.path(), "utf8");
};
try {
  await p.goto(url);
  await p.locator(".start-options").waitFor();
  await ctx.setOffline(true);
  ctx.on("request", r => { if (/^https?:/.test(r.url())) network.push(r.url()); });
  check((await p.locator("main").innerText()).split(/\s+/).length < 420, "Concise introduction");
  check(await p.locator(".workflow-list li").count() === 7, "All seven steps retained");
  await help.focus();
  await p.keyboard.press("Enter");
  await panel.waitFor();
  check(await panel.evaluate(d => d.contains(document.activeElement)), "Keyboard focus enters Help");
  await scan("Page help");
  await p.keyboard.press("Escape");
  await panel.waitFor({state:"hidden"});
  check(await help.evaluate(b => b === document.activeElement), "Escape returns focus to the opener");
  for (const [i, screen] of ["How it works","Course setup","Teach","Reinforce","Apply & reference","Media & source deck","Review & export"].entries()) {
    await nav(i);
    await help.click();
    const summary = panel.locator("summary").filter({ hasText:"Show me an example" });
    await summary.click();
    check((await summary.innerText()).includes(screen) &&
      (await summary.locator("..").innerText()).length > 105, screen + " offers its own example");
    await btn(panel,"Close help").click();
  }
  await btn(p, "Why can’t I export?").click();
  check((await panel.innerText()).includes("Preview blocked"), "Export help reads actual draft blockers");
  await btn(panel, "Add the course title").click();
  check(await p.locator("#manifest-title").evaluate(el => document.activeElement === el), "First blocker goes to the field");
  await p.locator("#manifest-title").fill("Keep this synthetic draft");
  await help.click();
  await find.fill("review cards");
  check((await panel.innerText()).includes("Reinforce"), "Cross-screen search");
  await find.fill("nonexistent-filter");
  check((await panel.innerText()).includes("No matching help"), "No-match explanation");
  await btn(panel,"Clear").click();
  check(await find.inputValue() === "" && await find.evaluate(el => document.activeElement === el), "Clear resets search and focus");
  await find.fill("checkpoint");
  check((await panel.innerText()).includes("My courses"), "Checkpoint search");
  await find.fill("Excel");
  await btn(panel,"Open spreadsheet import").click();
  check(await p.locator(".wt-import").isVisible(),"Search Help for Excel and jump to spreadsheet import");
  await btn(p.locator(".workshop-tools"), "Close").click();
  await help.click();
  await find.fill("course tools");
  const tools = panel.locator("summary").filter({hasText:/^Course tools$/});
  if (!(await tools.locator("..").evaluate(el => el.open))) await tools.click();
  check(await panel.locator("details").filter({has: p.locator("summary", {hasText:/^Course tools$/})}).locator(".help-link").count() === 11, "All course tools are linked");
  await btn(panel, "Compare versions").click();
  await p.locator(".workshop-tools h3").filter({ hasText:"Compare" }).waitFor();
  await p.locator(".wt-hint summary").click();
  check((await p.locator(".wt-hint").innerText()).includes("does not merge"), "Tool link and contextual tip");
  await btn(p.locator(".workshop-tools"), "Close").click();
  const directory=p.locator(".workshop-tools");
  const openTools=btn(p,"Course tools");
  await openTools.focus();
  await p.keyboard.press("Enter");
  await directory.waitFor();
  check(await directory.locator(".wt-choice").count()===11&&await directory.locator(".wt-directory h4").count()===5,"Every task is grouped in the directory");
  await p.keyboard.press("Tab");
  const search=directory.getByRole("searchbox");
  check(await search.evaluate(el=>el===document.activeElement),"Keyboard starts at the tool search");
  await scan("Course tools directory");
  for(const [query,name] of [["Excel","Spreadsheet import"],["backup","My courses"],["phone","Device preview"],["comments","Reviewer feedback"]]){
    await search.fill(query);
    check(await btn(directory,name).isVisible(),"Find "+name+" by "+query);
  }
  await search.fill("nothing-matches-xyz");
  check(await directory.getByText(/No matching tools/).isVisible(),"An empty search explains how to recover");
  await btn(directory,"Clear").click();
  check(await search.evaluate(el=>el===document.activeElement),"Clear returns to tool search");
  const names=await directory.locator(".wt-choice strong").allTextContents();
  for(const [width,height] of [[320,640],[740,360],[1366,800]]){
    await p.setViewportSize({width,height});
    const fits=()=>directory.evaluate(el=>el.scrollWidth<=el.clientWidth+1);
    check(await fits(),"Directory fits "+width);
    for(const name of names){
      const item=btn(directory,name);
      await item.click();
      check(await directory.locator(".wt-title").evaluate(el=>document.activeElement===el)&&
        (await directory.locator(".wt-title").innerText())===name&&
        !!(await directory.locator(".wt-purpose").innerText())&&await fits(),name+" opens, explains itself and fits "+width);
      await directory.locator(".wt-hint summary").click();
      check(await directory.locator(".wt-hint p").isVisible()&&await fits(),name+" has an example at "+width);
      if(width===320&&name==="Reviewer feedback")await scan("Review steps on mobile");
      await btn(directory,"All tools").click();
      check(await item.evaluate(el=>document.activeElement===el&&el.getBoundingClientRect().top>=el.closest("dialog").querySelector("header").getBoundingClientRect().bottom-1),name+" returns to visible trigger at "+width);
    }
  }
  await search.fill("phone");
  await btn(directory,"Device preview").click();
  await btn(directory,"All tools").click();
  check(await search.inputValue()==="phone","Coming back keeps the search");
  await p.keyboard.press("Escape");
  await directory.waitFor({state:"hidden"});
  check(await openTools.evaluate(el=>el===document.activeElement),"Tools return keyboard focus to the editor");
  await openTools.click();
  await btn(directory,"Device preview").click();
  await btn(directory,"Go to first issue").click();
  check(await p.evaluate(()=>!document.querySelector(".workshop-tools")&&document.activeElement.matches("input,select,textarea")), "Blocked preview goes to the required field");
  await nav(0);
  await btn(p, "Explore a worked mini-course").click();
  check((await panel.innerText()).includes("Harbour Desk"), "Mini-course walkthrough opens directly");
  for (const [width,height] of [[320,640],[390,844],[740,360],[768,1024],[1024,768],[1366,800]]) {
    await p.setViewportSize({width,height});
    await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    check(await p.evaluate(() => [document.documentElement,...document.querySelectorAll(".topbar,.trainer-help,.help-results")]
      .every(el => el.scrollWidth <= el.clientWidth+1)), "Header and help fit at " + width);
    if (width === 390) await scan("Mobile worked example");
  }
  const [sample] = await Promise.all([p.waitForEvent("popup"),btn(panel, "Preview mini-course").click()]);
  await sample.locator("h1").filter({hasText:"Hand over an unfinished request"}).waitFor();
  check((await sample.locator("#authored-package-data").getAttribute("data-preview"))?.startsWith("worked-"), "Real player in an isolated session");
  await sample.close();
  const json = await download(panel, "Download example draft");
  const draft = JSON.parse(json);
  check(draft.package.manifest.status === "draft" && !draft.package.manifest.reviewed &&
    !draft.release.releaseApproved && !draft.release.reviewerName, "Example has no approval or reviewer");
  await btn(panel,"Close help").click();
  await nav(1);
  check(await p.locator("#manifest-title").inputValue() === "Keep this synthetic draft", "Example preserves active work");
  p.once("dialog", d => d.accept());
  await p.locator('input[type="file"]').setInputFiles({
    name:"example.json", mimeType:"application/json", buffer:Buffer.from(json),
  });
  await p.locator(".topbar strong").filter({hasText:"Hand over an unfinished request"}).waitFor();
  await nav(6);
  if (await btn(p,"Preview course").isDisabled()) console.log((await p.locator("main").innerText()).slice(0,2000));
  check(await btn(p,"Preview course").isEnabled() && await btn(p,"Export training HTML").isDisabled(),
    "Example imports with no content blockers, release still locked");
  await help.click();
  check((await panel.innerText()).includes("Full preview is available") && (await panel.innerText()).includes("reviewer name"), "Release help distinguishes content and approval");
  await btn(panel,"Go to the release checklist").click();
  check(await p.locator("#release-progress").evaluate(el => el === document.activeElement), "Checklist shortcut moves focus");
  check(!await p.locator("#release-approved").isChecked() && await btn(p,"Export training HTML").isDisabled(), "Help cannot approve the example");
  await help.click();
  await btn(panel,"Check status in Course setup · not Available").click();
  await p.locator("#manifest-status").selectOption("available");
  await nav(6);
  await p.locator("#manifest-reviewed").fill("2026-01-01");
  for (const id of ["reviewer-name","reviewer-role","approver-name","approver-role","approval-scope","approval-reference"]) {
    await p.locator("#release-" + id).fill("Synthetic local test only");
  }
  await p.locator("#release-approval-date").fill("2026-01-01");
  for (const id of ["subject-matter","learning-flow","handling","approved"]) await p.locator("#release-" + id).check();
  await help.click();
  check((await panel.innerText()).includes("Final outputs unlocked"), "Release guidance updates after synthetic checks");
  await btn(panel,"Close help").click();
  const html = await download(p,"Export training HTML");
  check(html.includes("Hand over an unfinished request") && !html.includes("data-preview=\"worked-") &&
    !html.includes("Keep this synthetic draft"), "Isolated single-course HTML export");
  await nav(2);
  await p.locator('[id$="-assignment-answer"]').first().fill("Too short");
  await help.click();
  await find.fill("worked answer");
  const exportTopic = panel.locator("summary").filter({ hasText:/Why can’t I export/ });
  if (!await exportTopic.locator("..").evaluate(el => el.open)) await exportTopic.click();
  await btn(panel, "Section 1's worked answer is too thin").click();
  check(await p.evaluate(() => document.activeElement.id.endsWith("-assignment-answer")), "A new error redirects to its precise editor");
  await nav(6);
  check(!await p.locator("#release-approved").isChecked() && await btn(p,"Export training HTML").isDisabled(),
    "An incomplete edit retires confirmations and re-locks export");
  check(!network.length, "No help network requests while offline");
  check(!errors.length, "No browser exceptions: " + errors.join("; "));
  console.log("Trainer help: " + total + " checks passed.");
} finally {
  await browser.close();
}
