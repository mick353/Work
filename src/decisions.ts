export type FollowUp={choice:string; consequence:string};
export type DecisionPath={choice:string;result:string;next:string;options:FollowUp[]};
export type Simulation={situation:string;question:string;paths:DecisionPath[];debrief:string};
export function emptySimulation():Simulation{
  return {situation:"",question:"",debrief:"",paths:[0,1].map(()=>({choice:"",result:"",next:"",options:[0,1].map(()=>({choice:"",consequence:""}))}))};
}
export function simulationIssue(value:Simulation,allowDraft=false):string{
  const text=(s:unknown)=>typeof s==="string"&&(allowDraft||s.trim().length>0);
  const choices=(arr:{choice:string}[])=>Array.isArray(arr)&&arr.length>=2&&arr.length<=3&&arr.every(a=>text(a?.choice))&&
    (allowDraft||new Set(arr.map(a=>a.choice.trim().toLowerCase())).size===arr.length);
  if(!value||![value.situation,value.question,value.debrief].every(text))return "Include a situation, opening question and debrief.";
  if(!choices(value.paths))return "Give two or three distinct opening choices.";
  for(const [i,p] of value.paths.entries()){
    if(!text(p.result)||!text(p.next)||!choices(p.options)||p.options.some(o=>!text(o.consequence)))return "Complete route "+(i+1)+": a consequence, follow-up question and two or three distinct options with outcomes.";
  }
  return "";
}
