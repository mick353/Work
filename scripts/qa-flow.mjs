import {chromium} from "playwright";
import {readFile} from "node:fs/promises";
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
import assert from "node:assert/strict";
import AxeBuilder from "@axe-core/playwright";

const base=process.env.WORKSHOP_CHECK_URL;
const url=base?new URL("course-workshop/",base).href:pathToFileURL(resolve("Course-Authoring-Studio.html")).href;
const learner=base||pathToFileURL(resolve("Product-Management-Learning-System.html")).href;
const b=await chromium.launch({headless:true,channel:process.env.WORKSHOP_BROWSER||undefined});
let total=0;
function test(ok,label){assert.ok(ok,label);total++;console.log("PASS "+label);}
const errors=[];
const ctx=await b.newContext({viewport:{width:1366,height:900}});
ctx.setDefaultTimeout(9500);
ctx.on("page",p=>{p.on("pageerror",e=>errors.push(e.message));p.on("dialog",d=>d.accept());});
const p=await ctx.newPage();
const click=(page,name)=>page.getByRole("button",{name,exact:true}).first().click();
const download=async(page,name)=>{
  const [d]=await Promise.all([page.waitForEvent("download"),click(page,name)]);
  return await d.path();
};
const draft=async()=>JSON.parse(await readFile(await download(p,"Save/share draft"),"utf8"));
const saved=async()=>p.locator(".sidebar-status small").filter({hasText:/Saved in this browser/}).waitFor({state:"attached"});
const tools=async()=>{await saved();await click(p,"Course tools");await p.locator(".workshop-tools").waitFor();};
const tab=async name=>click(p.locator("dialog"),name);
const close=()=>tab("Close");
const nav=i=>p.locator(".desktop-step-nav button").nth(i).click();
const fit=async (page,w,label)=>{
  await page.setViewportSize({width:w,height:860});
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  test(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll("dialog[open]")].every(el=>el.scrollWidth<=el.clientWidth+1)),label+" fits at "+w);
};
const axe=async (page,label)=>{
  const result=await new AxeBuilder({page}).withTags(["wcag2a","wcag2aa","wcag21aa","wcag22aa"]).analyze();
  const serious=result.violations.filter(v=>v.impact==="serious"||v.impact==="critical");
  if(serious.length)console.log(JSON.stringify(serious.map(r=>[r.id,r.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])])).slice(0,1300));
  test(!serious.length,label+" automated serious/critical checks");
};
try{
  await p.goto(url);
  await p.locator(".template-grid article").filter({hasText:"Product Management Fundamentals"}).getByRole("button",{name:"Clone as new course"}).click();
  await p.locator(".operation-overlay").waitFor({state:"hidden"});
  await p.locator("#manifest-title").waitFor();
  await tools();
  await tab("Review copy");
  const sheet=await download(p,"Download review worksheet");
  const reviewer=await ctx.newPage();
  await reviewer.setContent(await readFile(sheet,"utf8"));
  await reviewer.locator("#who").fill("Example reviewer");
  await reviewer.locator("textarea").nth(1).fill("Check this outcome.");
  const notes=await download(reviewer,"Download comments");
  await p.locator("dialog input[type=file]").setInputFiles({name:"notes.json",mimeType:"application/json",buffer:await readFile(notes)});
  await p.getByText("Check this outcome.").waitFor();
  test(await reviewer.locator("textarea").count()===9,"read-only review comment round trip");
  await tab("Save to review list");
  const thread=p.locator("dialog details").filter({hasText:"Example reviewer"});
  await thread.locator("summary").click();
  await thread.getByLabel("Response").fill("Checked with owner");
  await thread.getByLabel("Resolved").check();
  await tab("Save responses");
  await thread.getByText("Responses up to date.").waitFor();
  await close();
  const start=await draft();
  test(!JSON.stringify(start).includes("Checked with owner"),"Reviewer responses never enter portable course files");
  await nav(2);
  await click(p,"Preview lesson part 2");
  const frame=p.frameLocator("dialog iframe");
  await frame.locator("#s-thinking-2").waitFor();
  await p.waitForFunction(()=>{
    const doc=document.querySelector("dialog iframe").contentDocument;
    const box=doc.getElementById("s-thinking-2").getBoundingClientRect();
    return box.top>=0&&box.top<250;
  });
  test((await frame.locator(".method-note").first().innerText()).includes("One section only"),"In-place preview correctly identifies its scope");
  await tab("Back to editing");
  await p.waitForFunction(()=>!Object.keys(localStorage).some(k=>k.startsWith("workshop-preview:spot-")));
  test((await p.locator(":focus").innerText()).includes("Preview lesson part 2"),"Preview targets the selected lesson and returns focus");
  const title=p.locator("#stage-thinking-section-1-heading");
  const original=await title.inputValue();
  await title.fill("Changed heading for QA");
  await saved();await p.reload();await click(p,"Resume editing");
  await p.waitForFunction(()=>document.activeElement?.id==="stage-thinking-section-1-heading");
  test(await title.inputValue()==="Changed heading for QA","Resume exact field after refresh");
  await title.fill(original);
  await click(p,"Undo");
  test(await title.inputValue()==="Changed heading for QA","Undo field edit");
  await click(p,"Redo");
  test(await title.inputValue()===original,"Redo field edit");
  await click(p,"Outline");
  await p.getByLabel("Move section 1 to",{exact:false}).first().selectOption("1");
  await tab("Apply new order");
  const moved=await draft();
  test(moved.package.content.modules[1].id==="thinking"&&moved.package.content.modules[1].number===2,"Reorder keeps identity and correct numbering");
  await tools();await tab("Review copy");
  await thread.locator("summary").click();
  test(await thread.getByLabel("Resolved").isChecked()&&(await thread.getByLabel("Response").inputValue())==="Checked with owner"&&(await thread.innerText()).includes("Other revision"),"Notes track the reviewed checkpoint through reordering and reload");
  await tab("My courses");
  await p.locator("dialog article").filter({hasText:"Review · Example reviewer"}).getByRole("button",{name:"Compare"}).click();
  await p.locator("dialog summary").filter({hasText:"Change summary"}).click();
  test((await readFile(await download(p,"Download change summary"),"utf8")).includes("Moved: Product thinking"),"Downloadable changes distinguish a move");
  await close();await click(p,"Undo");
  await tools();await tab("Find and replace");
  await p.getByLabel("Find text").fill("Product thinking and strategy");
  await p.getByLabel("Replace with").fill("A clear title");
  await p.locator("dialog article input").first().check();
  await tab("Replace selected");
  const replaced=await draft();
  test(replaced.package.content.modules[0].title==="A clear title"&&JSON.stringify(start.package.content.slides)===JSON.stringify(replaced.package.content.slides),"Scoped replacement does not alter slides");
  await click(p,"Undo");
  for(const [kind,row,collection] of [
    ["Glossary",'"Trial, term","A definition on\ntwo lines",Testing',"glossary"],
    ["Questions","Which example?,First,Second,Third,Fourth,B,The second option explains the result.,Review first,,Review third,Review fourth","questions"],
    ["Cards","definition,What is a trial?,A controlled test.","flashcards"]
  ]){
    await tools();await tab("Spreadsheet import");
    await p.getByLabel("Spreadsheet content").selectOption(kind);
    const headings=await readFile(await download(p,"Download CSV template"),"utf8");
    const input=p.getByLabel("Paste spreadsheet rows");
    if(kind==="Questions"){
      await input.fill(headings+row.replace("first,,","first,Not blank,"));
      test(await p.locator("dialog [role=alert]").filter({hasText:"feedback blank"}).isVisible(),"Reject feedback that reveals the correct option");
    }
    await input.fill(headings+row+"\n"+row);
    test(await p.locator("dialog [role=alert]").filter({hasText:"duplicate"}).isVisible()&&!(await p.getByText("Import checked rows").count()),"Reject duplicate "+kind+" before editing");
    await input.fill(headings+row);
    if(kind==="Questions"){await fit(p,360,"Import");await axe(p,"Bulk import");await fit(p,1366,"Import");}
    await tab("Import checked rows");
    const next=(await draft()).package.content;
    const length=c=>collection==="questions"?c.modules[0].questions.length:c[collection].length;
    test(length(next)===length(start.package.content)+1,"Import "+kind+" once");
    await click(p,"Undo");test(length((await draft()).package.content)===length(start.package.content),"Undo "+kind+" batch");
  }
  await nav(5);
  await p.locator(".slide-browser summary").click();
  await p.getByLabel("Find a slide by number or text").fill("98");
  await p.locator(".slide-thumbs input").first().check();
  await p.getByLabel("Assign slides to").selectOption("thinking");
  await click(p,"Assign 1 selected");
  const deck=(await draft()).package.content;
  test(deck.slides.find(s=>s.n===98).stage==="thinking"&&JSON.stringify(deck.modules[0].sections)===JSON.stringify(start.package.content.modules[0].sections),"Slide reassignment preserves lesson citations");
  await click(p,"Edit slide 98");
  const opened=p.locator("#slide-editor-97[open] > summary:focus");
  await opened.waitFor({state:"visible"});
  test((await opened.locator("span").textContent())==="Slide 98","Jump beyond first 20 slides and focus the requested heading");
  await click(p,"Undo");
  const l=await ctx.newPage();
  await l.goto(learner+"#settings");
  await l.getByLabel("Text size").selectOption("extra");
  await l.getByLabel("Line length").selectOption("narrow");
  await l.getByLabel("Extra line spacing").check();
  await fit(l,360,"Reading settings");
  await l.goto(learner+"#module/thinking");
  await l.reload();
  const para=l.locator(".lesson-section p").first();
  const size=await para.evaluate(el=>{const s=getComputedStyle(el);return [parseFloat(s.fontSize),parseFloat(s.lineHeight),s.maxWidth];});
  test(size[0]>20&&size[1]>=size[0]*1.95&&size[2]!=="none","Reading preferences survive reload");
  const localNotes=l.locator(".lesson-tools").first();
  await localNotes.locator("summary").first().click();
  await localNotes.locator("textarea").fill("Private QA note");
  await l.evaluate(()=>location.hash="diagnostic");
  await l.getByLabel("One question at a time").check();
  const slots=l.locator(".diagnostic-slot:visible");
  test(await slots.count()===1,"Single visible diagnostic question");
  await click(l,"Next question");await click(l,"Show recommendation");
  await l.waitForFunction(()=>document.activeElement?.closest("#diagnostic-q1"));
  test(true,"First skipped question receives focus");
  const questions=start.package.content.diagnosticQuestions;
  const totalQuestions=await l.locator(".diagnostic-slot").count();
  for(let i=0;i<totalQuestions;i++){
    const question=slots.first();
    const body=await question.innerText();
    const q=questions.find(q=>body.includes(q.prompt));
    assert.ok(q,"Diagnostic question identifies a known prompt");
    await question.locator(".answer-option").filter({hasText:q.options[i===0?(q.answer+1)%4:q.answer]}).first().click();
    if(i===0){
      await l.getByLabel("One question at a time").uncheck();
      test(await slots.count()===totalQuestions,"Switch display without losing answer");
      await l.getByLabel("One question at a time").check();
    }else if(i<totalQuestions-1)await click(l,"Next question");
  }
  await click(l,"Show recommendation");
  await l.locator(".diagnostic-result").waitFor();
  test((await l.locator(".result-score").innerText()).replace(/\s/g,"").includes((totalQuestions-1)+"/"+totalQuestions),"Paged diagnostic scores exactly one deliberate miss");
  await l.evaluate(()=>location.hash="results");
  await l.getByText("Make a personal revision pack",{exact:true}).click();
  const pack=async()=>readFile(await download(l,"Download revision pack"),"utf8");
  const plain=await pack();
  test(!plain.includes("Private QA note")&&questions.filter(q=>plain.includes(q.prompt)).length===1&&plain.includes("Answers and explanations"),"Only missed items with answer key, private notes excluded");
  await l.getByLabel(/Include personal notes/).check();
  test((await pack()).includes("Private QA note"),"Include notes only with consent");
  await l.getByText("Plan a 10-minute review",{exact:true}).click();
  await l.getByLabel("Review time").fill("2020-01-01T09:30");
  await click(l,"Download calendar reminder");
  test(await l.getByText("Choose a date and time in the future.").isVisible(),"Reject past reminders");
  await l.getByLabel("Review time").fill("2040-10-01T14:25");
  const cal=await readFile(await download(l,"Download calendar reminder"),"utf8");
  test(cal.includes("BEGIN:VEVENT\r\n")&&cal.includes("BEGIN:VALARM")&&!cal.includes("Product Management")&&!cal.includes("Private QA note")&&cal.includes("DTSTART:"+new Date("2040-10-01T14:25").toISOString().replace(/[-:]/g,"").slice(0,15)+"Z"),"Calendar local time converted to UTC, private information omitted");
  await fit(l,360,"Revision and reminder");
  await fit(l,320,"Narrow phone results");
  await axe(l,"Revision and reminder");
  await l.emulateMedia({media:"print"});
  test(await l.locator(".record-table").isVisible() && !(await l.locator(".study-extra").first().isVisible()) &&
    !(await l.locator("body").innerText()).includes("Private QA note"),"Printable record excludes study controls and notes");
  await l.emulateMedia({media:"screen"});
  const key="product-practice-v2:pm-fundamentals:progress";
  const data=Object.fromEntries(start.package.content.modules.slice(0,2).map((m,i)=>[m.id,{lessonRead:true,attempts:1,quizScore:i?50:100,scenariosCorrect:m.scenarios.map(s=>s.id),assignment:[],reflection:"",scenarioAttempts:{}}]));
  await l.evaluate(([k,v])=>{localStorage.setItem(k,JSON.stringify(v));location.hash="path";},[key,data]);
  await l.reload();
  await l.getByLabel("Still to master").check();
  await l.getByLabel("Compact view").check();
  test(await l.locator(".path-item").count()===start.package.content.modules.length-1,"Map filters mastered section without removing others");
  await click(l,"Retry check · aim for 75%");
  await l.waitForFunction(()=>document.activeElement?.matches(".knowledge-check"));
  test((await l.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)).thinking.quizScore===100,"Map retry focuses the right activity without losing scores");
  test(!errors.length,"No uncaught application errors: "+errors.join(", "));
  console.log(total+" flow checks passed");
} finally {await b.close();}
