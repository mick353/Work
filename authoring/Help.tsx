import { useLayoutEffect, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import type { AuthoringIssue } from "./quality";
import {tools, toolIds, type ToolId} from "./course-tools";
import { pageHelp, topics, type WorkshopPage } from "./help-content";
import { workedExample } from "./worked-example";
import { exportDraft } from "./downloads";
import type { TrainingPackage } from "../src/package-model";

export type HelpStart = "page" | "worked" | "export";
type Props = {
  view: WorkshopPage;
  screens: {id: WorkshopPage; label: string}[];
  start: HelpStart;
  issues: AuthoringIssue[];
  available: boolean;
  missing: string[];
  onIssue: (item: AuthoringIssue) => void;
  onPage: (view: WorkshopPage) => void;
  onTool: (id: ToolId) => void;
  onPreview: (course: TrainingPackage) => boolean;
  onClose: () => void;
};
type Topic = {id: string; title: string; lines: readonly string[]; keywords?: string; page?: WorkshopPage};

const normalise = (text: string) => text.toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, " ").trim();

function ExampleActions({onPreview}: Pick<Props, "onPreview">) {
  const [message, setMessage] = useState("");
  async function save() {
    try {
      const sample = workedExample();
      await exportDraft(sample.package, sample.release, sample.lineage);
      setMessage("Check Downloads for the example JSON. Save your own work before opening another draft.");
    } catch {
      setMessage("The example could not be downloaded. Check browser download permissions and try again.");
    }
  }
  return <>
    <p><strong>Your draft stays open.</strong> Preview in a new tab or download a separate draft to inspect later with Open saved JSON.</p>
    <div className="wt-actions">
      <button className="primary" onClick={() => setMessage(onPreview(workedExample().package)
        ? "Example opened in a new tab." : "Allow pop-ups for Course Workshop, then try again.")}>Preview mini-course</button>
      <button className="secondary" onClick={save}>Download example draft</button>
    </div>
    <div role="status">{message}</div>
  </>;
}

export function HelpPanel({ view, screens, start, issues, available, missing, onIssue, onPage, onTool, onPreview, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const here = screens.find(s => s.id === view)!;
  const help = pageHelp[view];
  const blockers = issues.filter(i => i.severity === "error");
  const ready = !blockers.length && available && !missing.length;
  const words = normalise(query).split(" ").filter(Boolean);
  const pageTopic = ({ id, label }: typeof here): Topic => ({
    id: id === view ? "page" : "page-" + id,
    title: id === view ? "Help with this page · " + label : label,
    lines: [pageHelp[id].task, ...pageHelp[id].steps],
    page: id,
    keywords: id === view ? "" : "example " + pageHelp[id].example,
  });
  const indexes: Topic[] = [
    pageTopic(here),
    { id: "example", title: "Show me an example · " + here.label, lines: [help.example] },
    ...Object.entries(topics).map(([id, topic]) => ({id, ...topic})),
    ...screens.filter(s => words.length && s.id !== view).map(pageTopic),
  ];
  const defaultId = start === "page" && view === "review" ? "export" : start;
  const matches = indexes.filter(topic => {
    if (!words.length) return true;
    const text = normalise([topic.title, ...topic.lines, topic.keywords,
      topic.id === "export" ? [...missing, ...blockers.map(i => i.title)].join(" ") : ""].join(" "));
    return words.every(word => text.includes(word));
  });
  // A direct topic match (e.g. Excel) should open before a passing mention in the tools list.
  const direct = matches.find(topic => words.every(word => normalise(topic.title).includes(word)));
  const first = words.length ? (direct ?? matches[0])?.id : defaultId;
  const ordered = matches.slice().sort((a, b) => Number(b.id === first) - Number(a.id === first));
  function find(text: string) {
    results.current?.scrollTo(0, 0);
    setQuery(text);
  }
  function goToStatus() {
    onIssue({ id: "help-status", targetId: "manifest-status", severity: "note", area: "setup",
      title: "Course status", detail: "Choose Available only when approved for learners." });
  }

  return <dialog ref={dialog} aria-labelledby="help-heading" className="trainer-help"
    onCancel={e => { e.preventDefault(); onClose(); }}>
    <header>
      <div className="help-row">
        <h2 id="help-heading">Help &amp; guidance</h2>
        <button className="secondary" onClick={onClose} aria-label="Close help"><X size={16} aria-hidden="true"/>Close</button>
      </div>
      <div className="help-row">
        <label className="help-search">
          <Search size={18} aria-hidden="true"/>
          <input type="search" aria-label="Search help" ref={search} value={query} onChange={e => find(e.target.value)}
            placeholder="Search help, e.g. slides" />
        </label>
        {query && <button className="secondary" onClick={() => { find(""); search.current?.focus(); }}>Clear</button>}
      </div>
      <div role="status">{query ? matches.length + (matches.length === 1 ? " topic" : " topics") + " found" : "On this page: " + here.label}</div>
    </header>
    <div className="help-results" ref={results}>
      {!matches.length && <p>No matching help. Try “sources”, “preview” or “backup”, or clear the search to browse all topics.</p>}
      {ordered.map(topic =>
        <details key={query + ":" + topic.id} open={topic.id === first}>
          <summary>{topic.title}</summary>
          <div className="help-body">
            {topic.id === "export" && <>
              <strong>{ready ? "Final outputs unlocked" : "What this draft still needs"}</strong>
              <p>{blockers.length ? "Preview blocked: " + blockers.length + (blockers.length === 1 ? " issue." : " issues.") : "Full preview is available."}</p>
              {blockers.slice(0, 3).map(issue => <button key={issue.id} className="help-link"
                onClick={() => onIssue(issue)}>{issue.title}{!issue.targetId ? ": " + issue.detail : ""}</button>)}
              {!available && <button className="help-link" onClick={goToStatus}>Check status in Course setup · not Available</button>}
              {missing.length > 0 && <>
                <p>Release record still needs: {missing.join(", ")}.</p>
                <button className="help-link" onClick={() => onIssue({
                  id: "help-record", targetId: "release-progress", severity: "note", area: "review",
                  title: "Release checklist", detail: "Check which details or decisions are missing.",
                })}>Go to the release checklist</button>
              </>}
              <button className="primary" onClick={() => onPage("review")}>Open Review &amp; export</button>
            </>}
            {topic.id === "tools" ?
              toolIds.map(id => <div key={id}>
                <button className="help-link" onClick={() => onTool(id)}>{tools[id].name}</button>
                <p>{tools[id].summary} {tools[id].example}</p>
              </div>) :
              topic.lines.map(line => <p key={line}>{line}</p>)}
            {topic.id === "spreadsheet" && <button className="primary" onClick={()=>onTool("import")}>Open spreadsheet import</button>}
            {topic.id === "worked" && <ExampleActions onPreview={onPreview}/>}
            {topic.page && topic.page !== view && <>
              <p><strong>Example:</strong> {pageHelp[topic.page].example}</p>
              <button className="secondary" onClick={() => onPage(topic.page!)}>Open {topic.title}</button>
            </>}
          </div>
        </details>)}
    </div>
  </dialog>;
}
