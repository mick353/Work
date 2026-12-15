import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

export async function exerciseIntegrity({ browser, studioFile, check, validPackage, richPackage, currentDraft, confirmChecks, tinyPng }) {
  const context = await browser.newContext({viewport: {width: 1440, height: 900}});
  context.setDefaultTimeout(7000);
  const errors = [];
  const saved = p => p.locator(".sidebar-status small").filter({hasText:/Saved in this browser/}).first().waitFor({state:"attached"});
  async function open() {
    const p = await context.newPage();
    p.on("dialog", d => d.accept());
    p.on("pageerror", e => errors.push(e.message));
    await p.goto(pathToFileURL(studioFile).href);
    await saved(p);
    return p;
  }
  const p = await open();
  const nav = i => p.locator(".desktop-step-nav button").nth(i).click();
  const button = name => p.getByRole("button", {name, exact:true});
  const load = async (draft, name, expected = "Loaded " + name) => {
    await p.locator(".sidebar-actions input[type=file]").setInputFiles({
      name, mimeType:"application/json", buffer:Buffer.from(JSON.stringify(draft)),
    });
    await p.locator(".notice").filter({hasText:expected}).first().waitFor();
  };
  const save = async () => {
    const [download] = await Promise.all([p.waitForEvent("download"),button("Save/share draft").click()]);
    return JSON.parse(await readFile(await download.path(), "utf8"));
  };
  await nav(1);
  await p.locator("#manifest-title").pressSequentially("Ways of Working");
  check("Suggested identity follows the entire title and has a unique suffix", /^ways-of-working-[a-z0-9]{8}$/.test(await p.locator("#manifest-id").inputValue()));
  await p.locator("#manifest-id").fill("");
  await p.locator("#manifest-id").pressSequentially("ways-of-working");
  await p.locator("#manifest-id").blur();
  check("Typing a custom course id keeps its hyphens", (await save()).package.manifest.id === "ways-of-working");

  const duplicate = validPackage();
  duplicate.content.modules.push(structuredClone(duplicate.content.modules[0]));
  await load(currentDraft(duplicate), "duplicate.json", /Sections 1 and 2 share/);
  const incomplete = validPackage();
  delete incomplete.content.modules[0].assignment;
  await load(currentDraft(incomplete), "broken.json", /assignment/i);
  check("Ambiguous sections and missing assignments never replace the open draft", (await save()).package.manifest.id === "ways-of-working");

  await load(currentDraft(validPackage()), "legacy-checks.json");
  await nav(6);
  const approved = p.locator("#release-approved");
  check("Unbound historical checks are retained as history only", !await approved.isChecked() && await p.locator(".prior-review").count() === 1);
  await confirmChecks(p);
  await p.locator(".readiness.ready").waitFor();
  const signed = await save();
  await load(signed, "signed.json");
  await nav(6);
  check("Unchanged downloaded draft retains its exact review", !!signed.reviewDigest && await approved.isChecked() && await p.locator(".readiness.ready").count() === 1);
  await p.locator("#release-approval-reference").fill("Different approval");
  check("Changing the approval reference requires fresh confirmation", !await approved.isChecked());
  const changed = structuredClone(signed);
  changed.package.content.modules[0].questions[0].options[0] += " (edited)";
  await load(changed, "changed-answer.json");
  await nav(6);
  check("A changed answer invalidates approval on import", !await approved.isChecked() && !await button("Preview course").isDisabled());
  await confirmChecks(p);
  await nav(1);
  await p.locator("#manifest-version").fill("2.0.0");
  await nav(6);
  const outputs = ["Export training HTML", "Export hosted-course ZIP", "Export repository ZIP"];
  check("Version change locks all final formats, not preview", (await Promise.all(outputs.map(n=>button(n).isDisabled()))).every(Boolean) && !await button("Preview course").isDisabled());
  await p.locator("#manifest-reviewed").fill("2026-02-30");
  check("An impossible calendar date blocks release", await p.locator(".readiness.blocked").count() === 1);

  await load(signed, "for-preview.json");
  const launch = async name => {
    const [tab] = await Promise.all([context.waitForEvent("page"), button(name).click()]);
    await tab.locator(".app-shell").waitFor();
    const key = await tab.locator("#authored-package-data").getAttribute("data-preview");
    const title = await tab.locator(".hero").innerText();
    await tab.locator(".hero .primary").first().click();
    const lesson = tab.locator(".completion-check input");
    const read = await lesson.isChecked();
    if (!read) {
      await lesson.check();
      await tab.waitForFunction(() => Object.keys(localStorage).some(k =>
        k.startsWith("workshop-preview:" + document.querySelector("#authored-package-data").dataset.preview + ":") &&
        k.endsWith(":progress") && localStorage.getItem(k).includes('"lessonRead":true')));
    }
    await tab.close();
    return {key, title, read};
  };
  await nav(6);
  const first = await launch("Preview course");
  const resumed = await launch("Preview course");
  const fresh = await launch("Start a fresh test");
  check("Fresh and resumed tests use separate storage from learner records", !first.read && resumed.read && !fresh.read && first.key && first.key === resumed.key && fresh.key !== first.key &&
    await p.evaluate(() => !Object.keys(localStorage).some(k => k.startsWith("product-practice-v2:"))));
  await nav(2);
  await button("Add course section").click();
  const select = p.getByLabel("Choose course section");
  await select.selectOption({index:0});
  const partial = await launch("Try this section");
  check("One completed section can be tested without exporting unfinished material", partial.key !== fresh.key && /1 course section/i.test(partial.title));
  await nav(6);
  await p.locator(".coverage-table tbody button").nth(1).click();
  await p.waitForFunction(() => /^stage-.*-title$/.test(document.activeElement.id));
  check("Coverage opens the intended section and focuses its title", await select.evaluate(s=>s.selectedIndex) === 1);

  await load(currentDraft(richPackage()), "rich.json");
  await nav(4);
  await p.locator("details.advanced-editor").evaluateAll(ds=>ds.forEach(d=>d.open=true));
  const checks = p.getByLabel(/Completion checks/).first();
  await checks.fill("");
  await checks.pressSequentially("First item");
  await checks.press("Enter");
  await checks.pressSequentially("Second item");
  await checks.blur();
  await p.locator("#advanced-exemplars").getByLabel("Label 1", {exact:true}).first().fill("Contact person");
  await p.locator("#advanced-exemplars").getByRole("textbox", {name:"Value 1", exact:true}).first().fill("First name | Last name");
  const typed = await save();
  const meta = typed.package.content.exemplars[0].meta[0];
  check("Working document fields preserve pasted values including vertical bars", meta.label === "Contact person" && meta.value === "First name | Last name");
  check("Ordinary typing retains spaces and newlines in capstone checks", typed.package.content.capstoneSteps[0].checks.join("/") === "First item/Second item");
  await nav(5);
  // Pause image decoding so this tests an in-flight import, even on a fast runner.
  await p.evaluate(() => {
    const original = window.createImageBitmap;
    window.createImageBitmap = (...args) => new Promise(resolve => {
      window.resumeTestImage = () => {
        window.createImageBitmap = original;
        resolve(original(...args));
      };
    });
  });
  const images = p.getByLabel("Import source deck slide images");
  await images.setInputFiles({name:"cancelled.png",mimeType:"image/png",buffer:tinyPng});
  await button("Cancel import").click();
  await p.evaluate(() => window.resumeTestImage());
  await button("Remove complete deck").click();
  await p.getByLabel("Import source deck slide images").setInputFiles({name:"replacement.png",mimeType:"image/png",buffer:tinyPng});
  await p.locator(".slide-editor").first().waitFor();
  const c = (await save()).package.content;
  check("A cancelled media import cannot append to the replacement deck", c.slides.length === 1 && !c.assets.some(a=>a.fileName==="cancelled.png"));
  check("A new slide 1 does not silently inherit citations", c.slides[0].n === 1 &&
    [c.modules[0].sections[0],c.fieldGuide[0]].every(item=>item.sourceReferences[0].removedSlides?.includes(1) && !item.sourceReferences[0].slideNumbers?.length) && c.divergences[0].pendingSlides === "1");
  await nav(6);
  check("Replaced slide references block publication until confirmed", await p.locator(".issue.error strong").filter({hasText:/citation|reference/i}).count() >= 2);

  await saved(p);
  const stale = await open();
  await stale.locator(".desktop-step-nav button").nth(1).click();
  await nav(1);
  await p.locator("#manifest-title").fill("Newest saved draft");
  await saved(p);
  await stale.locator("#manifest-subtitle").fill("Second tab work");
  await stale.locator(".recovery-banner").waitFor();
  const restored = await open();
  check("A stale tab cannot overwrite the latest saved course", /Newest saved draft/.test(await restored.locator(".topbar").innerText()) && await stale.getByText("Download this copy").isVisible());
  check("Draft integrity tests produced no authoring exceptions", !errors.length, errors[0] ?? "");
  await context.close();
}
