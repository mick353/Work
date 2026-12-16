import {useMemo,useState} from "react";
import type {ToolProps} from "./EditingTools";
import {download} from "./downloads";
import {uniqueKey} from "./reuse";
import type {FlashcardKind, TrainingPackage} from "../src/package-model";

const headings={
  Questions:["Question","A","B","C","D","Correct","Rationale","Feedback A","Feedback B","Feedback C","Feedback D"],
  Glossary:["Term","Definition","Origin"],
  Cards:["Kind","Front","Back"],
};
type Kind=keyof typeof headings;

// Read quoted CSV (including embedded line breaks) or a tab-separated copy
// from a spreadsheet. Treat all values as text, never evaluate formulae.
function parse(raw:string,kind:Kind){
  const text=raw.replace(/^\uFEFF/,"").replace(/\r\n?/g,"\n").replace(/\n+$/,"");
  if(text.length>500000) throw Error("Import up to 500,000 characters at once.");
  const sep=text.split("\n",1)[0].includes("\t")?"\t":",";
  const rows:string[][]=[];
  let field="", row:string[]=[], quoted=false,closed=false;
  for(let i=0;i<=text.length;i++){
    const c=text[i]??"\n";
    if(quoted){
      if(c!=='"')field+=c;
      else if(text[i+1]==='"'){field+='"';i++;}
      else {quoted=false;closed=true;}
    } else if(c===sep||c==="\n"){
      row.push(field.trim());field="";closed=false;
      if(row.length>headings[kind].length) throw Error("Too many columns in row "+(rows.length+1)+". Quote text containing commas.");
      if(c==="\n"){if(row.some(Boolean))rows.push(row);row=[];}
    } else if(c==='"'&&!field&&!closed) quoted=true;
    else if(closed||c==='"')throw Error("Check the quotation marks in row "+(rows.length+1)+".");
    else field+=c;
  }
  if(quoted) throw Error("Close the quoted field at the end of the file.");
  if(rows.shift()?.join("|").toLowerCase()!==headings[kind].join("|").toLowerCase())throw Error("Use the "+kind+" template headings in order.");
  if(!rows.length||rows.length>200) throw Error("Add between 1 and 200 data rows under the headings.");
  return rows;
}

function prepare(entry:TrainingPackage,id:string,kind:Kind,raw:string){
  const rows=parse(raw,kind);
  const c=entry.content;
  const stage=c.modules.find(m=>m.id===id)!;
  const questions=[...stage.questions],glossary=[...c.glossary],flashcards=[...c.flashcards];
  const existing=kind==="Questions"?[...c.modules.flatMap(m=>[...m.questions,...m.scenarios]),...c.supplementaryQuestions,...c.diagnosticQuestions].map(q=>q.prompt):
    kind==="Glossary"?glossary.map(g=>g.term):flashcards.map(f=>f.front);
  const norm=(s:string)=>s.trim().replace(/\s+/g," ").toLowerCase();
  const seen=new Set(existing.map(norm));
  rows.forEach((cells,i)=>{
    function stop(reason:string):never{throw Error("Row "+(i+2)+": "+reason);}
    if(cells.length!==headings[kind].length)stop("Check the column count.");
    const key=kind==="Cards"?cells[1]:cells[0];
    if(!key)stop("Complete the first text field.");
    if(seen.has(norm(key)))stop("This term or prompt already exists. Remove the duplicate.");
    seen.add(norm(key));
    if(kind==="Questions"){
      const [prompt,a,b,cc,d,correct,rationale,...optionNotes]=cells;
      const options=[a,b,cc,d],answer="ABCD".indexOf(correct.toUpperCase());
      if(correct.length!==1||answer<0)stop("Correct must be A, B, C or D.");
      if(!options.every(Boolean)||new Set(options.map(norm)).size!==4)stop("Supply four different options.");
      if(optionNotes[answer])stop("Leave the correct option’s feedback blank. Explain it in Rationale instead.");
      if(!rationale||optionNotes.some((note,j)=>!note&&j!==answer))stop("Explain the answer and give feedback for every incorrect option.");
      const index=questions.findIndex(q=>!q.prompt&&!q.rationale&&!q.options.some(Boolean)&&!q.optionNotes?.some(Boolean));
      questions[index<0?questions.length:index]={id:questions[index]?.id??uniqueKey("question"),moduleId:id,prompt,options,answer,rationale,optionNotes};
    }else if(kind==="Glossary"){
      const [term,definition,origin]=cells;
      if(!definition||!origin)stop("Supply a definition and origin.");
      const index=glossary.findIndex(g=>!g.term&&!g.definition&&!g.origin&&(!g.moduleId||g.moduleId===id));
      glossary[index<0?glossary.length:index]={term,definition,origin,moduleId:id};
    }else {
      const [type,front,back]=cells;
      const k=type.toLowerCase() as FlashcardKind;
      if(!["definition","application","discrimination"].includes(k)||!back)stop("Use definition, application or discrimination and supply the answer on the back.");
      const index=flashcards.findIndex(f=>f.kind===k&&f.moduleId===id&&!f.front&&!f.back);
      flashcards[index<0?flashcards.length:index]={id:flashcards[index]?.id??uniqueKey("card"),moduleId:id,kind:k,front,back};
    }
  });
  const modules=c.modules.map(m=>m===stage?{...stage,questions}:m);
  return {next:{...entry,content:{...c,modules,glossary,flashcards}},rows};
}

export function BulkImport({entry,activeId,onEdit}:ToolProps){
  const [id,setId]=useState(activeId);
  const [kind,setKind]=useState<Kind>("Questions");
  const [raw,setRaw]=useState("");
  const [error,setError]=useState("");
  const result=useMemo(()=>{
    if(!raw)return null;
    try{return prepare(entry,id,kind,raw);}
    catch(e){return {message:(e as Error).message};}
  },[entry,id,kind,raw]);
  return <section data-discard={raw.trim()?"Discard the spreadsheet preview? These rows have not been imported.":undefined}>
    <p>Choose a section and content type. Use the template or paste rows with headings. Nothing changes until you choose <strong>Import checked rows</strong>.</p>
    <div className="wt-fields">
      <label>Import into section<select value={id} onChange={e=>setId(e.target.value)}>
        {entry.content.modules.map(m=><option key={m.id} value={m.id}>{m.number}. {m.title}</option>)}
      </select></label>
      <label>Spreadsheet content<select value={kind} onChange={e=>setKind(e.target.value as Kind)}>
        {Object.keys(headings).map(k=><option key={k}>{k}</option>)}
      </select></label>
    </div>
    <button className="secondary" onClick={()=>download(kind+".csv","\uFEFF"+headings[kind].join(",")+"\r\n","text/csv;charset=utf-8")}>Download CSV template</button>
    <p>Include the headings: {headings[kind].join(", ")}. {kind==="Questions"?"Use A–D for Correct. Leave feedback for that option blank.":kind==="Cards"?"Kind: definition, application or discrimination.":"Origin identifies the source of the term."}</p>
    <label>Open UTF-8 CSV<input type="file" accept=".csv,.tsv" onChange={async e=>{
      const file=e.currentTarget.files?.[0]; e.currentTarget.value="";
      if(!file)return;
      setRaw("");setError("");
      if(file.size>500000)return setError("Choose a file under 500 KB.");
      try{setRaw(await file.text());}catch{setError("Could not read this file. Paste the rows instead.");}
    }}/></label>
    <label>Paste spreadsheet rows<textarea rows={6} value={raw} onChange={e=>{setError("");setRaw(e.target.value);}}/></label>
    {error&&<p role="alert">{error}</p>}
    {result&&("message" in result?<p role="alert">{result.message} Nothing added.</p>:<>
      <p>Check {result.rows.length} {result.rows.length===1?"row":"rows"} for Section {entry.content.modules.find(m=>m.id===id)?.number}. Empty slots are filled first. Your existing text stays intact.</p>
      <ol className="tool-scroll">{result.rows.map((row,i)=><li key={i}>{row.map((cell,j)=>cell&&<div key={j}><b>{headings[kind][j]}:</b> {cell}</div>)}</li>)}</ol>
      <button className="primary" onClick={()=>onEdit(result.next,id)}>Import checked rows</button>
    </>)}
  </section>;
}
