import {useState,useRef,useEffect,useLayoutEffect} from "react";
import type {TrainingPackage, Module} from "../src/package-model";
import {readDraft, packageForExport, createDraftLineage, EMPTY_RELEASE_CHECKLIST, type LoadedDraft} from "./draft";
import {download,learnerHtml} from "./downloads";
import {listShelf,openShelf,checkpoint,forget,type ShelfItem} from "./storage";
import {copyQuestion, guidedCourse, plans, reuse} from "./reuse";
import {calendarDate} from "./integrity";
import {Coach, Compare, ReviewCopy, Facilitator} from "./review-tools";

import {ArrowLeft, X} from "lucide-react";
import {tools, type ToolView, type ToolId} from "./course-tools";
import {ToolDirectory} from "./ToolDirectory";
import {Outline, FindReplace, type ToolProps} from "./EditingTools";
import {BulkImport} from "./BulkImport";
import type {AuthoringIssue} from "./quality";
type Props={
  go:(issue:AuthoringIssue)=>void;
  draft:LoadedDraft; active:Module; expected:string; canWrite:boolean; blocker?:AuthoringIssue;
  start:ToolView; onClose:()=>void; onOpen:(d:LoadedDraft)=>Promise<void>;
  onEdit:ToolProps["onEdit"];onReviewBy:(date:string)=>void;
};
export function WorkshopTools({go,draft,active,expected,canWrite,blocker,start,onClose,onOpen,onEdit,onReviewBy}:Props){
  const [tab,select]=useState(start);
  const [query,search]=useState("");
  const [sourceKey,setSourceKey]=useState("");
  const heading=useRef<HTMLHeadingElement>(null);
  const returnTo=useRef<ToolId|null>(null);
  const alert=useRef<HTMLParagraphElement>(null);
  const directory=tab==="directory";
  const tool=directory?null:tools[tab];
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
  useLayoutEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    return ()=>el.close();
  },[]);
  useLayoutEffect(()=>{
    const el=dialog.current!;
    el.scrollTop=0;
    const item=directory && returnTo.current
      ? el.querySelector<HTMLButtonElement>('[data-tool="'+returnTo.current+'"]') : null;
    if(item){
      item.focus({preventScroll:true});
      item.scrollIntoView({block:"nearest"});
    }else heading.current?.focus({preventScroll:true});
  },[tab]);
  useEffect(()=>{
    if(error)alert.current?.scrollIntoView({block:"nearest"});
  },[error]);
  useEffect(()=>{
    if(!canWrite)return;
    refresh().catch(()=>fail("Local library unavailable. Keep a downloaded JSON copy."));
  },[canWrite,expected]);
  async function run(action:()=>void|Promise<void>) {
    fail("");say("");lock(true);
    try {await action();} catch(e){fail(e instanceof Error?e.message:String(e));}
    finally {lock(false);}
  }
  function canLeave(){
    if(busy)return false;
    const warnings=Array.from(dialog.current?.querySelectorAll<HTMLElement>("[data-discard]")??[],el=>el.dataset.discard);
    return !warnings.length || window.confirm([...new Set(warnings)].join("\n"));
  }
  function close(){if(canLeave())onClose();}
  function change(next:ToolView) {
    if(next==="directory" && !directory){
      if(!canLeave())return;
      returnTo.current=tab;
    }
    select(next);setOther(undefined);setSourceKey("");pick(0);fail("");say("");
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
      })}>{item.kind==="course"?item.id===id?"Currently open":"Open":"Restore as copy"}</button>
    <button className="secondary" onClick={()=>run(async()=>download("checkpoint-"+item.at.replace(/[^0-9]/g,"")+".json",JSON.stringify(await openShelf(item)),"application/json"))}>Download</button>
    <button className="secondary" onClick={()=>run(async()=>{const d=await readDraft(await openShelf(item));change("compare");setOther(d.package);setSourceKey(item.key);})}>Compare</button>
    {!(item.kind==="course" && item.id===id) && <button className="secondary" disabled={!canWrite}
      onClick={()=>run(async()=>{if(confirm("Remove just this local copy of “"+item.name+"”? "+(item.reviewLog?"Its saved comments and responses will also be removed. ":"")+"Download it first. This cannot be undone.")){await forget(expected,item);await refresh();}})}>Remove</button>}
  </div>;
  const section=other?.content.modules[index];
  const earlier=rows.filter(r=>r.kind!=="course").sort((a,b)=>Number(b.id===id)-Number(a.id===id));
  const selectOther=<div className="wt-fields">
    <label>From this browser<select value={sourceKey} onChange={e=>{
      const row=rows.find(x=>x.key===e.target.value);
      setOther(undefined);setSourceKey(row?.key??"");pick(0);
      if(row) void run(async()=>{
        try {setOther((await readDraft(await openShelf(row))).package);}
        catch(e){setSourceKey("");throw e;}
      });
    }}><option value="">Choose a saved course or checkpoint</option>{rows.map(r=><option key={r.key} value={r.key}>{r.name} · {r.note||r.kind} · {stamp(r.at)}</option>)}</select></label>
    <label>Or open another draft without replacing yours<input type="file" accept=".json" onChange={e=>{
      const f=e.target.files?.[0];e.target.value="";
      if(f) void run(async()=>{
        setOther(undefined);setSourceKey("");pick(0);
        try{setOther((await readDraft(JSON.parse(await f.text()))).package);}
        catch(e){if(e instanceof SyntaxError)throw Error("Choose a draft JSON saved by Workshop. Your open draft has not changed.");throw e;}
      });
    }}/></label>
  </div>;
  const preview=useRef(crypto.randomUUID());
  return <dialog ref={dialog} className="workshop-tools" aria-labelledby="tools-heading" onCancel={e=>{e.preventDefault();close();}}>
    <header>
      {directory?<h2 id="tools-heading">Course tools</h2>:<>
        <h2 className="visually-hidden" id="tools-heading">Course tools</h2>
        <button className="secondary" disabled={busy} onClick={()=>change("directory")}><ArrowLeft size={17} aria-hidden="true"/>All tools</button>
      </>}
      <button type="button" className="secondary" disabled={busy} onClick={close}><X size={16} aria-hidden="true"/>Close</button>
    </header>
    <fieldset disabled={busy}>
      <h3 className="wt-title" ref={heading} tabIndex={-1}>{tool?.name??"What would you like to do?"}</h3>
      {directory?<ToolDirectory query={query} search={search} open={change}/>:tool&&<>
        <p className="wt-purpose">{tool.summary}</p>
        {tab!=="import"&&<details key={tab} className="wt-hint"><summary>Show an example</summary><p>{tool.example}</p></details>}
      </>}
      {error&&<p ref={alert} role="alert">{error}</p>}
      {!canWrite && (tab==="library" || tab==="plan") && <p role="status">Wait for autosave before switching. If paused, download your draft and resolve the save warning first.</p>}
      {tab==="library"&&<>
        <p><strong>Open</strong> continues a draft. <strong>Restore as copy</strong> makes a separate course without approvals. These copies stay in this browser. To change devices or share a course, use <strong>Save/share draft</strong> in the editor. Avoid shared browser profiles.</p>
        <h4>Saved courses</h4>
        {rows.filter(r=>r.kind==="course").map(r=><article key={r.key}>
          <strong>{r.name}</strong> · v{r.version} · {stamp(r.at)}
          {r.review && <p>{r.review < today()?"Review overdue":"Review by"} · {r.review}</p>}
          {actions(r)}
        </article>)}
        <h4>Save a checkpoint · {entry.manifest.title||"Untitled training course"}</h4>
        <p>Name this version before a major change. The optional date is a separate reminder to check the course content.</p>
        <div className="wt-fields">
          <label>Next content review (optional)<input type="date" value={draft.lineage.reviewBy??""} onChange={e=>{
            if(!e.target.value || calendarDate(e.target.value,true)) onReviewBy(e.target.value);
          }}/></label>
          <label>Checkpoint name<input value={note} placeholder="Before replacing the deck" maxLength={100} onChange={e=>setNote(e.target.value)}/></label>
        </div>
        <button className="primary" disabled={!canWrite||!note.trim()} onClick={()=>run(async()=>{
          await checkpoint(expected,note.trim());await refresh();setNote("");say("Checkpoint saved.");
        })}>Save checkpoint</button>
        {message&&<p role="status">{message}</p>}
        <h4>Version history</h4>
        <p>Named checkpoints stay until removed. Up to five automatic copies per draft, including earlier edits and changes to course structure. Clearing site data removes local history.</p>
        {!earlier.length&&<p>No earlier versions yet. Save your first checkpoint above.</p>}
        {earlier.map(r=><article key={r.key}><strong>{r.name} · {r.note}</strong><p>{stamp(r.at)} · {r.kind} · revision {r.revision}</p>{actions(r)}</article>)}
      </>}
      {tab==="plan"&&<>
        <p>Choose the closest format, check the suggested sections and enter a new title. This creates editable headings, not finished lessons or an approved course.</p>
        <label>Training format<select value={plan} onChange={e=>setPlan(+e.target.value)}>{plans.map((p,i)=><option value={i} key={p.name}>{p.name}</option>)}</select></label>
        <p>{plans[plan].hint}</p><strong>Suggested sections</strong><ol>{plans[plan].steps.map(s=><li key={s}>{s}</li>)}</ol>
        <p>{plan===0?"60 lesson words, 25 worked-answer words, four questions and one scenario":"120 lesson words, 50 worked-answer words, four questions and two scenarios"} minimum per section. Include sources and review material.</p>
        <label>New course title<input value={title} onChange={e=>setTitle(e.target.value)}/></label>
        <button className="primary" disabled={!canWrite||!title.trim()} onClick={()=>run(async()=>{
          const lineage=createDraftLineage();
          if(confirm("Start a separate draft? Your saved course stays in My courses.")) await onOpen({package:guidedCourse(plan,title,lineage.draftId),lineage,release:{...EMPTY_RELEASE_CHECKLIST}});
        })}>Create guided draft</button>
      </>}
      {tab==="reuse" && <>
        <p>Choose the source below. The destination is <strong>{entry.manifest.title||"your open draft"}</strong>. A copied section goes at the end of this course. It includes the lesson, questions, supporting practice, visuals and linked sources, not course-wide cases or capstones. Recheck slide locators and wording.</p>
        {selectOther}
        {section && other && <>
          <h4>{other.manifest.title}</h4>
          <label>Section to reuse<select value={index} onChange={e=>pick(+e.target.value)}>{other.content.modules.map((m,i)=><option value={i} key={m.id}>{i+1}. {m.title||"Untitled section"}</option>)}</select></label>
          <p>{section.outcome}</p>
          <button className="primary" onClick={()=>run(()=>{const result=reuse(entry,other,section);onEdit(result,result.content.modules.at(-1)!.id);})}>Copy section into this course</button>
          <h4>Or copy one question to Section {active.number} · {active.title||"Untitled section"}</h4>
          <p>This adds an extra quiz question in Teach, not a required knowledge question. The new question opens for you to check.</p>
          {[...section.questions,...other.content.supplementaryQuestions.filter(q=>q.moduleId===section.id)].map(q=>
            <article key={q.id}>{q.prompt||"Untitled question"}<button className="secondary" onClick={()=>{
              const item=copyQuestion(q,active.id);
              onEdit({...entry,content:{...entry.content,supplementaryQuestions:[...entry.content.supplementaryQuestions,item]}},active.id,
                {area:"stages",targetId:"question-"+item.id+"-prompt",message:"Copied one question to Teach → Additional quiz questions in Section "+active.number+"."});
            }}>Add to question bank</button></article>)}
        </>}
      </>}
      {tab==="compare" && <><p>Select a saved version or open another trainer’s draft JSON to compare with <strong>{entry.manifest.title||"this draft"}</strong>. Comparison does not merge or replace anything.</p>{selectOther}{other && <Compare left={packageForExport(other)} right={packageForExport(entry)}/>}</>}
      {tab==="review" && <ReviewCopy entry={entry} rows={rows.filter(r=>r.id===id && r.reviewLog)} expected={expected} canWrite={canWrite} refresh={refresh} run={run}/>}
      {tab==="coach" && <Coach entry={entry} go={go}/>}
      {tab==="device" && (!blocker?<><p>Choose a width and text size, then try navigating with Tab. This simulation does not replace testing on real devices.</p>
        <div className="wt-fields"><label>Preview width<select value={width} onChange={e=>size(+e.target.value)}>{[320,390,768,1024,1440].map(w=><option key={w} value={w}>{w} px</option>)}</select></label>
        <label>Text size<select value={zoom} onChange={e=>scale(+e.target.value)}>{[100,150,200].map(n=><option key={n} value={n}>{n}%</option>)}</select></label></div>
        <div className="wt-preview" role="region" tabIndex={0} aria-label="Scrollable learner preview">
          <iframe title="Learner device preview" style={{width,height:620}} srcDoc={learnerHtml(entry,preview.current).replace("</head>","<style>html{font-size:"+zoom+"%!important}</style></head>")}/>
        </div>
      </>:<>
        <p>Full preview needs the required course content. You can still preview a finished section in Teach.</p>
        <p><strong>First thing to fix:</strong> {blocker.title}</p>
        <button className="primary" onClick={()=>go(blocker)}>Go to first issue</button>
      </>)}
      {tab==="facilitate" && <Facilitator entry={entry}/>}
      {tab==="outline" && <Outline entry={entry} activeId={active.id} onEdit={onEdit} go={go}/>}
      {tab==="replace" && <FindReplace entry={entry} activeId={active.id} onEdit={onEdit}/>}
      {tab==="import" && <BulkImport entry={entry} activeId={active.id} onEdit={onEdit}/>}
    </fieldset>
  </dialog>;
}
const stamp=(s:string)=>new Date(s).toLocaleString("en-AU");
const today=()=>new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
