import {useState,useRef,useEffect} from "react";
import type {Simulation} from "./decisions";

export function DecisionPractice({exercise:x}:{exercise:Simulation}){
  const [first,choose]=useState(-1);
  const [second,finish]=useState(-1);
  const p=x.paths[first];
  const box=useRef<HTMLHeadingElement>(null);
  const acted=useRef(false);
  useEffect(()=>{if(acted.current)box.current?.focus();},[first,second]);
  return <details className="personal decision-lab no-print">
    <summary>Try a decision simulation · optional</summary>
    <p>{x.situation}</p>
    {p&&<p><strong>You chose:</strong> {p.choice}<br/>{p.result}</p>}
    <h3 ref={box} tabIndex={-1}>{second>=0?"Your decision in context":p?p.next:x.question}</h3>
    {!p?x.paths.map((path,i)=><button key={i} className="secondary" onClick={()=>{acted.current=true;choose(i);}}>{path.choice}</button>):
      second<0?p.options.map((o,i)=><button key={i} className="secondary" onClick={()=>finish(i)}>{o.choice}</button>):
      <><strong>{p.options[second].choice}</strong><p>{p.options[second].consequence}</p><h4>Debrief</h4><p>{x.debrief}</p>
      <details><summary>Compare the other response</summary>{p.options.map((o,i)=>i!==second&&<p key={i}><strong>{o.choice}</strong> · {o.consequence}</p>)}</details></>}
    {p&&<button className="text-button" onClick={()=>{finish(-1);choose(-1);}}>Try another route</button>}
  </details>;
}
