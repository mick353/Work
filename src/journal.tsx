import {createContext, useContext, useEffect, useRef, useState, type Dispatch, type SetStateAction} from "react";
import {capstoneBriefs,capstoneSteps,glossary,manifest,modules} from "./content";
import {downloadFile,hashString,scrollToSection,type View} from "./lib";
import {masteryState,type ProgressMap,type TextMap} from "./state";
import type {Module} from "./package-model";

type Note={section:string;part:number;heading:string;mark?:boolean;text?:string;quote?:string;paragraph?:number;offset?:number};
export type Journal={notes?:Record<string,Note>;action?:string;evidence?:string;when?:string;
  place?:{id:string;part:number;version:string;heading:string}};
export function cleanJournal(input:unknown):Journal {
  const j=input as Journal;
  const text=(v?:string)=>typeof v==="string"?v:"";
  const notes:Record<string,Note>={};
  for(const [key,n] of Object.entries(j?.notes??{})){
    if(!key.startsWith("note:")||!n || !Number.isInteger(n.part) || !text(n.section)) continue;
    notes[key]={section:n.section,part:n.part,heading:text(n.heading),text:text(n.text),mark:n.mark===true,
      quote:text(n.quote),paragraph:Number(n.paragraph),offset:Number(n.offset)};
  }
  const p=j?.place;
  return {action:text(j?.action),evidence:text(j?.evidence),when:text(j?.when),notes,
    place:p && typeof p.id==="string" && typeof p.heading==="string" && Number.isInteger(p.part) && typeof p.version==="string" ? p:undefined};
}
export const JournalContext=createContext<{journal:Journal;set:Dispatch<SetStateAction<Journal>>}>({journal:{},set:()=>{}});
let destination="";
const anchor=(id:string,i:number)=>"s-"+id+"-"+(i+1);
export function openPart(id:string,i:number,navigate:(view:View)=>void){
  destination=anchor(id,i);
  navigate(`module:${id}`);
}
export function useReadingPlace(m:Module,active:string){
  const {journal,set}=useContext(JournalContext);
  const [previous]=useState(()=>journal.place);
  useEffect(()=>{
    if(!destination) return;
    const target=destination;destination="";
    const frame=requestAnimationFrame(()=>scrollToSection(target));
    return ()=>cancelAnimationFrame(frame);
  },[]);
  useEffect(()=>{
    const i=m.sections.findIndex((_,i)=>active===anchor(m.id,i));
    if(i<0) return;
    const timer=setTimeout(()=>set(j=>({...j,place:{id:m.id,version:manifest.version,part:i,heading:m.sections[i].heading}})),600);
    return ()=>clearTimeout(timer);
  },[m,active,set]);
  return previous?.id===m.id && previous.version===manifest.version && m.sections[previous.part]?.heading===previous.heading ? previous:undefined;
}
export function LessonNotes({m,index}:{m:Module;index:number}){
  const {journal,set}=useContext(JournalContext);
  const part=m.sections[index];
  const key="note:"+m.id+":"+index+":"+hashString(part.heading);
  const note=journal.notes?.[key]??{section:m.id,part:index,heading:part.heading};
  function write(update:Partial<Note>){
    set(j=>{
      const notes={...j.notes,[key]:{...note,...update}};
      if(!notes[key].text&&!notes[key].quote&&!notes[key].mark) delete notes[key];
      return {...j,notes};
    });
  }
  const root=useRef<HTMLDivElement>(null);
  const [range,select]=useState<Partial<Note>>();
  const paragraphs=part.body.split(/\n\s*\n/).map(p=>p.trim()).filter(Boolean);
  const terms=glossary.filter(t=>t.term.trim().length>1 && (" "+part.body.toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ")+" ").includes(" "+t.term.toLowerCase()+" "));
  const selected=()=>{
    const s=window.getSelection();
    if(!s?.rangeCount || s.isCollapsed) return;
    const r=s.getRangeAt(0);
    const p=Array.from(root.current?.querySelectorAll("p")??[]).find(p=>p.contains(r.startContainer)&&p.contains(r.endContainer));
    if(!p) return;
    const before=r.cloneRange();
    before.selectNodeContents(p);before.setEnd(r.startContainer,r.startOffset);
    select({quote:r.toString(),paragraph:Number(p.dataset.part),offset:before.toString().length});
  };
  return <>
    <div ref={root} onMouseUp={selected} onTouchEnd={selected} onKeyUp={selected}>
      {paragraphs.map((p,i)=>{
        const pos=note.offset??-1;
        const quote=note.quote;
        return <p data-part={i} key={i}>{i===note.paragraph && quote && pos>=0 && p.slice(pos,pos+quote.length)===quote?
          <>{p.slice(0,pos)}<mark>{quote}</mark>{p.slice(pos+quote.length)}</>:p}</p>;
      })}
    </div>
    <details className="personal lesson-tools no-print">
      <summary>Notes &amp; glossary{note.mark?" · Bookmarked":note.text||note.quote?" · Saved":""}</summary>
      <button type="button" className="secondary" aria-pressed={!!note.mark} onClick={()=>write({mark:!note.mark})}>{note.mark?"Remove bookmark":"Bookmark lesson part"}</button>
      <p>Select text in one paragraph above, then save a highlight. One highlight per part.</p>
      <button className="secondary" disabled={!range} onClick={()=>{if(range)write(range);select(undefined);}}>{note.quote?"Replace highlight":"Save highlight"}</button>
      {note.quote&&<button className="text-button" onClick={()=>write({quote:""})}>Clear highlight</button>}
      <label>Personal note<textarea rows={3} value={note.text??""} onChange={e=>write({text:e.target.value})}/></label>
      <small>Saved on this device when storage is available. Find your notebook in Results. Do not enter sensitive workplace information.</small>
      {terms.length>0&&<h3>Terms in this lesson</h3>}
      {terms.map((term,i)=><details key={i}><summary>{term.term}</summary><p>{term.definition}</p></details>)}
      {!terms.length&&<p>No exact term matches. See the full glossary in the Course menu.</p>}
    </details>
  </>;
}

export function Portfolio({progress,capstone,navigate}:{progress:ProgressMap;capstone:TextMap;navigate:(view:View)=>void}){
  const {journal:j,set}=useContext(JournalContext);
  const notes=Object.entries(j.notes??{});
  const [chosen,choose]=useState<string[]>(["Results"]);
  const options=["Results","Notes and highlights","Workplace plan","Assignments","Capstone"];
  const build=()=>{
    const out=[manifest.title+" · "+manifest.version,"Personal learning portfolio · "+new Date().toLocaleDateString("en-AU"),"Self-recorded, not independently assessed."];
    for(const section of options.filter(s=>chosen.includes(s))){
      out.push("\n"+section.toUpperCase());
      const start=out.length;
      if(section===options[0])for(const m of modules){
        const p=progress[m.id];
        out.push(m.number+". "+m.title+" · "+(masteryState(p,m.scenarios.length).mastered?"Demonstrated":"Not yet demonstrated")+" · Best check: "+(p?.attempts?p.quizScore+"%":"not taken")+" · Decisions: "+(p?.scenariosCorrect.length??0)+"/"+m.scenarios.length);
      }
      if(section===options[1])for(const [,n] of notes)out.push(n.heading,n.quote?"“"+n.quote+"”":"",n.text??"");
      if(section===options[2]&&j.action)out.push(j.action,j.when??"",j.evidence??"");
      if(section===options[3])for(const m of modules)progress[m.id]?.assignment.forEach((answer,i)=>{if(answer)out.push(m.title+" · "+(m.assignment.prompts[i]??""),answer);});
      if(section===options[4])for(const b of capstoneBriefs)for(const s of capstoneSteps){
        const value=capstone[b.id+":"+s.id];
        if(value)out.push(b.title+" · "+s.title,value);
      }
      if(start===out.length)out.push("No entries yet.");
    }
    return out.join("\n");
  };
  return <details className="personal no-print"><summary>My notebook &amp; portfolio · {notes.length} saved lesson parts</summary>
    {notes.map(([k,n])=>{
      const m=modules.find(m=>m.id===n.section);
      return <article key={k}><strong>{n.heading}</strong>{n.quote&&<blockquote>{n.quote}</blockquote>}<p>{n.text}</p>
        {m?.sections[n.part]?.heading===n.heading&&<button className="text-button" onClick={()=>openPart(n.section,n.part,navigate)}>Open lesson part</button>}
      </article>;
    })}
    <h3>Put it into practice</h3>
    <p>Keep your plan generic. Notes are local and included in your backup.</p>
    {(["action","when","evidence"] as const).map((key,i)=><label key={key}>{["What will I do differently?","When will I try it?","How will I know it helped?"][i]}
      <input value={j[key]??""} onChange={e=>{const value=e.target.value;set(s=>({...s,[key]:value}));}}/></label>)}
    <h3>Download my portfolio</h3><p>Choose what to include. Check for private information before sharing.</p>
    {options.map(o=><label key={o}><input type="checkbox" checked={chosen.includes(o)} onChange={e=>choose(e.target.checked?[...chosen,o]:chosen.filter(c=>c!==o))}/> {o}</label>)}
    <button className="secondary" disabled={!chosen.length} onClick={()=>downloadFile(manifest.id+"-portfolio-"+Date.now()+".txt",build(),"text/plain;charset=utf-8")}>Download selected work</button>
  </details>;
}
