import {useReducer, type SetStateAction} from "react";
import type {TrainingPackage} from "../src/package-model";
import type {WorkshopPage} from "./help-content";
import type {AuthoringIssue} from "./quality";

type Snapshot = {entry: TrainingPackage; section: string};
type Timeline = {
  entry: TrainingPackage; past: Snapshot[]; future: Snapshot[];
  group?: Element; time: number;
};
type Action =
  | {kind:"edit"; change:SetStateAction<TrainingPackage>; section:string; group?: Element; time:number}
  | {kind:"reset"; entry:TrainingPackage}
  | {kind:"undo"|"redo"; section:string};

function history(state:Timeline, action:Action):Timeline {
  if (action.kind==="reset") return {entry:action.entry,past:[],future:[],time:0};
  const current = {entry:state.entry,section:action.section};
  if (action.kind==="edit") {
    const entry=typeof action.change==="function"?action.change(state.entry):action.change;
    if (entry===state.entry) return state;
    const grouped=action.group && action.group===state.group && action.time-state.time<1000;
    // Keep references to immutable drafts. Never serialise a deck per keystroke.
    const past=grouped?state.past:[...state.past.slice(-24),current];
    return {entry,past,future:[],group:action.group,time:action.time};
  }
  const undo=action.kind==="undo";
  const target=(undo?state.past:state.future).at(-1);
  if (!target) return state;
  return {entry:target.entry, time:0,
    past:undo?state.past.slice(0,-1):[...state.past,current],
    future:undo?[...state.future,current]:state.future.slice(0,-1)};
}

export function useEditingHistory(initial:TrainingPackage) {
  const [state,dispatch]=useReducer(history,{entry:initial,past:[],future:[],time:0});
  return {
    entry:state.entry,
    replaceEntry:(entry:TrainingPackage)=>dispatch({kind:"reset",entry}),
    edit(change:SetStateAction<TrainingPackage>,section:string){
      const field=document.activeElement;
      const group=field?.matches("textarea,input:not([type]),input[type=text],input[type=url]")?field:undefined;
      dispatch({kind:"edit",change,section,group,time:Date.now()});
    },
    undo:state.past.at(-1), redo:state.future.at(-1),
    move:(kind:"undo"|"redo",section:string)=>dispatch({kind,section}),
  };
}

const bookmarkKey=(id:string)=>"workshop-place:"+id;
const areas = ["setup","stages","supports","advanced","media","review"];
export function rememberField(id:string, area:WorkshopPage, active:string, el:HTMLElement) {
  if (area==="instructions" || !el.matches("input:not([type=file]),textarea,select")) return;
  const stageId=area==="stages"||area==="supports"?active:undefined;
  const field=el.id || el.closest<HTMLElement>("[id]")?.id;
  const targetId=field==="studio-main"?undefined:field;
  try {
    localStorage.setItem(bookmarkKey(id),JSON.stringify({area,stageId,targetId,
      label:el.getAttribute("aria-label")||el.closest("label")?.querySelector("span")?.textContent}));
  } catch { /* A lost convenience must never prevent drafting. */ }
}

export function lastField(id:string,entry:TrainingPackage):AuthoringIssue | undefined {
  try {
    const row=JSON.parse(localStorage.getItem(bookmarkKey(id))||"null");
    if(!row || !areas.includes(row.area)) return;
    const m=entry.content.modules.find(m=>m.id===row.stageId);
    if(row.stageId && !m) return;
    const field = typeof row.targetId==="string"? row.targetId:undefined;
    const part=m && field?.startsWith("stage-"+m.id+"-section-") ?
      Number(field.slice(("stage-"+m.id+"-section-").length).split("-")[0]) : NaN;
    const label=typeof row.label==="string"?row.label.slice(0,55):"";
    return {area:row.area,stageId:m?.id,targetId:field, severity:"note", id:"return",
      title:[m&&"Section "+m.number, Number.isInteger(part)&&"Lesson part "+(part+1),label].filter(Boolean).join(" · "),
      detail:"Last editing position in this browser."};
  } catch { return; }
}

export function suggestedIssue(issues:AuthoringIssue[], section:string,view:WorkshopPage) {
  const errors=issues.filter(i=>i.severity==="error");
  const local=errors.filter(i=>i.stageId===section);
  return errors.find(i=>i.area==="setup") ??
    (["stages","supports"].includes(view)?local.find(i=>i.area===view)??local[0]:undefined) ??
    errors.find(i=>i.area===view && i.targetId) ?? errors.find(i=>i.targetId) ?? errors[0];
}
