import {useEffect,useRef,useState} from "react";
import type {TrainingPackage} from "../src/package-model";
import {learnerHtml} from "./downloads";

export function SpotPreview({entry,section,target,label}:{entry?:TrainingPackage;section:string;target:number|string;label:string}){
  const dialog=useRef<HTMLDialogElement>(null);
  const key=useRef("");
  const [html,show]=useState("");
  const [missed,report]=useState(false);
  useEffect(()=>{
    if(!html)return;
    const el=dialog.current!;
    el.showModal();
    const prefix="workshop-preview:"+key.current+":";
    return ()=>{
      el.close();
      // Only this throwaway iframe, never a full test session or course.
      try{
        for(const name of Object.keys(localStorage))if(name.startsWith(prefix))localStorage.removeItem(name);
      }catch{ /* Local storage can be blocked by browser policy. */ }
    };
  },[html]);
  return <>
    <button type="button" className="help-link" disabled={!entry} onClick={()=>{
      if(!entry)return;
      key.current="spot-"+crypto.randomUUID()+(entry.content.modules.length===1?"-section":"");
      report(false);show(learnerHtml(entry,key.current));
    }}>Preview {label}</button>
    {html&&<dialog ref={dialog} className="workshop-tools spot-preview" aria-label={"Preview "+label} onClose={()=>show("")}>
      <header><strong>Preview · {label}</strong><button className="secondary" onClick={()=>dialog.current?.close()}>Back to editing</button></header>
      {missed&&<p role="status">Could not jump to this part. Use the course map to open the section.</p>}
      <iframe title={"Learner preview · "+label} srcDoc={html} onLoad={e=>{
        const frame=e.currentTarget;
        const win=frame.contentWindow!;
        win.location.hash="module/"+section;
        let tries=0;
        function seek(){
          if(!frame.isConnected)return;
          const doc=frame.contentDocument!;
          const el=typeof target==="number"?doc.getElementById("s-"+section+"-"+(target+1)):doc.querySelector(target);
          if(el)requestAnimationFrame(()=>requestAnimationFrame(()=>el.scrollIntoView({block:"start"})));
          else if(++tries<80)setTimeout(seek,50);
          else report(true);
        }
        seek();
      }}/>
    </dialog>}
  </>;
}
