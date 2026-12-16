import {useMemo,useState} from "react";
import type {ToolProps} from "./EditingTools";
import {download} from "./downloads";
import {examples,headings,locations,prepare,type Kind} from "./spreadsheet";

function RowDetails({kind,cells}:{kind:Kind;cells:string[]}){
  return <dl className="wt-cells">{cells.map((cell,i)=><div key={i}>
    <dt>{headings[kind][i]}</dt><dd>{cell||<em>Leave blank — correct answer</em>}</dd>
  </div>)}</dl>;
}

function Instructions({kind}:{kind:Kind}){
  return <>
    {kind==="Questions"?<p>Write four choices in <strong>A–D</strong>. Put the answer letter in <strong>Correct</strong> and explain it in <strong>Rationale</strong>. Give feedback for the three wrong choices only. For example, if B is correct, leave <strong>Feedback B</strong> empty.</p>:
      kind==="Glossary"?<p>Use <strong>Term</strong> for the word or phrase, <strong>Definition</strong> for its meaning and <strong>Origin</strong> for where it came from, such as a procedure or guide.</p>:
      <p>Put the prompt on the <strong>Front</strong> and the answer on the <strong>Back</strong>. For <strong>Kind</strong>, use <strong>definition</strong> (what it means), <strong>application</strong> (how to use it) or <strong>discrimination</strong> (how to tell two ideas apart).</p>}
    <details key={kind} className="wt-hint">
      <summary>Show a completed example</summary>
      <p>Each group below is one spreadsheet row, shown vertically for easy reading. The example stays out of your course.</p>
      {examples[kind].map((cells,i)=><RowDetails key={i} kind={kind} cells={cells}/>)}
    </details>
  </>;
}

export function BulkImport({entry,activeId,onEdit}:ToolProps){
  const [id,setId]=useState(activeId);
  const [kind,setKind]=useState<Kind>("Questions");
  const [raw,setRaw]=useState("");
  const [error,setError]=useState("");
  const [reading,setReading]=useState(false);
  const [fileName,setFileName]=useState("");
  const [copied,setCopied]=useState("");
  const section=entry.content.modules.find(m=>m.id===id);
  const destination=section?"Section "+section.number+" · "+(section.title||"Untitled section"):"";
  const result=useMemo(()=>{
    if(!raw.trim())return null;
    try{return prepare(entry,id,kind,raw);}
    catch(e){return {errors:[(e as Error).message]};}
  },[entry,id,kind,raw]);

  function update(value:string,name=""){
    setError("");setRaw(value);setFileName(name);
  }
  async function open(file:File){
    if(!/\.(csv|tsv)$/i.test(file.name))return setError("For an Excel workbook, copy the cells with their headings and paste below, or save as CSV UTF-8.");
    if(file.size>500000)return setError("Choose a file up to 500 KB or paste a smaller batch of rows.");
    if(raw.trim()&&!confirm("Replace the rows in this preview with the selected file? Your course will not change."))return;
    setReading(true);
    try{
      const text=new TextDecoder("utf-8",{fatal:true}).decode(await file.arrayBuffer());
      if(!text.trim()||text.includes("\0"))return setError("Choose a non-empty CSV UTF-8 file or paste the cells directly.");
      update(text,file.name);
    }catch{setError("Could not read this file as UTF-8. Copy the cells with their headings and paste below.");}
    finally{setReading(false);}
  }
  async function copy(){
    try{
      await navigator.clipboard.writeText(headings[kind].join("\t"));
      setCopied("Headings copied. Paste into cell A1 of a blank sheet.");
    }catch{setCopied("Clipboard access unavailable. Download the CSV template and open it in your spreadsheet app.");}
  }
  return <section className="wt-import" data-discard={raw.trim()?"Discard the spreadsheet preview? These rows have not been imported.":undefined}>
    <h4 className="wt-step">1. Choose what to add</h4>
    <div className="wt-fields">
      <label>Spreadsheet content<select disabled={reading} value={kind} onChange={e=>{setKind(e.target.value as Kind);setCopied("");}}>
        {Object.keys(headings).map(k=><option key={k} value={k}>{k==="Cards"?"Review cards":k==="Glossary"?"Glossary terms":"Knowledge questions"}</option>)}
      </select></label>
      <label>Import into section<select disabled={reading} value={id} onChange={e=>setId(e.target.value)}>
        {entry.content.modules.map(m=><option key={m.id} value={m.id}>{m.number}. {m.title||"Untitled section"}</option>)}
      </select></label>
    </div>
    <p className="wt-destination">You’ll find these in <strong>{locations[kind]}</strong>.</p>
    <h4 className="wt-step">2. Prepare your spreadsheet</h4>
    <p>Open the template in Excel or paste the headings into cell A1 of a blank sheet. Keep row 1 unchanged. Start in row 2, with one item per row.</p>
    <div className="wt-actions">
      <button className="secondary" onClick={()=>download(kind+".csv","\uFEFF"+headings[kind].join(",")+"\r\n","text/csv;charset=utf-8")}>Download CSV template</button>
      <button className="secondary" onClick={copy}>Copy headings</button>
    </div>
    <div role="status">{copied}</div>
    <Instructions kind={kind}/>
    <h4 className="wt-step">3. Paste cells or open a file</h4>
    <p>In Excel, select the headings and up to 200 rows beneath them. Copy and paste here. No need to upload the workbook.</p>
    <label>Paste spreadsheet rows<textarea rows={4} spellCheck={false} disabled={reading} value={raw} onChange={e=>update(e.target.value)} placeholder={headings[kind].join(", ")}/></label>
    <label>Or open a CSV or TSV file (UTF-8, up to 500 KB)<input type="file" disabled={reading} accept=".csv,.tsv" onChange={e=>{
      const file=e.currentTarget.files?.[0];e.currentTarget.value="";
      if(file)void open(file);
    }}/></label>
    {reading&&<p role="status">Reading file…</p>}
    {error&&<p role="alert">{error} {raw.trim()&&<>The previous rows are still here. <button className="secondary" onClick={()=>setError("")}>Keep previous preview</button></>}</p>}
    {fileName&&<p role="status">Loaded: {fileName}</p>}
    {raw&&<button className="secondary" disabled={reading} onClick={()=>{if(confirm("Clear the preview rows? Your course will not change."))update("");}}>Clear rows</button>}
    <h4 className="wt-step">4. Check before importing</h4>
    {!result?<p>Your preview will appear here. Nothing is added until you choose <strong>Import checked rows</strong>.</p>:
      result.errors?<div role="alert"><strong>Nothing imported. Correct the rows above or paste again.</strong>
        <ul>{result.errors.slice(0,8).map((msg,i)=><li key={i}>{msg}</li>)}</ul>
        {result.errors.length>8&&<p>{result.errors.length-8} more rows need attention. Fix the first group to see the rest.</p>}
      </div>:<>
        <div className="wt-destination" role="status">
          <strong>{result.rows.length} {result.rows.length===1?"row":"rows"} ready · {destination}</strong>
          <p>{locations[kind]} · Fill {result.filled} empty {result.filled===1?"space":"spaces"} and add {result.rows.length-result.filled} new. Existing text stays intact.</p>
        </div>
        <div className="tool-scroll" role="region" aria-label="Rows to import" tabIndex={0}>
          {result.rows.map(({cells,number},i)=><details key={number} open={i===0}>
            <summary>Row {number} · {cells[kind==="Cards"?1:0]}</summary>
            <RowDetails kind={kind} cells={cells}/>
          </details>)}
        </div>
        <p>Import opens the first item for checking. Undo reverses the batch, but does not restore release confirmations.</p>
        <button className="primary" disabled={reading||!!error} onClick={()=>onEdit(result.next,id,{
          area:kind==="Questions"?"stages":"supports",targetId:result.firstTarget,
          message:"Imported "+result.rows.length+(result.rows.length===1?" row":" rows")+" into "+destination+" · "+locations[kind]+". Check the first item below. Undo reverses this batch."
        })}>Import checked rows</button>
      </>}
  </section>;
}
