import {useMemo, useState} from "react";
import type {TrainingPackage} from "../src/package-model";
import {refreshLinks} from "./links";
import {moved} from "./reuse";
import {evaluateCourse, type AuthoringIssue} from "./quality";

export type EditDestination={area:"stages"|"supports";targetId:string;message:string};
export type ToolProps={
  entry:TrainingPackage;
  onEdit:(next:TrainingPackage,id:string,destination?:EditDestination)=>void;
  activeId:string;
};

export function Outline({entry,onEdit,go}:ToolProps & {go:(issue:AuthoringIssue)=>void}){
  const [order,arrange]=useState(entry.content.modules);
  const issues=useMemo(()=>evaluateCourse(entry).filter(i=>i.severity==="error"),[entry]);
  const changed=order.some((m,i)=>entry.content.modules[i].id!==m.id);
  return <>
    <p>{order.length>1?"Use Move section to change the order, then choose Apply new order. Check any section numbers written into lessons afterwards.":"This course has one section. Add another in Teach to change the order."}</p>
    {changed && <div className="wt-actions" data-discard="Discard the proposed section order? Cancel to go back and apply it.">
      <button className="primary" onClick={()=>onEdit(refreshLinks({...entry,content:{...entry.content,modules:order}}),order[0].id)}>Apply new order</button>
      <button className="secondary" onClick={()=>arrange(entry.content.modules)}>Discard order</button>
    </div>}
    {order.map((m,i)=>{
      const errors=issues.filter(issue=>issue.stageId===m.id);
      const links={stageId:m.id,detail:"Open the section editor.",severity:"note" as const,id:"outline",title:m.title||m.id};
      return <article key={m.id}>
        <strong>{i+1}. {m.title||"Untitled section"}</strong>
        <p>{m.outcome||"Add a learning outcome."}</p>
        <p>{errors.length?errors.length+(errors.length===1?" section issue":" section issues"):"No section blockers"} · {m.sections.length} lesson parts · {m.questions.length} knowledge questions</p>
        <div className="wt-actions">
          <button className="secondary" disabled={changed} onClick={()=>go({...links,area:"stages",targetId:"stage-"+m.id+"-title"})}>Edit section {i+1}</button>
          <button className="secondary" disabled={changed} onClick={()=>go({...links,area:"supports"})}>Reinforce section {i+1}</button>
          {!!errors.length&&<button className="help-link" disabled={changed} onClick={()=>go(errors[0])}>{errors[0].title}</button>}
        </div>
        {order.length>1&&<label>Move section {i+1} to
          <select value={i} onChange={e=>arrange(moved(order,i,+e.target.value))}>
            {order.map((other,k)=><option key={other.id} value={k}>{k+1}. {other.title||other.id}</option>)}
          </select>
        </label>}
      </article>;
    })}
  </>;
}

// Only authored prose. Never rewrite identifiers, links, derived banks, approval
// evidence, source records or the bytes and extracted text of an original deck.
const prose=new Set(("title subtitle summary arc outcome coreIdea heading body bullets example head rows caption prompt options rationale optionNotes context instruction prompts modelAnswer criteria front back term definition good usual tell note checks detail short brief twist decision tempting artefact insight closing intro body2 here why situation question choice result debrief consequence next text").split(" "));
type Hit={path:string; before:string; after:string};
function replaceText(source:TrainingPackage,term:string,change:string,checked?:Set<string>){
  const hits:Hit[]=[];
  let total=0;
  const pattern=new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"),"giu");
  function visit(value:unknown,path:string,field:string):unknown{
    if (typeof value==="string" && prose.has(field) && !/https?:\/\//i.test(value)){
      if (total>=3000000 || value.length > 100_000 || value.length * Math.max(1,change.length) > 2_000_000) return value;
      const after=value.replace(pattern,()=>change);
      if(after!==value){total+=after.length;hits.push({path,before:value,after});}
      return checked?.has(path)?after:value;
    }
    if(Array.isArray(value))return value.map((v,i)=>visit(v,path+" "+(i+1),field));
    if(value && typeof value==="object"){
      return Object.fromEntries(Object.entries(value).map(([key,v])=>{
        if(["practiceQuestions","sources","assets","slides","sourceReferences","sourceContext","qualityProfile","sourceIds","sourceAuthor","meta"].includes(key) ||
          (field==="caseStudies"&&key==="outcome"))return [key,v];
        const name=key==="modules"?"Section":key==="sections"?"Part":key.replace(/([A-Z])/g," $1").toLowerCase();
        return [key,visit(v,path?path+" / "+name:name,key)];
      }));
    }
    return value;
  }
  const entry=visit(source,"","") as TrainingPackage;
  return {hits,entry};
}

export function FindReplace({entry,onEdit,activeId}:ToolProps){
  const [term,find]=useState("");
  const [value,replace]=useState("");
  const [selected,select]=useState(new Set<string>());
  const [count,show]=useState(20);
  const hits=useMemo(()=>term.trim()?replaceText(entry,term,value).hits:[],[entry,term,value]);
  function reset(){select(new Set());show(20);}
  return <>
    <p>Enter the old and new wording, then tick the fields to change. Matching ignores case and includes parts of words. Source records, slides, links and fields containing web addresses are excluded. Very large text fields may be skipped.</p>
    <div className="wt-fields">
      <label>Find text<input value={term} maxLength={150} onChange={e=>{reset();find(e.target.value);}}/></label>
      <label>Replace with<input value={value} maxLength={250} onChange={e=>{reset();replace(e.target.value);}}/></label>
    </div>
    {term.trim() && <>
      <p role="status" data-discard={selected.size?"Discard the selected replacements? No course text has changed.":undefined}>{hits.length?hits.length+(hits.length===1?" field":" fields")+" would change · "+selected.size+" selected.":"No changes found. Check the spelling or choose different replacement text."} {hits.length>0&&value===""?"An empty replacement removes the matched text.":""}</p>
      {hits.length>0&&<div className="wt-actions">
        <button className="secondary" onClick={()=>select(new Set(selected.size===hits.length?[]:hits.map(h=>h.path)))}>{selected.size===hits.length?"Clear selection":"Select all "+hits.length+(hits.length===1?" match":" matches")}</button>
        <button className="primary" disabled={!selected.size} onClick={()=>{
          if(confirm((value===""?"Remove the matched text from ":"Change ")+selected.size+(selected.size===1?" field?":" fields?")+" This clears release confirmations. Check meaning and answers afterwards.")){
            onEdit(replaceText(entry,term,value,selected).entry,activeId);
          }
        }}>Replace selected</button>
      </div>}
      {hits.slice(0,count).map(h=><article key={h.path}>
        <label className="tool-tick"><input type="checkbox" checked={selected.has(h.path)} onChange={e=>{
          const next=new Set(selected);if(e.target.checked) next.add(h.path);else next.delete(h.path);select(next);
        }}/>{h.path}</label>
        <p>Before: {h.before}</p><p>After: {h.after || "(empty)"}</p>
      </article>)}
      {count<hits.length&&<button className="secondary" onClick={()=>show(count+20)}>Show more matches</button>}
    </>}
  </>;
}
