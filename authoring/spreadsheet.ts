import {uniqueKey} from "./reuse";
import type {FlashcardKind, TrainingPackage} from "../src/package-model";

export const headings={
  Questions:["Question","A","B","C","D","Correct","Rationale","Feedback A","Feedback B","Feedback C","Feedback D"],
  Glossary:["Term","Definition","Origin"],
  Cards:["Kind","Front","Back"],
};
export type Kind=keyof typeof headings;
export const examples:Record<Kind,string[][]>={
  Questions:[[
    "A request is still open at shift change. What should you record?",
    "Only the request number","The next action, owner and due time","Every message in the thread","Only the date it arrived",
    "B","The incoming team needs to know what to do, who will act and when.",
    "The number helps locate the request but does not explain the next step.","",
    "The thread gives context but may bury the decision.","The arrival date does not tell the team when to act.",
  ]],
  Glossary:[["Handover","A transfer of responsibility for unfinished work.","Team handover guide, section 2"]],
  Cards:[
    ["definition","What is a handover?","A transfer of responsibility for unfinished work."],
    ["application","What should you record before leaving an open request?","The next action, owner and due time."],
    ["discrimination","How does a handover differ from a status update?","A handover transfers responsibility. A status update reports progress."],
  ],
};
export const locations={
  Questions:"Teach → Knowledge questions",
  Glossary:"Reinforce → Glossary",
  Cards:"Reinforce → Review cards",
};
type Row={number:number; cells:string[]};

// Count spreadsheet rows, not physical lines: quoted line breaks are part of a cell.
function parse(raw:string,kind:Kind){
  const text=raw.replace(/^\uFEFF/,"").replace(/\r\n?/g,"\n");
  if(text.length>500000) throw Error("Import up to 500,000 characters at once.");
  if(text.includes("\0"))throw Error("Use CSV UTF-8 or copy the cells directly from your spreadsheet.");
  const first=text.split("\n",1)[0];
  const sep=first.includes("\t")?"\t":first.includes(";")&&!first.includes(",")?";":",";
  const rows:Row[]=[];
  let field="",row:string[]=[],quoted=false,closed=false,number=1;
  for(let i=0;i<=text.length;i++){
    const c=text[i]??"\n";
    if(quoted){
      if(c!=='"')field+=c;
      else if(text[i+1]==='"'){field+='"';i++;}
      else {quoted=false;closed=true;}
    } else if(c===sep||c==="\n"){
      row.push(field.trim());field="";closed=false;
      if(c==="\n"){
        if(row.some(Boolean))rows.push({number,cells:row});
        number++;row=[];
      }
    } else if(c==='"'&&!field&&!closed) quoted=true;
    else if(closed||c==='"')throw Error("Row "+number+": check the quotation marks. In Excel, copy the cells including the header row.");
    else field+=c;
  }
  if(quoted)throw Error("Row "+number+": close the quoted cell or copy the cells directly from your spreadsheet.");
  const columns=rows.shift()?.cells??[];
  const matches=(type:Kind)=>columns.length===headings[type].length&&columns.every((v,i)=>v.toLowerCase()===headings[type][i].toLowerCase());
  if(!matches(kind)){
    const other=(Object.keys(headings) as Kind[]).find(matches);
    if(other)throw Error("These headings are for "+other+". Select "+other+" in Spreadsheet content above. Your rows will stay here.");
    throw Error("Include the "+kind+" headings as the first row, in this order: "+headings[kind].join(", ")+".");
  }
  if(!rows.length||rows.length>200)throw Error("Include 1 to 200 data rows below the headings. You supplied "+rows.length+".");
  return rows;
}

const normalise=(s:string)=>s.trim().replace(/\s+/g," ").toLowerCase();

export function prepare(entry:TrainingPackage,id:string,kind:Kind,raw:string){
  const rows=parse(raw,kind);
  const c=entry.content;
  const stage=c.modules.find(m=>m.id===id);
  if(!stage)throw Error("Select the section that should receive these rows.");
  const questions=[...stage.questions],glossary=[...c.glossary],flashcards=[...c.flashcards];
  const existing=kind==="Questions"?[...c.modules.flatMap(m=>[...m.questions,...m.scenarios]),...c.supplementaryQuestions,...c.diagnosticQuestions].map(q=>q.prompt):
    kind==="Glossary"?glossary.map(g=>g.term):flashcards.map(f=>f.front);
  const seen=new Map(existing.map(s=>[normalise(s),0]));
  const errors:string[]=[];
  let firstTarget="", filled=0;
  for(const {cells,number} of rows){
    const issue=(msg:string)=>errors.push("Row "+number+": "+msg);
    if(cells.length!==headings[kind].length){
      issue("Expected "+headings[kind].length+" columns, found "+cells.length+". Include empty cells, even the last one.");
      continue;
    }
    const key=normalise(cells[kind==="Cards"?1:0]);
    if(!key){issue("Enter a value in "+headings[kind][kind==="Cards"?1:0]+".");continue;}
    if(seen.has(key)){
      const earlier=seen.get(key);
      issue(earlier?"Remove the duplicate of row "+earlier+".":"Remove the duplicate. This term or prompt already exists in the course.");
      continue;
    }
    seen.set(key,number);
    if(kind==="Questions"){
      const [prompt,a,b,cc,d,correct,rationale,...optionNotes]=cells;
      const options=[a,b,cc,d],answer="ABCD".indexOf(correct.toUpperCase());
      if(correct.length!==1||answer<0){issue("Use a single letter A, B, C or D in Correct.");continue;}
      if(!options.every(Boolean)||new Set(options.map(normalise)).size!==4){issue("Fill A to D with four different options.");continue;}
      if(optionNotes[answer]){issue("Leave the correct option’s feedback blank (Feedback "+correct.toUpperCase()+"). Explain it in Rationale instead.");continue;}
      const missing=optionNotes.flatMap((note,j)=>!note&&j!==answer?["Feedback "+"ABCD"[j]]:[]);
      if(!rationale)missing.unshift("Rationale");
      if(missing.length){issue("Complete "+missing.join(", ")+".");continue;}
      const index=questions.findIndex(q=>q.answer===0&&!q.prompt&&!q.rationale&&!q.options.some(Boolean)&&!q.optionNotes?.some(Boolean));
      if(index>=0)filled++;
      const questionId=questions[index]?.id??uniqueKey("question");
      questions[index<0?questions.length:index]={id:questionId,moduleId:id,prompt,options,answer,rationale,optionNotes};
      firstTarget||="question-"+questionId+"-prompt";
    }else if(kind==="Glossary"){
      const [term,definition,origin]=cells;
      if(!definition||!origin){issue("Complete Definition and Origin. Origin is where the term came from.");continue;}
      // The untouched starter entry has the default origin "Course", not an empty string.
      const index=glossary.findIndex(g=>g.moduleId===id&&!g.term&&!g.definition&&(!g.origin||g.origin==="Course"));
      if(index>=0)filled++;
      const dest=index<0?glossary.length:index;
      glossary[dest]={term,definition,origin,moduleId:id};
      if(!firstTarget)firstTarget="support-"+id+"-glossary-"+glossary.slice(0,dest).filter(g=>g.moduleId===id).length+"-term";
    }else{
      const [type,front,back]=cells;
      const k=type.toLowerCase() as FlashcardKind;
      if(!["definition","application","discrimination"].includes(k)){issue("In Kind, use definition, application or discrimination.");continue;}
      if(!back){issue("Add the answer in Back.");continue;}
      const index=flashcards.findIndex(f=>f.kind===k&&f.moduleId===id&&!f.front&&!f.back);
      if(index>=0)filled++;
      const cardId=flashcards[index]?.id??uniqueKey("card");
      flashcards[index<0?flashcards.length:index]={id:cardId,moduleId:id,kind:k,front,back};
      firstTarget||="support-"+cardId+"-prompt";
    }
  }
  if(errors.length)return {errors};
  const modules=c.modules.map(m=>m===stage?{...stage,questions}:m);
  return {next:{...entry,content:{...c,modules,glossary,flashcards}},rows,firstTarget,filled};
}
