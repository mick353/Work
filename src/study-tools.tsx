import {useState,useMemo,useContext} from "react";
import {BookOpen} from "lucide-react";
import {JournalContext} from "./journal";
import {supplementaryQuestions,diagnosticQuestions,flashcards,manifest,modules,practiceQuestions} from "./content";
import {downloadFile,readStored,writeStored} from "./lib";
import type {ReviewMap,ItemStatMap} from "./state";
import type {PracticeQuestion} from "./package-model";

type Reading={size:string;measure:string;spacing:boolean};
const standard:Reading={size:"default",measure:"default",spacing:false};
function apply(value:Reading){
  const d=document.documentElement.dataset;
  d.lessonSize=value.size;d.measure=value.measure;d.spaced=String(value.spacing);
}
function readReading(){
  const r=readStored<Reading>("reading-style",standard);
  const value={
    size:["large","extra"].includes(r?.size)?r.size:"default",
    measure:["narrow","wide"].includes(r?.measure)?r.measure:"default",
    spacing:r?.spacing===true,
  };
  return value;
}
export function initialiseReading(){apply(readReading());}
export function ReadingPreferences(){
  const [value,set]=useState(readReading);
  function change(patch:Partial<Reading>){
    const next={...value,...patch};
    set(next);apply(next);writeStored("reading-style",next);
  }
  return <section className="settings-block">
    <BookOpen size={24} aria-hidden="true"/>
    <div>
      <h2>Lesson reading preferences</h2>
      <p>Applies to lesson text across courses in this browser. On small screens, the available width limits how long lines can be.</p>
      <div className="study-controls">
        <label>Text size<select value={value.size} onChange={e=>change({size:e.target.value})}>
          <option value="default">Standard</option><option value="large">Large</option><option value="extra">Extra large</option>
        </select></label>
        <label>Line length<select value={value.measure} onChange={e=>change({measure:e.target.value})}>
          <option value="default">Standard</option><option value="narrow">Shorter</option><option value="wide">Wider</option>
        </select></label>
        <label><input type="checkbox" checked={value.spacing} onChange={e=>change({spacing:e.target.checked})}/>Extra line spacing</label>
      </div>
      <p className="reading-sample">A short example of your lesson text. Choose the size and spacing that feel comfortable for a longer read.</p>
      <button className="secondary" onClick={()=>change(standard)}>Reset reading preferences</button>
    </div>
  </section>;
}

function Reminder({reviews}:{reviews:ReviewMap}){
  const [time,set]=useState(()=>{
    const date=new Date();
    date.setDate(date.getDate()+1);date.setHours(9,0,0,0);
    const first=flashcards.map(f=>reviews[f.id]?.due).filter(d=>Number.isFinite(d)&&d<253402300799999&&d>Date.now()+60000).sort((a,b)=>a-b)[0];
    if(first)date.setTime(first);
    return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16);
  });
  const [message,say]=useState("");
  function save(){
    const start=new Date(time);
    const now=new Date();
    if(!Number.isFinite(start.getTime())||start<=now||start.getFullYear()>9999)return say("Choose a date and time in the future.");
    const utc=(d:Date)=>d.toISOString().replace(/[-:]/g,"").slice(0,15)+"Z";
    const lines=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Product Practice//Study//EN",
      "BEGIN:VEVENT","UID:"+crypto.randomUUID()+"@product-practice.local","DTSTAMP:"+utc(now),
      "DTSTART:"+utc(start),"DTEND:"+utc(new Date(start.getTime()+600000)),
      "SUMMARY:Optional learning review","DESCRIPTION:Open your course and revisit a difficult idea.",
      "BEGIN:VALARM","TRIGGER:-PT5M","ACTION:DISPLAY","DESCRIPTION:Optional learning review","END:VALARM",
      "END:VEVENT","END:VCALENDAR",""];
    downloadFile("learning-review-"+Date.now()+".ics",lines.join("\r\n"),"text/calendar;charset=utf-8");
    say("Open the downloaded file in your calendar and save the event. Check your calendar’s alert settings.");
  }
  return <details className="study-extra no-print">
    <summary>Plan a 10-minute review</summary>
    <p>Optional, not a deadline. Choose a local time, then import the file into your calendar. No course name, scores or notes are included. The event will not update automatically.</p>
    <div className="study-controls">
      <label>Review time<input type="datetime-local" value={time} onChange={e=>{set(e.target.value);say("");}}/></label>
      <button className="secondary" onClick={save}>Download calendar reminder</button>
    </div>
    <p role="status">{message}</p>
  </details>;
}

export function StudyTools({stats,reviews}:{stats:ItemStatMap;reviews:ReviewMap}){
  const {journal}=useContext(JournalContext);
  const [include,allow]=useState(false);
  const [section,choose]=useState("");
  const pack=useMemo(()=>{
    const bank=new Map<string,PracticeQuestion>();
    for(const q of [...practiceQuestions,...supplementaryQuestions,...diagnosticQuestions]){
      const stat=stats[q.id];
      if(stat?.seen>0 && stat.correct<stat.seen)bank.set(q.id,q);
    }
    const prompts:string[]=[],answers:string[]=[];
    let index=0;
    for(const m of modules){
      if(section&&m.id!==section)continue;
      const notes=include?Object.values(journal.notes??{}).filter(n=>n.section===m.id&&(n.text||n.quote||n.mark)):[];
      const questions=[...bank.values()].filter(q=>q.moduleId===m.id);
      if(!questions.length&&!notes.length)continue;
      prompts.push("Section "+m.number+": "+m.title);
      for(const q of questions){
        index++;
        prompts.push([index+". "+(q.context?q.context+"\n":"")+q.prompt,...q.options.map((o,i)=>String.fromCharCode(65+i)+". "+o)].join("\n"));
        answers.push(index+". "+q.options[q.answer]+"\n"+q.rationale);
      }
      for(const n of notes)prompts.push([n.heading,n.quote,n.text].filter(Boolean).join("\n"));
    }
    return prompts.length?[manifest.title+" · Revision",...prompts,...(answers.length?["Answers and explanations",...answers]:[])].join("\n\n"):"";
  },[stats,section,include,journal.notes]);
  return <>
    <details className="study-extra no-print">
      <summary>Make a personal revision pack</summary>
      <p>Questions you missed at least once, including those you later got right. Try them before reading the answers at the end. This does not affect your scores.</p>
      <div className="study-controls">
        <label>Revision scope<select value={section} onChange={e=>choose(e.target.value)}>
          <option value="">Whole course</option>{modules.map(m=><option key={m.id} value={m.id}>{m.number}. {m.title}</option>)}
        </select></label>
        <label><input type="checkbox" checked={include} onChange={e=>allow(e.target.checked)}/>Include personal notes, highlights and bookmarks</label>
      </div>
      {include&&<p>Check the preview for private information before sharing.</p>}
      {pack?<><pre className="pack-text" tabIndex={0} role="region" aria-label="Revision pack preview">{pack}</pre>
        <button className="secondary" onClick={()=>downloadFile(manifest.id+"-revision-"+Date.now()+".txt",pack,"text/plain;charset=utf-8")}>Download revision pack</button></>:
        <p>No missed questions or selected notes here yet.</p>}
    </details>
    <Reminder reviews={reviews}/>
  </>;
}
