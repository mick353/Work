import {emptySimulation,type Simulation} from "../src/decisions";
export function DecisionEditor({value,change}:{value?:Simulation;change:(x?:Simulation)=>void}){
  const update=(fn:(x:Simulation)=>void)=>{
    const next=structuredClone(value!);
    fn(next);change(next);
  };
  function field(label:string,text:string,fn:(x:Simulation,s:string)=>void){
    return <label>{label}<textarea rows={2} value={text} onChange={e=>update(x=>fn(x,e.target.value))}/></label>;
  }
  return <details className="section-ops branching">
    <summary>Decision simulation · {value?"Edit two-step exercise":"Optional"}</summary>
    <p>Let a learner make a choice, see what happens and decide again. Explain the trade-off rather than awarding marks. No change to the section score.</p>
    {!value?<button className="secondary" onClick={()=>change(emptySimulation())}>Add decision simulation</button>:<>
      {field("Situation",value.situation,(x,s)=>x.situation=s)}
      {field("Opening question",value.question,(x,s)=>x.question=s)}
      {value.paths.map((p,i)=><fieldset key={i}><legend>Route {i+1}</legend>
        {field("First choice",p.choice,(x,s)=>x.paths[i].choice=s)}
        {field("What happens next",p.result,(x,s)=>x.paths[i].result=s)}
        {field("Follow-up question",p.next,(x,s)=>x.paths[i].next=s)}
        {p.options.map((o,j)=><div className="wt-fields" key={j}>
          {field("Response "+(j+1),o.choice,(x,s)=>x.paths[i].options[j].choice=s)}
          {field("Result "+(j+1),o.consequence,(x,s)=>x.paths[i].options[j].consequence=s)}
        </div>)}
        {value.paths.length>2&&<button className="secondary" onClick={()=>{if(confirm("Remove this route and its responses?"))update(x=>x.paths.splice(i,1));}}>Remove route</button>}
      </fieldset>)}
      {value.paths.length<3&&<button className="secondary" onClick={()=>update(x=>x.paths.push(emptySimulation().paths[0]))}>Add third route</button>}
      {field("Debrief for all routes",value.debrief,(x,s)=>x.debrief=s)}
      <button className="secondary" onClick={()=>{if(confirm("Remove this optional simulation and every route?"))change();}}>Remove simulation</button>
    </>}
  </details>;
}
