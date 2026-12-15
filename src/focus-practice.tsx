import {useState} from "react";
import {diagnosticQuestions,practiceQuestions,supplementaryQuestions,findModule} from "./content";
import type {PracticeQuestion} from "./package-model";
import {QuestionCard} from "./components";
import type {ItemStatMap,ProgressMap} from "./state";
import {shuffle} from "./lib";

export function focusSet(stats:ItemStatMap,progress:ProgressMap){
  const bank=new Map<string,PracticeQuestion>();
  for(const q of [...practiceQuestions,...supplementaryQuestions,...diagnosticQuestions])bank.set(q.id,q);
  const rank=(q:PracticeQuestion)=>{
    const s=stats[q.id];
    const p=progress[q.moduleId];
    if(p?.scenarioAttempts?.[q.id] && !p.scenariosCorrect.includes(q.id)) return 5;
    if(!s) return 0;
    if(s.lastCorrect===false&&s.confidence==="sure") return 6;
    if(s.lastCorrect===false) return 4;
    if(s.confidence==="unsure")return 3;
    return s.seen>s.correct ? s.lastCorrect===true?1:2 : 0;
  };
  const pool=Array.from(bank.values());
  const first=shuffle(pool).filter(rank).sort((a,b)=>rank(b)-rank(a)).slice(0,3);
  const set=new Set(first);
  for(const q of first){
    const other=shuffle(pool).find(t=>t.moduleId===q.moduleId&&!set.has(t)&&!diagnosticQuestions.includes(t));
    if(other)set.add(other);
  }
  return [...set].slice(0,5);
}
export function FocusPractice({stats,progress,salt}:{stats:ItemStatMap;progress:ProgressMap;salt:string}){
  const [set,start]=useState<PracticeQuestion[]>([]);
  const [i,go]=useState(0);
  const [answers,answer]=useState<number[]>([]);
  const item=set[i];
  const build=()=>{start(focusSet(stats,progress));go(0);answer([]);};
  if(!set.length && !focusSet(stats,progress).length)return null;
  return <section className="personal no-print">
    <h2>Focused practice</h2><p>Up to five questions from your misses, uncertain answers and related sections. This optional rehearsal does not change scores or mastery.</p>
    {!set.length?<button className="secondary" onClick={build}>Practise my gaps</button>:item?
      <div key={item.id}><strong>{findModule(item.moduleId)?.title}</strong>
        <QuestionCard question={item} context={item.context} number={i+1} total={set.length} salt={salt} selected={answers[i]??null} submitted={answers[i]!==undefined} onSelect={v=>answer([...answers,v])}/>
        {answers[i]!==undefined&&<button className="primary" onClick={()=>go(i+1)}>{i===set.length-1?"Finish rehearsal":"Next practice question"}</button>}
      </div>:<><p role="status">You answered {set.filter((q,i)=>q.answer===answers[i]).length} of {set.length} correctly in this rehearsal. Retry a section check to record your progress.</p>
        <button className="secondary" onClick={build}>Practise again</button></>}
    {set.length>0&&<button className="text-button" onClick={()=>start([])}>Close practice</button>}
  </section>;
}
