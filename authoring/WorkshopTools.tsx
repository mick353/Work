import {useState,useRef,useEffect} from "react";
import type {TrainingPackage, Module} from "../src/package-model";
import {readDraft, packageForExport, createDraftLineage, EMPTY_RELEASE_CHECKLIST, type LoadedDraft} from "./draft";
import {download,learnerHtml} from "./downloads";
import {listShelf,openShelf,checkpoint,forget,type ShelfItem} from "./storage";
import {copyQuestion, guidedCourse, plans, reuse} from "./reuse";
import {calendarDate} from "./integrity";
import {Coach, Compare, ReviewCopy, Facilitator} from "./review-tools";

import {toolHelp} from "./help-content";
import {Outline, FindReplace} from "./EditingTools";
import {BulkImport} from "./BulkImport";
import type {AuthoringIssue} from "./quality";
const tabs=toolHelp.map(([name])=>name);
type Props={
  go:(issue:AuthoringIssue)=>void;
  draft:LoadedDraft; active:Module; expected:string; canWrite:boolean; ready:boolean;
  start:number; onClose:()=>void; onOpen:(d:LoadedDraft)=>Promise<void>;
  onEdit:(entry:TrainingPackage,id:string)=>void;onReviewBy:(date:string)=>void;
};
export function WorkshopTools({go,draft,active,expected,canWrite,ready,start,onClose,onOpen,onEdit,onReviewBy}:Props){
  const [tab,select]=useState(start);
  const [rows,setRows]=useState<ShelfItem[]>([]);
  const [note,setNote]=useState("");
  const [error,fail]=useState("");
  const [message,say]=useState("");
  const [plan,setPlan]=useState(0);
  const [title,setTitle]=useState("");
  const [other,setOther]=useState<TrainingPackage>();
  const [index,pick]=useState(0);
  const [width,size]=useState(390);
  const [zoom,scale]=useState(100);
  const [busy,lock]=useState(false);
  const dialog=useRef<HTMLDialogElement>(null);
  const entry=draft.package;
  const id=draft.lineage.draftId;
  const refresh=()=>listShelf().then(setRows);
  useEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    return ()=>el.close();
  },[]);
  useEffect(()=>{
    if(!canWrite)return;
    refresh().catch(()=>fail("Local library unavailable. Keep a downloaded JSON copy."));
  },[canWrite,expected]);
  async function run(action:()=>void|Promise<void>) {
    fail("");say("");lock(true);
    try {await action();} catch(e){fail(e instanceof Error?e.message:String(e));}
    finally {lock(false);}
  }
  function change(i:number) {
    dialog.current?.scrollTo(0,0);select(i);setOther(undefined);pick(0);fail("");say("");
  }
  const actions=(item:ShelfItem)=> <div className="wt-actions">
    <button className="secondary" disabled={!canWrite || (item.kind==="course" && item.id===id)}
      onClick={()=>run(async()=>{
        const d=await readDraft(await openShelf(item));
        if(!confirm(item.kind==="course"?"Open this saved course instead of the current draft?":"Restore this version as a separate draft? The original will stay in My courses.")) return;
        if(item.kind!=="course"){
          d.lineage={...createDraftLineage("clone",{packageId:d.package.manifest.id,packageVersion:d.package.manifest.version}),reviewBy:d.lineage.reviewBy};
          d.package.manifest={...d.package.manifest,status:"draft",reviewed:"",id:"restored-"+d.lineage.draftId.slice(-12),title:d.package.manifest.title+" (restored)"};
          d.package.content.contentReviewed="";
          d.release={...EMPTY_RELEASE_CHECKLIST};
        }
        await onOpen(d);
      })}>{item.kind==="course"?item.id===id?"Open now":"Open":"Restore as copy"}</button>
    <button className="secondary" onClick={()=>run(async()=>download("checkpoint-"+item.at.replace(/[^0-9]/g,"")+".json",JSON.stringify(await openShelf(item)),"application/json"))}>Download</button>
    <button className="secondary" onClick={()=>run(async()=>{const d=await readDraft(await openShelf(item));change(3);setOther(d.package);})}>Compare</button>
    {!(item.kind==="course" && item.id===id) && <button className="secondary" disabled={!canWrite}
      onClick={()=>run(async()=>{if(confirm("Remove just this local copy of “"+item.name+"”? "+(item.reviewLog?"Its saved comments and responses will also be removed. ":"")+"Download it first. This cannot be undone.")){await forget(expected,item);await refresh();}})}>Remove</button>}
  </div>;
  const section=other?.content.modules[index];
  const earlier=rows.filter(r=>r.kind!=="course").sort((a,b)=>Number(b.id===id)-Number(a.id===id));
  const selectOther=<div className="wt-fields">
    <label>From this browser<select value="" onChange={e=>{
      const row=rows.find(x=>x.key===e.target.value);
      if(row) void run(async()=>{setOther((await readDraft(await openShelf(row))).package);pick(0);});
    }}><option value="">Choose a saved course or checkpoint</option>{rows.map(r=><option key={r.key} value={r.key}>{r.name} · {r.note||r.kind} · {stamp(r.at)}</option>)}</select></label>
    <label>Or open another draft without replacing yours<input type="file" accept=".json" onChange={e=>{
      const f=e.target.files?.[0];e.target.value="";
      if(f) void run(async()=>{setOther((await readDraft(JSON.parse(await f.text()))).package);pick(0);});
    }}/></label>
  </div>;
  const preview=useRef(crypto.randomUUID());
  return <dialog ref={dialog} className="workshop-tools" aria-labelledby="tools-heading" onCancel={e=>{e.preventDefault();if(!busy)onClose();}}>
    <header><h2 id="tools-heading">Course tools</h2><button type="button" className="secondary" disabled={busy} onClick={onClose}>Close</button></header>
    <fieldset disabled={busy}>
      <div className="wt-nav">{tabs.map((t,i)=><button key={t} type="button" aria-pressed={tab===i} onClick={()=>change(i)}>{t}</button>)}</div>
      <h3>{tabs[tab]}</h3>
      <details key={tab} className="wt-hint"><summary>When to use this tool</summary><p>{toolHelp[tab][1]}</p></details>
      {error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
      {!canWrite && (tab===0 || tab===1) && <p role="status">Wait for autosave before switching. If paused, download your draft and resolve the save warning first.</p>}
      {tab===0&&<>
        <p>Only in this browser. Use Save/share draft for a portable backup. Courses and recovery points may contain sensitive information. Avoid shared browser profiles.</p>
        {rows.filter(r=>r.kind==="course").map(r=><article key={r.key}>
          <strong>{r.name}</strong> · v{r.version} · {stamp(r.at)}
          {r.review && <p>{r.review < today()?"Review overdue":"Review by"} · {r.review}</p>}
          {actions(r)}
        </article>)}
        <h4>Current course · {entry.manifest.title||"Untitled"}</h4>
        <div className="wt-fields">
          <label>Next content review (optional)<input type="date" value={draft.lineage.reviewBy??""} onChange={e=>{
            if(!e.target.value || calendarDate(e.target.value,true)) onReviewBy(e.target.value);
          }}/></label>
          <label>Checkpoint name<input value={note} placeholder="Before replacing the deck" maxLength={100} onChange={e=>setNote(e.target.value)}/></label>
        </div>
        <button className="primary" disabled={!canWrite||!note.trim()} onClick={()=>run(async()=>{
          await checkpoint(expected,note.trim());await refresh();setNote("");say("Checkpoint saved.");
        })}>Save checkpoint</button>
        <h4>Version history</h4>
        <p>Named checkpoints stay until removed. Up to five automatic copies per draft, including earlier edits and changes to course structure. Clearing site data removes local history.</p>
        {earlier.map(r=><article key={r.key}><strong>{r.name} · {r.note}</strong><p>{stamp(r.at)} · {r.kind} · revision {r.revision}</p>{actions(r)}</article>)}
      </>}
      {tab===1&&<>
        <p>Choose a starting structure. You can change headings, add sections and supply your own examples. Nothing is pre-approved.</p>
        <label>Training format<select value={plan} onChange={e=>setPlan(+e.target.value)}>{plans.map((p,i)=><option value={i} key={p.name}>{p.name}</option>)}</select></label>
        <p>{plans[plan].hint}</p><ol>{plans[plan].steps.map(s=><li key={s}>{s}</li>)}</ol>
        <p>{plan===0?"60 lesson words, 25 worked-answer words, four questions and one scenario":"120 lesson words, 50 worked-answer words, four questions and two scenarios"} minimum per section. Include sources and review material.</p>
        <label>New course title<input value={title} onChange={e=>setTitle(e.target.value)}/></label>
        <button className="primary" disabled={!canWrite||!title.trim()} onClick={()=>run(async()=>{
          const lineage=createDraftLineage();
          if(confirm("Start a separate draft? Your saved course stays in My courses.")) await onOpen({package:guidedCourse(plan,title,lineage.draftId),lineage,release:{...EMPTY_RELEASE_CHECKLIST}});
        })}>Create guided draft</button>
      </>}
      {tab===2 && <>
        <p>Copy from a saved course or draft. The original stays unchanged. Section copies include their lesson, questions, supporting practice, visuals and linked sources, not course-wide cases or capstones. Recheck slide locators and wording.</p>
        {selectOther}
        {section && other && <>
          <h4>{other.manifest.title}</h4>
          <label>Section to reuse<select value={index} onChange={e=>pick(+e.target.value)}>{other.content.modules.map((m,i)=><option value={i} key={m.id}>{i+1}. {m.title}</option>)}</select></label>
          <p>{section.outcome}</p>
          <button className="primary" onClick={()=>run(()=>{const result=reuse(entry,other,section);onEdit(result,result.content.modules.at(-1)!.id);})}>Copy section into this course</button>
          <h4>Or add an individual question to Section {active.number}</h4>
          {[...section.questions,...other.content.supplementaryQuestions.filter(q=>q.moduleId===section.id)].map(q=>
            <article key={q.id}>{q.prompt||"Untitled question"}<button className="secondary" onClick={()=>onEdit({...entry,content:{...entry.content,supplementaryQuestions:[...entry.content.supplementaryQuestions,copyQuestion(q,active.id)]}},active.id)}>Add to question bank</button></article>)}
        </>}
      </>}
      {tab===3 && <>{selectOther}{other && <Compare left={packageForExport(other)} right={packageForExport(entry)}/>}</>}
      {tab===4 && <ReviewCopy entry={entry} rows={rows.filter(r=>r.id===id && r.reviewLog)} expected={expected} canWrite={canWrite} refresh={refresh} run={run}/>}
      {tab===5 && <Coach entry={entry}/>}
      {tab===6 && (ready?<><p>Test the learner view at a chosen width. Increase the text size and use Tab to check controls. This is a simulation; also test real devices and assistive technology.</p>
        <div className="wt-fields"><label>Preview width<select value={width} onChange={e=>size(+e.target.value)}>{[320,390,768,1024,1440].map(w=><option key={w} value={w}>{w} px</option>)}</select></label>
        <label>Text size<select value={zoom} onChange={e=>scale(+e.target.value)}>{[100,150,200].map(n=><option key={n} value={n}>{n}%</option>)}</select></label></div>
        <div className="wt-preview" role="region" tabIndex={0} aria-label="Scrollable learner preview">
          <iframe title="Learner device preview" style={{width,height:620}} srcDoc={learnerHtml(entry,preview.current).replace("</head>","<style>html{font-size:"+zoom+"%!important}</style></head>")}/>
        </div>
      </>:<p>Resolve blocking content issues in Review &amp; export first. To try a finished section on its own, use Teach.</p>)}
      {tab===7 && <Facilitator entry={entry}/>}
      {tab===8 && <Outline entry={entry} activeId={active.id} onEdit={onEdit} go={go}/>}
      {tab===9 && <FindReplace entry={entry} activeId={active.id} onEdit={onEdit}/>}
      {tab===10 && <BulkImport entry={entry} activeId={active.id} onEdit={onEdit}/>}
    </fieldset>
  </dialog>;
}
const stamp=(s:string)=>new Date(s).toLocaleString("en-AU");
const today=()=>new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
