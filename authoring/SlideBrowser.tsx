import {useState} from "react";
import type {TrainingPackage,Slide} from "../src/package-model";
import {parseSlideReference} from "./links";

export function SlideBrowser({entry,change,open}:{entry:TrainingPackage;change:(slides:Slide[])=>void;open:(index:number)=>void}){
  const c=entry.content;
  const [query,find]=useState("");
  const [filter,scope]=useState("");
  const [limit,show]=useState(18);
  const [selection,select]=useState(new Set<number>());
  const [section,set]=useState("");
  const cites=new Map<number,Set<string>>();
  function note(numbers:number[],label:string){
    for(const n of numbers){
      if(!cites.has(n))cites.set(n,new Set());
      cites.get(n)!.add(label);
    }
  }
  for(const m of c.modules)m.sections.forEach((part,i)=>note(part.sourceReferences?.flatMap(r=>r.slideNumbers??[])??[],"Section "+m.number+", part "+(i+1)));
  c.fieldGuide.forEach((g,i)=>note([...parseSlideReference(g.slides),...g.sourceReferences?.flatMap(r=>r.slideNumbers??[])??[]],"Field guide "+(i+1)));
  c.divergences.forEach((d,i)=>note(parseSlideReference(d.slides),"Course addition "+(i+1)));
  const filtered=c.slides.filter(s=>(!filter||(filter===":unused"?!cites.has(s.n):s.stage===filter))&&
    (s.n.toString()===query.trim() || (s.title+" "+s.text).toLowerCase().includes(query.trim().toLowerCase())));
  const options=c.modules.map(m=><option key={m.id} value={m.id}>{m.number}. {m.title||m.id}</option>);
  const selected=filtered.filter(s=>selection.has(s.n));
  return <details className="slide-browser">
    <summary>Browse and assign slides</summary>
    <p>Assignment groups slides by section. It does not add or remove citations in the lessons. Only matching slides are selected. Changing a filter clears the selection.</p>
    <div className="form-grid">
      <label className="field">Find a slide by number or text<input type="search" value={query} onChange={e=>{select(new Set());find(e.target.value);show(18);}}/></label>
      <label className="field">Show slides<select value={filter} onChange={e=>{select(new Set());scope(e.target.value);show(18);}}>
        <option value="">All slides</option><option value=":unused">Not cited in lessons, guide or additions</option>{options}</select></label>
    </div>
    <div className="wt-actions">
      <button className="secondary" onClick={()=>select(new Set(filtered.map(s=>s.n)))}>Select all {filtered.length} matches</button>
      <button className="secondary" onClick={()=>select(new Set())}>Clear selection</button>
      <label className="field">Assign slides to<select value={section} onChange={e=>set(e.target.value)}><option value="">Choose section</option>{options}</select></label>
      <button className="primary" disabled={!section||!selected.length} onClick={()=>{
        change(c.slides.map(s=>selection.has(s.n)?{...s,stage:section}:s));select(new Set());
      }}>Assign {selected.length} selected</button>
    </div>
    <div className="slide-thumbs">{filtered.slice(0,limit).map(s=>{
      const asset=c.assets?.find(a=>a.id===s.assetId);
      return <article key={s.n}>
        {asset&&<img loading="lazy" alt="" src={asset.dataUrl}/>}
        <label className="tool-tick"><input type="checkbox" checked={selection.has(s.n)} onChange={e=>{
          const next=new Set(selection);
          if(e.target.checked)next.add(s.n);else next.delete(s.n);select(next);
        }}/>Slide {s.n}: {s.title}</label>
        <p>Assigned to Section {c.modules.find(m=>m.id===s.stage)?.number} · {[...cites.get(s.n)??[]].join("; ")||"Not cited"}</p>
        <button className="secondary" onClick={()=>open(c.slides.indexOf(s))}>Edit slide {s.n}</button>
      </article>;
    })}</div>
    {filtered.length>limit&&<button className="secondary" onClick={()=>show(limit+18)}>Show more matches</button>}
  </details>;
}
