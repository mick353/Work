import {useRef} from "react";
import {Archive, Blocks, ChevronRight, ClipboardCheck, PencilLine, Search, Users} from "lucide-react";
import {tools, toolGroups, type ToolId} from "./course-tools";

const icons = [Archive, Blocks, PencilLine, ClipboardCheck, Users];
type Props = {
  query:string;
  search:(text:string)=>void;
  open:(tool:ToolId)=>void;
};

export function ToolDirectory({query, search, open}:Props) {
  const input=useRef<HTMLInputElement>(null);
  const terms=query.trim().toLowerCase().split(/\s+/);
  const groups=toolGroups.map(({label,ids},index)=>({
    label, Icon:icons[index],
    matches:ids.filter(id=>{
      const tool=tools[id];
      const text=[label, tool.name, tool.summary, tool.keywords, tool.example].join(" ").toLowerCase();
      return terms.every(term=>text.includes(term));
    }),
  }));
  const count=groups.reduce((n,g)=>n+g.matches.length,0);
  const clear=()=>{search("");input.current?.focus();};
  return <>
    <div className="wt-search">
      <label className="help-search">
        <Search size={18} aria-hidden="true"/>
        <input type="search" ref={input} aria-label="Find a course tool" placeholder="Search tools or tasks"
          value={query} onChange={e=>search(e.target.value)}/>
      </label>
      {query&&<button className="secondary" onClick={clear}>Clear</button>}
    </div>
    <div role="status" className={count?"visually-hidden":"wt-empty"}>
      {count ? (query ? count+(count===1?" tool found":" tools found") : "") :
        "No matching tools. Try “slides”, “questions” or “review”, or clear the search to see all tools."}
    </div>
    <div className="wt-directory">
      {[groups.slice(0,3),groups.slice(3)].map((column,i)=>column.some(g=>g.matches.length>0)&&
        <div key={i}>{column.map(({Icon,label,matches})=>matches.length>0&&
          <section key={label}>
            <h4><Icon size={18} aria-hidden="true"/>{label}</h4>
            {matches.map(id=><button type="button" key={id} data-tool={id} className="wt-choice"
              aria-labelledby={"name-"+id} aria-describedby={"purpose-"+id} onClick={()=>open(id)}>
              <span>
                <strong id={"name-"+id}>{tools[id].name}</strong>
                <span id={"purpose-"+id}>{tools[id].summary}</span>
              </span>
              <ChevronRight size={18} aria-hidden="true"/>
            </button>)}
          </section>)}</div>)}
    </div>
  </>;
}
