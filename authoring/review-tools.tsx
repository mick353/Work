import {checkpoint,saveReview,type ShelfItem} from "./storage";
import {useState,useEffect} from "react";
import type {AuthoringIssue} from "./quality";
import type {TrainingPackage} from "../src/package-model";
import {download} from "./downloads";
import {packageForExport} from "./draft";

type Change={field:string;before:string;after:string};
const display=(x:unknown)=>x===undefined?"Not present":typeof x==="string" && x.startsWith("data:image/")?"Embedded image ("+x.length+" characters)":typeof x==="object"?JSON.stringify(x,(_,v)=>typeof v==="string" && v.startsWith("data:image/")?"[image]":v).slice(0,400):String(x);
export function changes(left:unknown,right:unknown) {
  const rows:Change[]=[];
  function walk(a:unknown,b:unknown,path:string) {
    if(a===b) return;
    if(a && b && typeof a==="object" && typeof b==="object") {
      const x=a as Record<string,unknown>,y=b as Record<string,unknown>;
      for(const k of new Set([...Object.keys(x),...Object.keys(y)])){
        if(path==="Course / content" && k==="practiceQuestions") continue; // Derived from authored banks.
        walk(x[k],y[k],path+" / "+(Array.isArray(a)? Number(k)+1:k));
      }
    } else rows.push({field:path,before:display(a),after:display(b)});
  }
  walk(left,right,"Course");
  return rows;
}
export function Compare({left,right}:{left:TrainingPackage;right:TrainingPackage}){
  const rows=changes(left,right);
  const old=left.content.modules,now=right.content.modules;
  const sectionNotes=now.flatMap(m=>{
    const before=old.find(o=>o.id===m.id);
    if(!before)return ["Added: "+m.title];
    const notes=before.number===m.number?[]:["Moved: "+m.title+" ("+before.number+" → "+m.number+")"];
    const fields=changes({...before,number:m.number},m).map(r=>r.field.split(" / ")[1]);
    if(fields.length)notes.push("Edited: "+m.title+" — "+[...new Set(fields)].join(", "));
    return notes;
  });
  const areas=new Set(rows.filter(r=>!/^Course \/ content \/ modules\b/.test(r.field))
    .map(r=>(r.field.startsWith("Course / content / ")?r.field.split(" / ")[2]:r.field.split(" / ")[1]).replace(/([A-Z])/g," $1").toLowerCase()));
  const summary=[
    left.manifest.title+" v"+left.manifest.version+" → "+right.manifest.title+" v"+right.manifest.version,
    ...sectionNotes,...old.filter(o=>!now.some(m=>m.id===o.id)).map(o=>"Removed: "+o.title),
    ...Array.from(areas,a=>"Changed: "+a),
  ].join("\n");
  const [count,show]=useState(30);
  return <>
    <p>Selected: {left.manifest.title} → open draft: {right.manifest.title}. Comparing content by position. Reordering items can produce several differences. Declarations and history are separate.</p>
    {!!rows.length&&<details><summary>Change summary</summary><p style={{whiteSpace:"pre-wrap"}}>{summary}</p>
      <button className="secondary" onClick={()=>download(right.manifest.id+"-changes-"+Date.now()+".txt",summary,"text/plain;charset=utf-8")}>Download change summary</button>
    </details>}
    <strong>{rows.length===0?"No content differences found.":rows.length===1?"1 changed field":rows.length+" changed fields"}</strong>
    {rows.slice(0,count).map(r=><article key={r.field}><strong>{r.field}</strong><p>Selected: {r.before}</p><p>Current: {r.after}</p></article>)}
    {rows.length>count&&<button className="secondary" onClick={()=>show(count+30)}>Show more differences</button>}
  </>;
}

export function Coach({entry,go}:{entry:TrainingPackage; go:(issue:AuthoringIssue)=>void}){
  function jump(area:AuthoringIssue["area"],title:string,targetId:string,stageId?:string){
    go({area,title,targetId,stageId,id:"coach",severity:"note",detail:"Review this item in the course editor."});
  }
  const words=(text:string)=>new Set(text.toLowerCase().match(/[a-z]{5,}/g)?.filter(w=>!["their","about","would","which","where","there","these","those","should","after","before"].includes(w)));
  const prompts=new Map<string,number>();
  const c=entry.content;
  for(const q of [...c.modules.flatMap(m=>[...m.questions,...m.scenarios]),...c.supplementaryQuestions,...c.diagnosticQuestions]){
    const key=q.prompt.trim().toLowerCase();
    prompts.set(key,(prompts.get(key)??0)+1);
  }
  return <>
    <p>Compare each outcome with the lesson, assessment and assignment. These are word matches and checks for repeated prompts, not a judgement of teaching quality or accuracy. They never block export.</p>
    {c.modules.map(m=>{
      const taught=words(m.sections.map(s=>[s.body,s.example,...s.bullets??[]].join(" ")).join(" "));
      const questions=[...m.questions,...m.scenarios,...c.supplementaryQuestions.filter(q=>q.moduleId===m.id),...c.diagnosticQuestions.filter(q=>q.moduleId===m.id)];
      const tested=words(questions.map(q=>[q.prompt,...q.options].join(" ")).join(" ")+" "+m.assignment.instruction);
      const matches=[...words(m.outcome)].filter(w=>taught.has(w)&&tested.has(w));
      const repeats=questions.filter(q=>q.prompt.trim() && (prompts.get(q.prompt.trim().toLowerCase())??0)>1);
      return <article key={m.id}><strong>{m.number}. {m.title||"Add a title"}</strong>
        <p>{m.outcome||"Write an observable outcome."}</p>
        <p>{matches.length?"Shared terms: "+matches.join(", "):"Check alignment: no shared key terms in the outcome, lesson and assessment. Synonyms may explain this."}</p>
        <button className="secondary" onClick={()=>jump("stages","Section "+m.number+" outcome","stage-"+m.id+"-outcome",m.id)}>Check Section {m.number} in Teach</button>
        {repeats.map(q=><p key={q.id}>Repeated question: {q.prompt}
          <button className="help-link" onClick={()=>jump(c.diagnosticQuestions.includes(q)?"supports":"stages","repeated question","question-"+q.id+"-prompt",m.id)}>Open this question</button>
        </p>)}
        {!m.sections.some(s=>s.example?.trim())&&<p>Consider showing an example before asking for a decision.</p>}
        <details><summary>Which tasks demonstrate this outcome?</summary><ol>{questions.map(q=><li key={q.id}>{q.prompt||"Not written"}</li>)}</ol><strong>Work sample</strong><p>{m.assignment.instruction}</p></details>
      </article>;
    })}
    <h4>Source review</h4>
    {c.sources.map((s,i)=>{
      const linked=c.modules.filter(m=>m.sections.some(p=>p.sourceIds?.includes(s.id))).length;
      return <article key={i}><strong>{s.title||"Source "+(i+1)}</strong> · {s.checked?"Checked "+s.checked:"No check recorded"} · {linked} linked {linked===1?"section":"sections"}
        <button className="help-link" onClick={()=>jump("setup","source "+(i+1),"source-"+i+"-title")}>Open source {i+1} in Course setup</button>
      </article>;
    })}
  </>;
}

// Build a separate read-only document. All trainer text is inserted as text,
// never executable markup. No authoring runtime or release details are copied.
async function fingerprint(entry:TrainingPackage) {
  const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(packageForExport(entry))));
  return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("");
}
function esc(s:string) {
  return s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
}
const sheet=`<!doctype html><html lang="en-AU"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Course Workshop · Trainer copy</title>
<style>body{font:1.12rem/1.65 system-ui;color:#303638;max-width:72ch;margin:auto;padding:1rem;overflow-wrap:anywhere}
h1,h2,strong{color:#055044}section{border-top:2px solid #055044;margin-top:2em}textarea,input,button{display:block;box-sizing:border-box;font:inherit;max-width:100%;padding:.5rem;margin:.5rem 0 1rem}textarea{width:100%}button{background:#055044;color:white;border:0;border-radius:.4rem}
pre{font:inherit;white-space:pre-wrap}summary{cursor:pointer}
@media print{button{display:none}section{break-before:page}}</style><main>`;
async function sendSheet(entry:TrainingPackage,facilitate:boolean){
  const hash=await fingerprint(entry);
  const c=entry.content;
  const label=facilitate?"Facilitator guide":"Review only";
  const title=esc(entry.manifest.title);
  let page=sheet+"<strong>"+label+" · v"+esc(entry.manifest.version)+"</strong><h1>"+title+"</h1><p>"+esc(entry.manifest.summary)+"</p>";
  if(!facilitate) page+='<p>Text and assessment review. Check visuals and interactions in the learner preview separately. Notes stay on this page until you download them. Send the comments file to the author, not to learners.</p><label>Your name or role<input id="who" required></label>';
  else page+="<p>Trainer copy · includes answers. Times are starting estimates for discussion. Ask for a decision before revealing the reasoning.</p>";
  for(const m of c.modules){
    page+="<section><h2>"+m.number+". "+esc(m.title)+"</h2><p>"+esc(m.outcome)+"</p><strong>"+esc(m.coreIdea)+"</strong>";
    if(facilitate)page+="<p>Allow about "+m.minutes+" minutes plus discussion. Ask: where might this arise in your work?</p>";
    for(const s of m.sections){
      page+="<h3>"+esc(s.heading)+"</h3><pre>"+esc([s.body,...s.bullets??[],s.example,s.table?.caption,s.table?.head.join(" · "),...s.table?.rows.map(r=>r.join(" · "))??[]].filter(Boolean).join("\n"))+"</pre>";
      page+="<small>"+esc((s.sourceIds??[]).map(k=>(c.sources.find(x=>x.id===k)?.title??k)+" "+(s.sourceReferences?.find(x=>x.sourceId===k)?.locator??"")).join(" · "))+"</small>";
    }
    for(const q of [...m.scenarios,...m.questions,...c.supplementaryQuestions.filter(q=>q.moduleId===m.id),...c.diagnosticQuestions.filter(q=>q.moduleId===m.id)]){
      page+="<h3>"+esc(("context" in q?String(q.context)+" ":"")+q.prompt)+"</h3><ol>"+q.options.map(o=>"<li>"+esc(o)+"</li>").join("")+"</ol><details><summary>Answer and discussion</summary><strong>"+esc(q.options[q.answer]??"Not set")+"</strong><p>"+esc(q.rationale)+"</p><p>"+esc(q.optionNotes?.filter(Boolean).join(" · ")??"")+"</p></details>";
    }
    if(m.simulation){
      const sim=m.simulation;
      page+="<h3>Decision practice</h3><p>"+esc(sim.situation)+"</p><strong>"+esc(sim.question)+"</strong>";
      for(const path of sim.paths)page+="<details><summary>"+esc(path.choice)+"</summary><p>"+esc(path.result)+"</p><strong>"+esc(path.next)+"</strong>"+path.options.map(o=>"<p>"+esc(o.choice)+" · "+esc(o.consequence)+"</p>").join("")+"</details>";
      page+="<details><summary>Debrief</summary><p>"+esc(sim.debrief)+"</p></details>";
    }
    page+="<h3>"+esc(m.assignment.title)+"</h3><p>"+esc(m.assignment.instruction)+"</p><details><summary>Worked response</summary><p>"+esc(m.assignment.modelAnswer??"")+"</p></details>";
    if(!facilitate)page+='<label>Section '+m.number+' comments<textarea rows="4"></textarea></label>';
    page+="</section>";
  }
  if(!facilitate)page+=`<button id="save">Download comments</button><span role="status"></span>
  <script>
  document.getElementById("save").onclick=()=>{
    const reviewer=document.getElementById("who").value.trim();
    const comments=Array.from(document.querySelectorAll("textarea"),x=>x.value.trim());
    if(!reviewer || !comments.some(Boolean)){document.querySelector('[role=status]').textContent="Enter your name or role and a comment.";return;}
    const a=document.createElement("a");a.download="review-comments-"+Date.now()+".json";
    a.href=URL.createObjectURL(new Blob([JSON.stringify({reviewer,comments,digest:"${hash}"})],{type:"application/json"}));
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  };
  <\/script>`;
  else page+='<button onclick="document.querySelectorAll(\'details\').forEach(d=>d.open=true);print()">Print guide with answers</button>';
  download((facilitate?"facilitator-":"review-")+hash.slice(0,10)+".html",page+"</main></html>","text/html;charset=utf-8");
}

type ReviewProps={
  entry:TrainingPackage; expected:string; canWrite:boolean; rows:ShelfItem[];
  refresh:()=>Promise<void>; run:(fn:()=>Promise<void>)=>Promise<void>;
};
function ReviewItem({row,digest,props}:{row:ShelfItem;digest:string;props:ReviewProps}){
  const original=row.reviewLog!;
  const [items,edit]=useState(original.items);
  const dirty=JSON.stringify(items)!==JSON.stringify(original.items);
  const update=(i:number,patch:Partial<typeof items[number]>)=>edit(items.map((item,k)=>i===k?{...item,...patch}:item));
  return <details data-discard={dirty?"Discard unsaved responses? Cancel to return and choose Save responses.":undefined}>
    <summary>{original.reviewer} · {items.filter(i=>!i.resolved).length} open · {digest===original.digest?"Matches this draft":"Other revision"} · {new Date(row.at).toLocaleDateString("en-AU")}</summary>
    {items.map((item,i)=>{
      const now=props.entry.content.modules.find(m=>m.id===item.section);
      return <article key={item.section}>
        <strong>Reviewed: {item.title}</strong><p>{item.text}</p>
        <p>{now?"Now: "+now.number+". "+now.title:"Section removed from current draft"}</p>
        <label>Response<textarea rows={2} value={item.response} onChange={e=>update(i,{response:e.target.value})}/></label>
        <label className="tool-tick"><input type="checkbox" checked={item.resolved} onChange={e=>update(i,{resolved:e.target.checked})}/>Resolved</label>
      </article>;
    })}
    <button className="secondary" disabled={!props.canWrite||!dirty} onClick={()=>props.run(async()=>{
      await saveReview(props.expected,{...original,items},row);
      await props.refresh();
    })}>Save responses</button>
    <span role="status">{dirty?" Save before leaving this tool.":" Responses up to date."}</span>
    <button className="secondary" onClick={()=>download("review-"+Date.now()+".txt",[original.reviewer,row.name+" v"+row.version,row.at,...items.map(i=>[i.title,i.text,i.resolved?"Resolved":"Open",i.response].join("\n"))].join("\n\n"),"text/plain;charset=utf-8")}>Download review notes</button>
  </details>;
}

export function ReviewCopy(props:ReviewProps){
  const {entry,expected,rows,run,refresh,canWrite}=props;
  const [digest,mark]=useState("");
  useEffect(()=>{let active=true;void fingerprint(entry).then(d=>{if(active)mark(d);}).catch(()=>{});return ()=>{active=false;};},[entry]);
  const [saved,markSaved]=useState("");
  const [result,set]=useState<{reviewer:string,comments:string[],digest:string,source:TrainingPackage}>();
  const [error,fail]=useState("");
  async function load(file:File){
    try {
      if(file.size>1000000)throw Error("Select a comments file under 1 MB.");
      const data=JSON.parse(await file.text());
      if(data?.package || data?.manifest)throw Error("This is a course, not reviewer comments. Ask the reviewer for the JSON from Download comments.");
      if(typeof data?.reviewer!=="string" || !data.reviewer.trim() || !Array.isArray(data.comments) || !data.comments.some((x:unknown)=>typeof x==="string"&&x.trim()) || data.comments.some((v:unknown)=>typeof v!=="string")||
        data.comments.length!==entry.content.modules.length||data.digest!==await fingerprint(entry)) throw Error("Comments do not match the current course. Compare with the reviewed checkpoint.");
      set({...data,source:entry});fail("");
    }catch(e){set(undefined);fail(e instanceof SyntaxError?"This is not a comments JSON file. Ask the reviewer to use Download comments.":e instanceof Error?e.message:String(e));}
  }
  return <>
    <h4 className="wt-step">1. Send the worksheet</h4>
    <p>Keep a copy of this version before sending it. A checkpoint stays in this browser under My courses.</p>
    <button className="secondary" disabled={!canWrite||saved===expected} onClick={()=>run(async()=>{
      await checkpoint(expected,"Before reviewer feedback");
      markSaved(expected);
      await refresh();
    })}>Save review checkpoint</button>
    {saved && saved===expected && <p role="status">Checkpoint saved as “Before reviewer feedback”.</p>}
    {!canWrite&&<p>Wait for autosave before saving a checkpoint. If unavailable, use Save/share draft in the editor.</p>}
    <p>Send the HTML to a reviewer, <strong>not learners</strong> — it includes worked answers. Ask them to enter comments and choose <strong>Download comments</strong>.</p>
    <button className="secondary" onClick={()=>void sendSheet(entry,false).catch(()=>fail("Could not generate the worksheet."))}>Download review worksheet</button>
    <h4 className="wt-step">2. Bring back their comments</h4>
    <p>Before editing the reviewed course, open the reviewer’s <strong>comments JSON</strong> below, then choose <strong>Save to review list</strong>. Do not use Load draft. Feedback is not release approval.</p>
    <label>Read returned comments<input type="file" disabled={result?.source===entry} accept=".json" onChange={e=>{const f=e.target.files?.[0];if(f)void run(()=>load(f));e.target.value="";}}/></label>
    {error&&<p role="alert">{error}</p>}
    {result?.source===entry && <div data-discard="Leave without saving the imported comments? You will need the returned file to open them again."><strong>Comments from {result.reviewer}</strong>
      {result.comments.map((comment,i)=>comment&&<article key={i}><strong>{i+1}. {entry.content.modules[i].title}</strong><p>{comment}</p></article>)}
      <button className="primary" disabled={!canWrite} onClick={()=>run(async()=>{
        await saveReview(expected,{reviewer:result.reviewer,digest:result.digest,items:result.comments.flatMap((text,i)=>{
          const m=entry.content.modules[i];
          return text.trim()?[{section:m.id,title:m.number+". "+m.title,text,resolved:false,response:""}]:[];
        })});
        set(undefined);await refresh();
      })}>Save to review list</button>
      <button className="secondary" onClick={()=>set(undefined)}>Dismiss imported comments</button>
      {!canWrite&&<p>Wait for a successful local save to keep a review.</p>}</div>}
    <h4 className="wt-step">3. Review list</h4>
    {rows.length>0?<><p>Open a review, reply and choose <strong>Save responses</strong>. “Other revision” means the course has changed. Use <strong>Download review notes</strong> for handover.</p>
    <p>Notes stay in this browser, not in the draft. Removing the review checkpoint deletes them. Keep the returned file separately.</p></>:<p>Saved reviews for this draft will appear here. Keep the returned file separately.</p>}
    {rows.map(row=><ReviewItem key={row.key} row={row} digest={digest} props={props}/>)}
  </>;
}

export function Facilitator({entry}:{entry:TrainingPackage}){
  const [i,go]=useState(0);
  const m=entry.content.modules[i];
  return <>
    <p>Open a scenario, discuss the options, then select <strong>Reveal reasoning</strong>. The downloadable guide includes answers. Keep it with trainers.</p>
    <article key={i}><strong>Section {i+1} · allow {m.minutes} minutes plus discussion</strong><h4>{m.title}</h4><p>{m.outcome}</p>
      {m.scenarios.map(q=><details key={q.id}><summary>{q.prompt||"Write a scenario first"}</summary><p>{q.context}</p><ol>{q.options.map((o,k)=><li key={k}>{o}</li>)}</ol>
        <details><summary>Reveal reasoning</summary><strong>{q.options[q.answer]}</strong><p>{q.rationale}</p></details></details>)}
      <p>Discuss: What evidence would change your decision? What will you try at work?</p>
    </article>
    <div className="wt-actions">
      <button className="secondary" disabled={!i} onClick={()=>go(i-1)}>Previous section</button>
      <button className="secondary" disabled={i+1===entry.content.modules.length} onClick={()=>go(i+1)}>Next section</button>
      <button className="primary" onClick={()=>void sendSheet(entry,true)}>Download facilitator guide</button>
    </div>
  </>;
}
