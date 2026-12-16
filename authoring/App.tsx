import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Archive,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Download,
  Eye,
  ExternalLink,
  FileJson,
  FileText,
  FolderGit2,
  GraduationCap,
  Info,
  Layers3,
  Library,
  Plus,
  RotateCcw,
  Save,
  Settings2,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import dewrLogoReversed from "../src/assets/dewr-logo-inline-reversed.png";
import type {
  Module,
  Question,
  Scenario,
  TrainingPackage,
} from "../src/package-model";
import {
  DRAFT_STORAGE_KEY,
  EMPTY_RELEASE_CHECKLIST,
  LEGACY_DRAFT_STORAGE_KEYS,
  addStage,
  blankQuestion,
  createDraftLineage,
  createStarterPackage,
  makeDraft,
  packageForExport,
  readDraft,
  removeStage,
  renameStageId,
  renameSourceId,
  slugify,
  type LoadedDraft,
  type DraftLineage,
  type ReleaseChecklist,
} from "./draft";
import { workshopQualityProfile } from "../src/course-quality-profiles";
import { pluralize } from "../src/lib";
import {
  exportDeveloperPackage,
  exportDraft,
  exportHostedCourse,
  exportLearnerHtml,
  learnerHtml,
  readJsonFile,
} from "./downloads";
import { evaluateCourse, issueCounts, type AuthoringIssue } from "./quality";
import { AdvancedEditor } from "./AdvancedEditor";
import { MediaEditor } from "./MediaEditor";
import { SlideReferencePicker } from "./SlideReferencePicker";
import { bindReview, calendarDate, retireChecks } from "./integrity";
import {SpotPreview} from "./SpotPreview";
import { sectionPreview } from "./preview";
import {DecisionEditor} from "./DecisionEditor";
import type { EditDestination } from "./EditingTools";
import type { ToolView } from "./course-tools";
import { WorkshopTools } from "./WorkshopTools";
import { moved, reuse, copyQuestion, uniqueKey } from "./reuse";
import { removalImpact, refreshLinks } from "./links";
import { EditableText, StableId, TableFields } from "./StructuredFields";
import { checkEditable } from "./check-draft";
import { download } from "./downloads";
import { DraftConflict, savedRevision, readBrowserDraft, writeBrowserDraft } from "./storage";

import { useEditingHistory, lastField, rememberField, suggestedIssue } from "./editing";
import { HelpPanel, type HelpStart } from "./Help";
import { connections, pageHelp, quickStart, type WorkshopPage as View } from "./help-content";
type IssueFilter = "all" | AuthoringIssue["severity"];
type InitialDraft = LoadedDraft & { storageLoadError?: string };

const STORAGE_RECOVERY_MESSAGE = "A browser-saved draft could not be opened. Autosave is paused so the unreadable copy is not overwritten. Load a downloaded draft, or deliberately start a new course when you are ready to replace it.";

const NAV: Array<{ id: View; label: string; description: string; icon: typeof Settings2 }> = [
  { id: "instructions", label: "How it works", description: "Author, review and release safely", icon: Info },
  { id: "setup", label: "Course setup", description: "Identity, ownership and sources", icon: Settings2 },
  { id: "stages", label: "Teach", description: "Course sections, checks and assignments", icon: Layers3 },
  { id: "supports", label: "Reinforce", description: "Diagnostic, cards and reference aids", icon: GraduationCap },
  { id: "advanced", label: "Apply & reference", description: "Cases, capstone, tools and exemplars", icon: Library },
  { id: "media", label: "Media & source deck", description: "Section visuals and cited slides", icon: FileText },
  { id: "review", label: "Review & export", description: "Checks and controlled outputs", icon: ShieldCheck },
];

function freshDraft(): LoadedDraft {
  return { package: createStarterPackage(), release: { ...EMPTY_RELEASE_CHECKLIST }, lineage: createDraftLineage() };
}

function hasAuthoredCourseContent(entry: TrainingPackage): boolean {
  const starter = createStarterPackage();
  const authoredManifest = (course: TrainingPackage) => ({
    title: course.manifest.title,
    subtitle: course.manifest.subtitle,
    publisher: course.manifest.publisher,
    sourceAuthor: course.manifest.sourceAuthor ?? "",
    source: course.manifest.source,
    summary: course.manifest.summary,
    arc: course.manifest.arc,
  });
  return JSON.stringify(authoredManifest(entry)) !== JSON.stringify(authoredManifest(starter)) ||
    JSON.stringify(entry.content) !== JSON.stringify(starter.content);
}

function hasReplacementSensitiveWork(entry: TrainingPackage, release: ReleaseChecklist, lineage: DraftLineage, authoredContent = hasAuthoredCourseContent(entry)): boolean {
  const starter = createStarterPackage();
  const releaseHasEvidence = Object.values(release).some((value) => value === true || (typeof value === "string" && value.trim().length > 0));
  const lineageHasHistory = lineage.origin !== "blank" || lineage.revision > 1 || Boolean(lineage.lastExportedAt || lineage.basedOn);
  return authoredContent || JSON.stringify(entry.manifest) !== JSON.stringify(starter.manifest) || releaseHasEvidence || lineageHasHistory;
}

function verifyEditable(draft: LoadedDraft) {
  checkEditable(packageForExport(draft.package));
  evaluateCourse(draft.package);
}

function wordCount(value: string | undefined): number {
  return (value ?? "").trim().split(/\s+/).filter(Boolean).length;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1_000) return `${bytes} B`;
  if (bytes < 1_000_000) return `${(bytes / 1_000).toFixed(bytes < 10_000 ? 1 : 0)} KB`;
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}

function releaseRecordMissing(release: ReleaseChecklist, reviewed: string): string[] {
  const missing: string[] = [];
  if (!calendarDate(reviewed)) missing.push("content review date");
  if (!release.subjectMatterChecked) missing.push("subject matter check");
  if (!release.learningFlowChecked) missing.push("learning-flow check");
  if (!release.handlingChecked) missing.push("audience and handling check");
  if (!release.releaseApproved) missing.push("release approval");
  if (!release.reviewerName.trim()) missing.push("reviewer name");
  if (!release.reviewerRole.trim()) missing.push("reviewer role");
  if (!release.approverName.trim()) missing.push("approver name");
  if (!release.approverRole.trim()) missing.push("approver role");
  if (!release.approvalScope.trim()) missing.push("approval scope");
  if (!release.approvalReference.trim()) missing.push("approval reference");
  if (!calendarDate(release.approvalDate, true)) missing.push("approval date (YYYY-MM-DD)");
  return missing;
}

function nextNumericId(prefix: string, used: Iterable<string>): string {
  const existing = new Set(used);
  let number = 1;
  while (existing.has(`${prefix}-${number}`)) number += 1;
  return `${prefix}-${number}`;
}

function InputField({
  id,
  label,
  value,
  onChange,
  hint,
  type = "text",
  required,
}: {
  id?: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  type?: string;
  required?: boolean;
}) {
  return (
    <label className="field">
      <span>{label}{required && <em aria-hidden="true"> *</em>}</span>
      <input id={id} type={type} value={value} onChange={(event) => onChange(event.target.value)} />
      {hint && <small>{hint}</small>}
    </label>
  );
}

function TextAreaField({
  id,
  label,
  value,
  onChange,
  hint,
  rows = 4,
  minimum,
}: {
  id?: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  rows?: number;
  minimum?: number;
}) {
  const count = wordCount(value);
  return (
    <label className="field field-wide">
      <span>{label}</span>
      <textarea id={id} rows={rows} value={value} onChange={(event) => onChange(event.target.value)} />
      <small className={minimum && count < minimum ? "under" : undefined}>
        {hint}{hint && " · "}{count} words{minimum ? ` / ${minimum} minimum` : ""}
      </small>
    </label>
  );
}

function Card({ children, title, eyebrow, actions }: { children: React.ReactNode; title?: string; eyebrow?: string; actions?: React.ReactNode }) {
  return (
    <section className="editor-card">
      {(title || eyebrow || actions) && (
        <header className="card-header">
          <div>{eyebrow && <span className="eyebrow">{eyebrow}</span>}{title && <h2>{title}</h2>}</div>
          {actions && <div className="card-actions">{actions}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

function EmptyButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return <button type="button" className="secondary" onClick={onClick}><Plus size={17} aria-hidden="true" />{children}</button>;
}

function GuidancePanel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="authoring-guidance">
      <summary><CircleHelp size={17} aria-hidden="true" /><span>{title}</span></summary>
      <div>{children}</div>
    </details>
  );
}

function StepConnection({ title = "How this step connects", children }: { title?: string; children: React.ReactNode }) {
  return (
    <section className="step-connection" aria-label={title}>
      <Info size={20} aria-hidden="true" />
      <div><strong>{title}</strong><p>{children}</p></div>
    </section>
  );
}

function IssueGroup({ label, countLabel, initiallyOpen, children }: { label: string; countLabel: string; initiallyOpen: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <details className="issue-group" open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary><span>{label}</span><small>{countLabel}</small></summary>
      <div>{children}</div>
    </details>
  );
}

function OrderActions({label,index,total,change}:{label:string;index:number;total:number;change:(value:number)=>void}){
  return <div className="wt-actions">
    <button type="button" className="secondary" disabled={index===0} onClick={()=>change(-1)} aria-label={"Move "+label+" earlier"}>Earlier</button>
    <button type="button" className="secondary" disabled={index===total-1} onClick={()=>change(1)} aria-label={"Move "+label+" later"}>Later</button>
    <button type="button" className="secondary" onClick={()=>change(0)}>Duplicate {label}</button>
  </div>;
}

function QuestionEditor({
  question,
  label,
  onChange,
  onRemove,
  operations,
  scenario,
}: {
  question: Question | Scenario;
  label: string;
  onChange: (question: Question | Scenario) => void;
  onRemove?: () => void;
  operations?: React.ReactNode;
  scenario?: boolean;
}) {
  const updateOption = (index: number, value: string) => {
    const options = [...question.options];
    options[index] = value;
    onChange({ ...question, options });
  };
  const updateNote = (index: number, value: string) => {
    const notes = [...(question.optionNotes ?? ["", "", "", ""] )];
    notes[index] = value;
    onChange({ ...question, optionNotes: notes });
  };
  const setAnswer = (index: number) => {
    const notes = [...(question.optionNotes ?? ["", "", "", ""] )];
    notes[index] = "";
    onChange({ ...question, answer: index, optionNotes: notes });
  };
  return (
    <details className="question-editor" id={`question-${question.id}`}>
      <summary>
        <span>{label}</span>
        <strong>{question.prompt.trim() || "Not written yet"}</strong>
      </summary>
      <div className="question-body">{operations}
        <GuidancePanel title={scenario ? "Show a strong scenario example" : "Show a strong question example"}>
          {scenario ? (
            <><p><strong>Situation:</strong> Give the learner a role, relevant evidence and a genuine constraint. Ask for the best next decision—not a definition hidden inside a story.</p><p><strong>Options:</strong> Use one defensible answer and three choices a competent but mistaken person might make. Keep them similar in length and specificity.</p></>
          ) : (
            <><p><strong>Useful pattern:</strong> “Which action best demonstrates [the capability] in this situation?”</p><p><strong>Avoid:</strong> trivia, “all of the above”, obviously comic distractors, or making the correct answer much longer than every alternative.</p></>
          )}
        </GuidancePanel>
        {scenario && (
          <TextAreaField
            id={`question-${question.id}-context`}
            label="Situation and constraints"
            value={(question as Scenario).context}
            onChange={(context) => onChange({ ...question, context } as Scenario)}
            rows={3}
            hint="Enough context for a real decision, without hiding the answer"
          />
        )}
        <TextAreaField id={`question-${question.id}-prompt`} label="Question" value={question.prompt} onChange={(prompt) => onChange({ ...question, prompt })} rows={2} />
        <fieldset className="option-set">
          <legend>Options and feedback</legend>
          {question.options.map((option, index) => (
            <div className={`option-row ${question.answer === index ? "keyed" : ""}`} key={index}>
              <label className="answer-key">
                <input type="radio" name={`${question.id}-answer`} checked={question.answer === index} onChange={() => setAnswer(index)} />
                <span>{question.answer === index ? "Correct" : `Option ${index + 1}`}</span>
              </label>
              <input id={`question-${question.id}-option-${index}`} aria-label={`${label} option ${index + 1}`} value={option} onChange={(event) => updateOption(index, event.target.value)} />
              <input
                id={`question-${question.id}-feedback-${index}`}
                aria-label={`${label} feedback for option ${index + 1}`}
                value={(question.optionNotes ?? [])[index] ?? ""}
                disabled={question.answer === index}
                placeholder={question.answer === index ? "Correct option — leave blank" : "Why this option is wrong"}
                onChange={(event) => updateNote(index, event.target.value)}
              />
            </div>
          ))}
        </fieldset>
        <TextAreaField id={`question-${question.id}-rationale`} label="Answer rationale" value={question.rationale} onChange={(rationale) => onChange({ ...question, rationale })} rows={3} />
        {onRemove && <button type="button" className="text-danger" onClick={onRemove}><Trash2 size={16} aria-hidden="true" /> Remove this item</button>}
      </div>
    </details>
  );
}

function StageTabs({ entry, active, setActive }: { entry: TrainingPackage; active: string; setActive: (id: string) => void }) {
  const activeIndex = Math.max(0, entry.content.modules.findIndex((stage) => stage.id === active));
  const activeStage = entry.content.modules[activeIndex];
  const move = (offset: number) => {
    const next = entry.content.modules[activeIndex + offset];
    if (next) setActive(next.id);
  };
  return (
    <div className="stage-navigation">
      <div className="stage-switcher">
        <button type="button" className="secondary" disabled={activeIndex === 0} onClick={() => move(-1)}><ChevronLeft size={16} />Previous section</button>
        <label>
          <span>Section {activeIndex + 1} of {entry.content.modules.length}</span>
          <select aria-label="Choose course section" value={activeStage?.id ?? ""} onChange={(event) => setActive(event.target.value)}>
            {entry.content.modules.map((stage) => <option key={stage.id} value={stage.id}>{stage.number}. {stage.title || `Section ${stage.number}`}</option>)}
          </select>
        </label>
        <button type="button" className="secondary" disabled={activeIndex >= entry.content.modules.length - 1} onClick={() => move(1)}>Next section<ChevronRight size={16} /></button>
      </div>
      <div className="stage-tabs" role="tablist" aria-label="Course sections">
        {entry.content.modules.map((stage) => (
          <button type="button" role="tab" aria-selected={active === stage.id} className={active === stage.id ? "active" : ""} key={stage.id} onClick={() => setActive(stage.id)}>
            <span>{stage.number}</span>{stage.title || `Section ${stage.number}`}
          </button>
        ))}
      </div>
    </div>
  );
}

const LEARNER_REFERENCE_NOTES: Record<View, string> = {
  instructions: "This compact panel follows the current draft. Start with course setup and one course section; the fuller learner preview becomes available after structural checks pass.",
  setup: "The course title, publisher and summary appear on the learner overview. Use plain language so a learner knows the promise before they begin.",
  stages: "This section opens with its title, outcome and visual. Lesson parts, knowledge questions, decisions and the assignment follow in this order.",
  supports: "Diagnostic questions, review cards and reference aids support the section without changing the learner's course-completion rules.",
  advanced: "Cases, toolkit, field guide, exemplars and capstone are available after the guided course path when the learner needs them.",
  media: "A selected visual appears near the start of this section. Learners can open cited source-deck slides from the exact lesson that refers to them.",
  review: "This is a shape check, not a substitute for reviewing the full learner experience. Use the full preview before release.",
};

function LearnerReference({
  entry,
  stage,
  view,
  canPreview,
  onPreview,
}: {
  entry: TrainingPackage;
  stage: Module | undefined;
  view: View;
  canPreview: boolean;
  onPreview: () => void;
}) {
  const lessonParts = (stage?.sections ?? []).filter((section) => section.heading.trim()).slice(0, 3);
  const questions = stage ? [...stage.questions, ...entry.content.supplementaryQuestions.filter(q => q.moduleId === stage.id)] : [];
  const written = (items: Question[]) => items.filter(q => q.prompt.trim() && q.options.every(o => o.trim()) && q.rationale.trim()).length;
  const sourceCount = stage ? new Set(stage.sections.flatMap((section) => section.sourceIds ?? [])).size : entry.content.sources.length;
  const learnerTitle = stage?.title.trim() || entry.manifest.title.trim() || "Your course title";
  const learnerSubtitle = stage?.subtitle.trim() || entry.manifest.summary.trim() || "A concise learner-facing promise appears here.";

  return (
    <details className="learner-reference" open={false}>
      <summary>
        <span><span className="eyebrow">Live learner reference</span><strong>{stage ? `Section ${stage.number}: ${stage.title || "Untitled"}` : "Course overview"}</strong></span>
        <small>Updates as you write</small>
      </summary>
      <div className="learner-reference-body">
        <section className="learner-reference-surface" aria-label="Compact learner preview">
          <span className="eyebrow">Learner view · {stage ? `Section ${stage.number} of ${entry.content.modules.length}` : "Course overview"}</span>
          <h2>{learnerTitle}</h2>
          <p>{learnerSubtitle}</p>
          {stage && <>
            <dl className="learner-reference-stats">
              <div><dt>Lessons written</dt><dd>{stage.sections.filter(s => s.heading.trim() && s.body.trim()).length}/{stage.sections.length}</dd></div>
              <div><dt>Questions written</dt><dd>{written(questions)}/{questions.length}</dd></div>
              <div><dt>Scenarios written</dt><dd>{written(stage.scenarios)}/{stage.scenarios.length}</dd></div>
              <div><dt>Sources</dt><dd>{sourceCount}</dd></div>
            </dl>
            <div className="learner-reference-outcome"><strong>Capability outcome</strong><span>{stage.outcome.trim() || "Add a clear, observable outcome for the learner."}</span></div>
            <div className="learner-reference-parts"><strong>Lesson parts</strong>{lessonParts.length ? <ul>{lessonParts.map((part, index) => <li key={`${part.heading}-${index}`}>{part.heading}</li>)}</ul> : <p>Add lesson-part headings to show the learner how this section will unfold.</p>}</div>
          </>}
        </section>
        <aside className="learner-reference-note">
          <h3>What this means for the learner</h3>
          <p>{LEARNER_REFERENCE_NOTES[view]}</p>
          <button type="button" className="secondary" disabled={!canPreview} onClick={onPreview} title={canPreview ? "Open the current learner course in a new tab" : "Complete the structural checks before opening the full preview"}><Eye size={16} />Preview full learner course</button>
          {!canPreview && <small>The compact reference still updates as you write. The full preview unlocks when there are no structural blockers.</small>}
        </aside>
      </div>
    </details>
  );
}

export function App() {
  const [initialDraft] = useState<InitialDraft>(freshDraft);
  const history = useEditingHistory(initialDraft.package);
  const {entry,replaceEntry}=history;
  const [release, replaceRelease] = useState<ReleaseChecklist>(initialDraft.release);
  const setRelease: typeof replaceRelease = change => {
    setPendingSave(true);
    replaceRelease(change);
  };
  const setEntry: React.Dispatch<React.SetStateAction<TrainingPackage>> = (change) => {
    setRelease(retireChecks);
    history.edit(change,activeStage);
  };
  const [lineage, setLineage] = useState<DraftLineage>(initialDraft.lineage);
  const [view, setView] = useState<View>("instructions");
  const [activeStage, setActiveStage] = useState(entry.content.modules[0]?.id ?? "");
  const [saveLabel, setSaveLabel] = useState(initialDraft.storageLoadError ? "Autosave paused — recovery required" : "Checking browser storage…");
  const [draftBytes, setDraftBytes] = useState(() => new Blob([JSON.stringify(makeDraft(initialDraft.package, initialDraft.release, initialDraft.lineage))]).size);
  const [message, setMessage] = useState(initialDraft.migrationNotice ?? initialDraft.storageLoadError ?? "");
  const [browserReady, setBrowserReady] = useState(false);
  const [storageLoadError, setStorageLoadError] = useState(initialDraft.storageLoadError ?? "");
  const [issueFilter, setIssueFilter] = useState<IssueFilter>("error");
  const [cloneProgress, setCloneProgress] = useState("");
  const [focusAnnouncement, setFocusAnnouncement] = useState("");
  const [focusRequest, setFocusRequest] = useState(0);
  const importRef = useRef<HTMLInputElement>(null);
  const pendingIssueRef = useRef<AuthoringIssue | null>(null);

  const issues = useMemo(() => evaluateCourse(entry), [entry]);
  const counts = useMemo(() => issueCounts(issues), [issues]);
  const currentStage = entry.content.modules.find((stage) => stage.id === activeStage) ?? entry.content.modules[0];
  const draftSizeLabel = formatFileSize(draftBytes);
  const hasDurationEvidence = entry.content.modules.some((stage) => stage.sections.some((section) => wordCount(section.body) > 0));
  const contentReady = counts.errors === 0;
  const untouchedDraft = !hasAuthoredCourseContent(entry);
  const draftHasWork = hasReplacementSensitiveWork(entry, release, lineage, !untouchedDraft);
  const missingReleaseRecord = releaseRecordMissing(release, entry.manifest.reviewed);
  const releaseChecksComplete = missingReleaseRecord.length === 0;
  const statusAvailable = entry.manifest.status === "available";
  const releaseGateReasons = [
    !contentReady ? `${counts.errors} blocking issue${counts.errors === 1 ? "" : "s"} in the course` : "",
    !statusAvailable ? "set Course setup → Status to Available" : "",
    missingReleaseRecord.length ? `complete the human release record (${missingReleaseRecord.join(", ")})` : "",
  ].filter(Boolean);
  const releaseReady = contentReady && statusAvailable && releaseChecksComplete;

  const revision = useRef("empty");
  const writes = useRef(Promise.resolve());
  const initialSave = useRef(false);
  const [conflict, setConflict] = useState(false);
  const [loading, setLoading] = useState(true);
  const [unreadable, setUnreadable] = useState<unknown>();
  const [pendingSave, setPendingSave] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function restore() {
      let stored: unknown;
      try {
        stored = await readBrowserDraft();
        if (cancelled) return;
        revision.current = savedRevision(stored);
        if (!stored) {
          for (const key of [DRAFT_STORAGE_KEY, ...LEGACY_DRAFT_STORAGE_KEYS]) {
            const raw = window.localStorage.getItem(key);
            if (raw) { stored = raw; stored = JSON.parse(raw); break; }
          }
        }
        if (stored) {
          const draft = await readDraft(stored);
          if (cancelled) return;
          verifyEditable(draft);
          replaceEntry(draft.package);
          replaceRelease(draft.release);
          setLineage(draft.lineage);
          setActiveStage(draft.package.content.modules[0].id);
          setDraftBytes(new Blob([JSON.stringify(stored)]).size);
          initialSave.current = revision.current !== "empty";
          setSaveLabel("Saved in this browser");
          setMessage(draft.migrationNotice ?? ("Recovered “" + (draft.package.manifest.title || "Untitled training course") + "” from this browser. Autosave is active. Save/share a copy before moving devices."));
        }
        setBrowserReady(true);
      } catch (error) {
        if (cancelled) return;
        setUnreadable(stored);
        const reason = stored ? STORAGE_RECOVERY_MESSAGE + " " + (error instanceof Error ? error.message : "") :
          "Browser storage is unavailable. Use Save/share draft before closing this page.";
        setStorageLoadError(reason);
        setMessage(reason);
        setSaveLabel("Autosave paused — recovery required");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void restore();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!browserReady || conflict) return;
    if (initialSave.current) { initialSave.current = false; return; }
    setSaveLabel("Saving…");
    setPendingSave(true);
    let current = true;
    const timer = window.setTimeout(() => {
      writes.current = writes.current.then(async () => {
        if (!current) return;
        const draft = await bindReview(makeDraft(packageForExport(entry), release, lineage));
        if (!current) return;
        draft.saveToken = crypto.randomUUID();
        await writeBrowserDraft(draft, revision.current);
        revision.current = savedRevision(draft);
        const compact = JSON.stringify(draft);
        try {
          if (compact.length < 1_500_000) window.localStorage.setItem(DRAFT_STORAGE_KEY, compact);
          else window.localStorage.removeItem(DRAFT_STORAGE_KEY);
          LEGACY_DRAFT_STORAGE_KEYS.forEach((key) => window.localStorage.removeItem(key));
        } catch { /* The IndexedDB copy was saved. */ }
        if (!current) return;
        setPendingSave(false);
        setDraftBytes(new Blob([compact]).size);
        setSaveLabel("Saved in this browser at " + new Date(draft.savedAt).toLocaleTimeString("en-AU", { hour: "numeric", minute: "2-digit" }));
      }).catch((error) => {
        if (error instanceof DraftConflict) {
          setConflict(true);
          setSaveLabel("Autosave paused — another tab saved a newer draft");
        } else {
          setSaveLabel("Browser storage unavailable — download a draft");
        }
      });
    }, (entry.content.assets?.length ?? 0) > 30 ? 900 : 250);
    return () => { current = false; window.clearTimeout(timer); };
  }, [browserReady, conflict, entry, lineage, release]);

  useEffect(() => {
    if (!pendingSave || !draftHasWork) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = true; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [pendingSave, draftHasWork]);

  useEffect(() => {
    if (!entry.content.modules.some((stage) => stage.id === activeStage)) {
      setActiveStage(entry.content.modules[0]?.id ?? "");
    }
  }, [activeStage, entry.content.modules]);

  useEffect(() => {
    if (view === "review" && issueFilter === "error" && counts.errors === 0 && counts.warnings > 0) {
      setIssueFilter("warning");
    }
  }, [counts.errors, counts.warnings, issueFilter, view]);

  // Focus the destination as part of the same commit. A deferred callback
  // can steal the cursor from a field the trainer has already started editing.
  useLayoutEffect(() => {
    if (focusRequest === 0) return;
    const pendingIssue = pendingIssueRef.current;
    let target: HTMLElement | null = null;
    if (pendingIssue && pendingIssue.area === view) {
      target = pendingIssue.targetId ? document.getElementById(pendingIssue.targetId) : null;
      if (!target?.closest(".studio-workspace")) target=null;
      if(target?.id.startsWith("simulation-")) {
        const editor=target.querySelector("details");
        if(editor) editor.open=true;
        target=target.querySelector("textarea")??target;
      }
      if (target) {
        for (let parent = target.closest("details"); parent; parent = parent.parentElement?.closest("details") ?? null) {
          parent.open = true;
        }
      }
    }
    if (!target) {
      target = document.querySelector<HTMLElement>("#studio-main .page-heading h1, #studio-main .instruction-hero h1, #studio-main .empty-panel h1");
    }
    if (target) {
      if (!target.matches("input, textarea, select, button, summary, [tabindex]")) target.tabIndex = -1;
      if (pendingIssue) {
        target.scrollIntoView({ block: "center" });
        target.focus({ preventScroll: true });
      } else {
        target.focus({ preventScroll: true });
        window.scrollTo({ top: 0 });
      }
    } else {
      window.scrollTo({ top: 0 });
    }
    if (pendingIssue) {
      setFocusAnnouncement(`Moved to ${pendingIssue.title}. ${pendingIssue.detail}`);
      pendingIssueRef.current = null;
    } else {
      const label = NAV.find((item) => item.id === view)?.label ?? "Course Workshop";
      setFocusAnnouncement(`${label} step opened.`);
    }
  }, [focusRequest, view]);

  const updateManifest = <K extends keyof TrainingPackage["manifest"]>(key: K, value: TrainingPackage["manifest"][K]) => {
    setEntry((current) => ({ ...current, manifest: { ...current.manifest, [key]: value } }));
  };
  const updateContent = <K extends keyof TrainingPackage["content"]>(key: K, value: TrainingPackage["content"][K]) => {
    setEntry((current) => ({ ...current, content: { ...current.content, [key]: value } }));
  };
  const updateStage = (stageId: string, next: (stage: Module) => Module) => {
    setEntry((current) => ({
      ...current,
      content: { ...current.content, modules: current.content.modules.map((stage) => stage.id === stageId ? next(stage) : stage) },
    }));
  };
  const updateStageQuestion = (stageId: string, key: "questions" | "scenarios", index: number, question: Question | Scenario) => {
    updateStage(stageId, (stage) => {
      const items = [...stage[key]] as Array<Question | Scenario>;
      items[index] = question;
      return { ...stage, [key]: items } as Module;
    });
  };

  const navigateTo = (nextView: View) => {
    pendingIssueRef.current = null;
    setView(nextView);
    setFocusRequest((current) => current + 1);
  };

  const navigateIssue = (issue: AuthoringIssue) => {
    pendingIssueRef.current = issue;
    setView(issue.area);
    if (issue.stageId) setActiveStage(issue.stageId);
    setFocusRequest((current) => current + 1);
  };

  const addCourseStage = () => {
    const next = addStage(entry);
    const stage = next.content.modules.at(-1);
    setEntry(next);
    if (stage) setActiveStage(stage.id);
    setView("stages");
  };

  const deleteStage = (stage: Module) => {
    if (entry.content.modules.length === 1) {
      setMessage("A course must retain at least one section.");
      return;
    }
    const removed = entry.content.slides.filter(s => s.stage === stage.id).map(s => s.n);
    const impact = removalImpact(entry, removed);
    const caseSteps = entry.content.caseStudies.flatMap(study => study.steps.filter(step => step.moduleId === stage.id));
    if (!window.confirm(`Remove Section ${stage.number}, “${stage.title || stage.id}”, its linked support content, ${removed.length} slides and ${caseSteps.length} case steps?` + impact.warning)) return;
    setEntry(removeStage(impact.entry, stage.id));
  };

  const changeStageId = (oldId: string, value: string) => {
    const nextId = slugify(value);
    if (nextId && nextId !== oldId && entry.content.modules.some((stage) => stage.id === nextId)) {
      setMessage(`“${nextId}” is already used by another course section. Choose a different stable section id.`);
      return;
    }
    setEntry((current) => renameStageId(current, oldId, nextId));
    if (nextId) setActiveStage(nextId);
  };

  const handleImport = async (file: File | undefined) => {
    if (!file) return;
    try {
      const imported = await readDraft(await readJsonFile(file));
      verifyEditable(imported);
      if ((draftHasWork || storageLoadError) && !window.confirm(`Load “${file.name}” and replace the current browser draft? Download the current draft first if you may need it again.`)) return;
      replaceEntry(imported.package);
      setRelease(imported.release);
      setLineage(imported.lineage);
      setActiveStage(imported.package.content.modules[0]?.id ?? "");
      setStorageLoadError("");
      setBrowserReady(true);
      setIssueFilter("error");
      setView("instructions");
      setTestRun(crypto.randomUUID());
      setMessage(`Loaded ${file.name}. ${imported.migrationNotice ?? "Review the checks before exporting."}`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      if (importRef.current) importRef.current.value = "";
    }
  };

  const startBlankCourse = (destination: View) => {
    const recoveringUnreadableDraft = Boolean(storageLoadError);
    if ((recoveringUnreadableDraft || draftHasWork) && !window.confirm(recoveringUnreadableDraft ? "A browser-saved draft could not be opened. Start a new blank course and deliberately replace that saved copy? Load a downloaded draft instead if you may need the earlier work." : "Start a new blank course? Your current draft will be replaced. Download it first if you may need this work again.")) return;
    const fresh = createStarterPackage();
    replaceEntry(fresh);
    setRelease({ ...EMPTY_RELEASE_CHECKLIST });
    setLineage(createDraftLineage());
    setActiveStage(fresh.content.modules[0].id);
    setStorageLoadError("");
    setBrowserReady(true);
    setIssueFilter("error");
    setView(destination);
    setMessage(recoveringUnreadableDraft ? "Started a new blank course and replaced the unreadable browser draft. Autosave is active again." : untouchedDraft ? "Blank course ready. Start with Course setup." : "Started a new blank course. The previous local draft was replaced.");
  };

  const cloneTemplate = async (template: TrainingPackage) => {
    if ((storageLoadError || draftHasWork) && !window.confirm(storageLoadError ? `A browser-saved draft could not be opened. Start from “${template.manifest.title}” and deliberately replace that saved copy? Load a downloaded draft instead if you may need the earlier work.` : `Start a new editable course from “${template.manifest.title}”? Your current draft will be replaced, so download it first if needed.`)) return;
    const startedAt = performance.now();
    setCloneProgress(`Preparing ${template.manifest.title}…`);
    await new Promise<void>((resolve) => window.requestAnimationFrame(() => window.requestAnimationFrame(() => resolve())));
    setCloneProgress(`Copying ${template.content.modules.length} course ${pluralize(template.content.modules.length, "section")} and ${template.content.slides.length} source ${pluralize(template.content.slides.length, "slide")}…`);
    await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
    const clone = structuredClone(template);
    clone.content.modules = clone.content.modules.map(m => {
      const key = m.illustration ?? template.manifest.id + ":" + m.id;
      return {...m, illustration: key, templateIllustration: m.templateIllustration ?? key};
    });
    const origin = createDraftLineage("clone", { packageId: template.manifest.id, packageVersion: template.manifest.version });
    clone.manifest = {
      ...clone.manifest,
      id: template.manifest.id.slice(0, 44) + "-adapted-" + origin.draftId.slice(-8),
      title: `Adapted ${template.manifest.title}`,
      version: "0.1.0",
      status: "draft",
      reviewed: "",
    };
    delete clone.manifest.sourceContext;
    clone.content.contentReviewed = "";
    clone.content.sources = clone.content.sources.map((source) => ({ ...source, checked: "" }));
    clone.qualityProfile = workshopQualityProfile(clone.content.modules.length, clone.manifest.format === "awareness");
    replaceEntry(clone);
    setRelease({ ...EMPTY_RELEASE_CHECKLIST });
    setLineage(origin);
    setActiveStage(clone.content.modules[0]?.id ?? "");
    setStorageLoadError("");
    setBrowserReady(true);
    setIssueFilter("error");
    setView("setup");
    setMessage(`Created a separate draft from ${template.manifest.title}. The published original was not changed. Give this adaptation its own stable id and complete a fresh review.`);
    const minimumProgressTime = template.content.slides.length > 20 ? 400 : 120;
    const remaining = minimumProgressTime - (performance.now() - startedAt);
    if (remaining > 0) await new Promise<void>((resolve) => window.setTimeout(resolve, remaining));
    setCloneProgress("");
  };

  const downloadPortableDraft = async () => {
    const draft = await exportDraft(entry, release, lineage);
    setLineage(current => current === lineage ? draft.lineage : current);
    if (conflict || !browserReady) setPendingSave(false);
    setMessage(`Saved portable draft ${draft.lineage.draftId}, revision ${draft.lineage.revision}. Anyone who loads it can continue from this exact checkpoint.`);
  };

  const [testRun, setTestRun] = useState(() => crypto.randomUUID());
  const [help, setHelp] = useState<HelpStart | null>(null);
  const [tools,setTools]=useState<ToolView|null>(null);
  const [editKey,bump]=useState(0);
  const [revisionKey,refreshFields]=useState(0);
  const resume=lastField(lineage.draftId,entry);
  const nextEdit=suggestedIssue(issues,currentStage.id,view);
  function stepBack(kind:"undo"|"redo"){
    const saved=history[kind];
    if (!saved) return;
    history.move(kind,activeStage);
    setRelease(retireChecks);
    setActiveStage(saved.section);
    refreshFields(i=>i+1);
    setMessage(kind==="undo"?"Edit undone. Review confirmations are not restored.":"Edit redone. Review confirmations are not restored.");
  }
  const editCopy=(next:TrainingPackage,id:string,destination?:EditDestination)=>{
    setTools(null);
    setEntry(next);
    if(destination){
      navigateIssue({id:"tool-edit",severity:"note",area:destination.area,stageId:id,targetId:destination.targetId,title:"updated content",detail:destination.message});
      setMessage(destination.message);
      return;
    }
    setActiveStage(id);
    navigateTo("stages");
    setMessage("Updated the working copy. Review numbering, slide locators, wording and assessment links before releasing.");
  };
  const openCourse=async(d:LoadedDraft)=>{
    verifyEditable(d);
    const saved=await bindReview(makeDraft(packageForExport(d.package),d.release,d.lineage));
    saved.saveToken=crypto.randomUUID();
    await writeBrowserDraft(saved,revision.current);
    revision.current=savedRevision(saved);
    initialSave.current=true;
    const json=JSON.stringify(saved);
    setDraftBytes(new Blob([json]).size);
    try {if(json.length<1_500_000) localStorage.setItem(DRAFT_STORAGE_KEY,json);else localStorage.removeItem(DRAFT_STORAGE_KEY);}catch { /* Primary copy was saved. */ }
    setTools(null);
    replaceEntry(d.package);
    replaceRelease(d.release);
    setPendingSave(false);
    setSaveLabel("Saved in this browser");
    setLineage(d.lineage);
    setActiveStage(d.package.content.modules[0].id);
    setIssueFilter("error");
    setTestRun(crypto.randomUUID());
    navigateTo("setup");
    setMessage(d.migrationNotice??"Opened a saved or guided draft. Check the course setup before continuing.");
  };
  const partial = useMemo(() => view === "stages" && currentStage && entry.content.modules.length > 1 ?
    sectionPreview(entry, currentStage.id) : undefined, [entry, view, currentStage]);
  const launchPreview = (sample: TrainingPackage, key: string, fromHelp = false) => {
    const tab = window.open("about:blank", "_blank");
    if (!tab) {
      if (fromHelp) return false;
      setMessage("The preview could not open. Allow pop-ups for Course Workshop and try again.");
      window.scrollTo({ top: 0 });
      return;
    }
    tab.opener = null;
    const html = learnerHtml(sample, key);
    if (location.protocol === "file:") {
      // A blob:null document cannot access local storage. Inherit the offline
      // editor's origin but isolate all progress via the preview prefix.
      // Only the bundled player template + escaped JSON may be written here.
      tab.document.open();
      tab.document.write(html);
      tab.document.close();
      return true;
    }
    const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
    tab.location.replace(url);
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return true;
  };
  const preview = () => {
    if (contentReady) launchPreview(entry, testRun + "-" + lineage.draftId);
  };
  const reference = <LearnerReference key={view} entry={entry} stage={currentStage} view={view} canPreview={contentReady} onPreview={preview} />;

  const renderInstructions = () => (
    <div className="workspace-stack instructions-page">
      {resume && <button type="button" className="secondary resume-work" aria-label="Resume editing" aria-describedby="resume-location" onClick={()=>navigateIssue(resume)}>
        Resume editing <span id="resume-location">· {NAV.find(n=>n.id===resume.area)?.label}{resume.title?" · "+resume.title:""}</span>
      </button>}
      <div className="instruction-hero">
        <div>
          <span className="eyebrow">Start here · Course Workshop {__STUDIO_VERSION__}</span>
          <h1>Create or continue a course</h1>
          <p>Start with one decision you want someone to make at work.</p>
          <div className="wt-actions">
            <button type="button" className="secondary" onClick={() => setTools("plan")}>Start from a guided plan</button>
            <button type="button" className="secondary" onClick={() => setHelp("worked")}>Explore a worked mini-course</button>
          </div>
        </div>
        <div className="instruction-principle">
          <strong>Returning to a draft?</strong>
          <p>Autosave stays in this browser. Use Save/share draft to take a copy with you.</p>
          <div className="wt-actions">
            <button type="button" className="secondary" onClick={()=>setTools("library")}>My courses &amp; history</button>
            <button type="button" className="secondary" onClick={() => importRef.current?.click()}><Upload size={16}/>Open saved JSON</button>
          </div>
        </div>
      </div>

      <div className="first-pass-grid" role="region" aria-label="Quick start">
        {quickStart.map(([name, detail], i) => <article key={name}>
          <span>{i + 1}</span><div><strong>{name}</strong><p>{detail}</p></div>
        </article>)}
      </div>
      <Card title="Start blank or adapt an example" eyebrow="New draft">
        <p className="section-intro">Save your current draft first. Cloning makes an editable copy and leaves the published course unchanged.</p>
        <div className="template-grid start-options">
          <article><span className="pill">Blank course</span><h3>Start from a clean structure</h3><p>One standard section. Add more as you go.</p><dl><div><dt>Course section</dt><dd>1 starter</dd></div><div><dt>Review</dt><dd>Fresh record</dd></div></dl><button type="button" className="primary" onClick={() => startBlankCourse("setup")}><Plus size={17} />Start blank course</button></article>
          {__COURSE_TEMPLATES__.map((template) => <article key={template.manifest.id}><span className="pill">Published template</span><h3>{template.manifest.title}</h3><p>{template.manifest.subtitle}</p><dl><div><dt>{pluralize(template.content.modules.length, "Course section")}</dt><dd>{template.content.modules.length}</dd></div><div><dt>Deck</dt><dd>{template.content.slides.length ? `${template.content.slides.length} ${pluralize(template.content.slides.length, "slide")}` : "None"}</dd></div><div><dt>Version</dt><dd>{template.manifest.version}</dd></div></dl><button type="button" className="secondary" onClick={() => cloneTemplate(template)}><Library size={17} />Clone as new course</button></article>)}
        </div>
      </Card>

      {reference}
      <details className="lesson-format">
        <summary>Plan your course · five questions</summary>
        <ol className="blueprint-list">
          <li><strong>Audience</strong><span>Who needs this and what do they already know?</span></li>
          <li><strong>Outcome</strong><span>What should they decide, produce or demonstrate?</span></li>
          <li><strong>Sources</strong><span>Which material supports your teaching?</span></li>
          <li><strong>Sequence</strong><span>Is one section enough? If not, what comes next?</span></li>
          <li><strong>Evidence</strong><span>What would show that they can do the task?</span></li>
        </ol>
      </details>
      <details className="lesson-format">
        <summary>Explore the seven Workshop screens</summary>
        <ol className="workflow-list">
          {NAV.map(({id, label}, i) => <li key={id}><span>{i+1}</span><div><strong>{label}</strong><p>{pageHelp[id].task}</p></div></li>)}
        </ol>
      </details>
      <details className="lesson-format">
        <summary>How sources, sections and results connect</summary>
        <div className="connection-map">
          {connections.map(([label, detail]) => <div key={label}><strong>{label}</strong><span>{detail}</span></div>)}
        </div>
      </details>
      <section className="release-boundary">
        <AlertTriangle size={22}/>
        <div><strong>Before you share</strong>
          <p>After approval, share one offline HTML course, host it at its own URL or add it to the combined catalogue. Anything hosted publicly can be downloaded. Check the audience and permissions first.</p>
        </div>
      </section>
      <details className="lesson-format"><summary>For release custodians · install or host an approved package</summary>
        <div className="offline-flow">
          <FolderGit2 size={25} />
          <div>
            <p>Open <code>Course-Authoring-Studio.html</code> from the copied repository. Author and export in the browser. A release custodian with Node.js can then inspect or install the exported package:</p>
            <pre tabIndex={0} aria-label="Offline release commands"><code>{`npm ci
npm run course:inspect -- path/to/course-package.zip
npm run course:install -- path/to/course-package.zip
# or host it at its own URL without adding it to the catalogue
npm run course:host -- path/to/course-package.zip
npm run verify`}</code></pre>
            <p>GitHub is only needed when the approved repository changes are deliberately pushed for online publication.</p>
          </div>
        </div>
      </details>

    </div>
  );

  const renderSetup = () => (
    <div className="workspace-stack">
      <div className="page-heading">
        <span className="eyebrow">2 · Course setup</span>
        <h1>Name the course and anchor it to its source</h1>
        <p>The source fields are part of the teaching design, not filing. They distinguish governing material from the explanation the course adds.</p>
      </div>
      <StepConnection>Course identity controls filenames, storage and learner headings. Source ids become the links used later in lesson attributions, field-guide references and imported media. Keep both kinds of id stable after release.</StepConnection>
      <Card title="Course identity" eyebrow="What learners will see">
        <div className="form-grid">
          <InputField id="manifest-title" label="Course title" required value={entry.manifest.title} onChange={(value) => {
            const suggest = (title: string) => (slugify(title).slice(0, 54).replace(/-+$/, "") || "course") + "-" + lineage.draftId.slice(-8);
            const wasDefault = entry.manifest.id === "new-course" || (lineage.revision === 1 && entry.manifest.status !== "available" && entry.manifest.id === suggest(entry.manifest.title));
            setEntry((current) => ({
              ...current,
              manifest: { ...current.manifest, title: value, id: wasDefault ? suggest(value) : current.manifest.id },
            }));
          }} />
          <StableId id="manifest-id" label="Stable course id" value={entry.manifest.id} onCommit={value => updateManifest("id", value)} hint="A unique id keeps learner progress separate. Use lowercase words and hyphens. Keep it unchanged after release." />
          <InputField id="manifest-subtitle" label="Subtitle" required value={entry.manifest.subtitle} onChange={(value) => updateManifest("subtitle", value)} />
          <InputField id="manifest-publisher" label="Publisher / owning team" required value={entry.manifest.publisher} onChange={(value) => updateManifest("publisher", value)} />
          <InputField id="manifest-version" label="Content version" required value={entry.manifest.version} onChange={(value) => updateManifest("version", value)} hint="Semantic version, such as 0.1.0 or 1.0.0" />
          <label className="field"><span>Status</span><select id="manifest-status" value={entry.manifest.status} onChange={(event) => updateManifest("status", event.target.value as TrainingPackage["manifest"]["status"])}><option value="draft">Draft — still being written</option><option value="in-development">In development — under review</option><option value="available">Available — approved for learners</option><option value="retired">Retired — no new delivery</option></select><small>Status is metadata. Final outputs also require all checks and release confirmations.</small></label>
          <TextAreaField label="Source guidance (optional)" value={entry.manifest.sourceContext ?? ""} onChange={value => updateManifest("sourceContext", value || undefined)} hint="Explain which sources govern decisions and which give examples. This appears on Sources." rows={3} />
          <InputField label="Source author (optional)" value={entry.manifest.sourceAuthor ?? ""} onChange={(value) => updateManifest("sourceAuthor", value || undefined)} />
        </div>
        <TextAreaField id="manifest-source" label="Governing source description" value={entry.manifest.source} onChange={(value) => updateManifest("source", value)} hint="Name the departmental material, standard or evidence base the course is built from" />
        <TextAreaField id="manifest-summary" label="Course summary" value={entry.manifest.summary} onChange={(value) => updateManifest("summary", value)} rows={3} hint="What capability this course builds and why it matters" />
        <InputField id="manifest-arc" label="Learning arc" value={entry.manifest.arc} onChange={(value) => updateManifest("arc", value)} hint="For example: From uncertain evidence to an approved handover" />
      </Card>
      <div id="source-register"><Card title="Source register" eyebrow="Evidence and authority" actions={<EmptyButton onClick={() => updateContent("sources", [...entry.content.sources, { id: nextNumericId("source", entry.content.sources.map((item) => item.id)), title: "", publisher: "", note: "", checked: "" }])}>Add source</EmptyButton>}>
        <GuidancePanel title="What counts as a checked source?">
          <p>Record the checked date only after someone has opened the named source, confirmed the relevant version and checked that the course uses it accurately. Adding a source to this form is not itself verification.</p>
          <p>For a learner link, use the direct, substantive resource: the governing document, openly readable full text, or a credible guide that explains the evidence and how to apply it. Do not use a search result, catalogue or database record, abstract-only page, generic home page or sign-in-gated course.</p>
        </GuidancePanel>
        <div className="source-list">
          {entry.content.sources.map((sourceItem, index) => {
            const lessonUses = entry.content.modules.reduce((total, stage) => total + stage.sections.filter((section) => section.sourceIds?.includes(sourceItem.id)).length, 0);
            const guideUses = entry.content.fieldGuide.filter((guide) => guide.sourceIds.includes(sourceItem.id)).length;
            const mediaUses = (entry.content.assets ?? []).filter((asset) => asset.sourceId === sourceItem.id).length;
            const detailsComplete = Boolean(sourceItem.id.trim() && sourceItem.title.trim() && sourceItem.publisher.trim() && sourceItem.note.trim());
            return <details className="source-editor" key={`source-${index}`} open={entry.content.sources.length === 1 || !detailsComplete ? true : undefined}>
              <summary>
                <span className="source-number">{index + 1}</span>
                <span className="source-summary-title"><strong>{sourceItem.title.trim() || "Untitled source"}</strong><small>{sourceItem.id.trim() || "Source id missing"}</small></span>
                <span className="linkage-summary" aria-label={`Source ${index + 1} connection summary`}>
                  <span className={detailsComplete ? sourceItem.checked?.trim() ? "linked" : "pending" : "incomplete"}>{detailsComplete ? sourceItem.checked?.trim() ? `Checked ${sourceItem.checked}` : "Details complete · check pending" : "Source details incomplete"}</span>
                  <span>{lessonUses} lesson part{lessonUses === 1 ? "" : "s"}</span>
                  <span>{guideUses} guide entr{guideUses === 1 ? "y" : "ies"}</span>
                  <span>{mediaUses} media item{mediaUses === 1 ? "" : "s"}</span>
                </span>
                <span className="source-summary-action">Edit <ChevronRight size={16} aria-hidden="true" /></span>
              </summary>
              <div className="source-editor-body">
                <div className="form-grid">
                <StableId id={`source-${index}-id`} label="Source id" value={sourceItem.id} hint="The stable link used by lessons, the field guide and media. Do not rename after release." onCommit={(value) => {
                  if (entry.content.sources.some(s => s.id === value)) { setMessage("That source id is already used. The original id and links have been kept."); return; }
                  setEntry((current) => renameSourceId(current, sourceItem.id, value));
                }} />
                <InputField id={`source-${index}-title`} label="Title" value={sourceItem.title} hint="The source name learners will see in attribution chips." onChange={(value) => {
                  const sources = [...entry.content.sources]; sources[index] = { ...sourceItem, checked:"", title: value }; updateContent("sources", sources);
                }} />
                <InputField id={`source-${index}-publisher`} label="Publisher" value={sourceItem.publisher} hint="The organisation or authority responsible for the source." onChange={(value) => {
                  const sources = [...entry.content.sources]; sources[index] = { ...sourceItem, checked:"", publisher: value }; updateContent("sources", sources);
                }} />
                <InputField id={`source-${index}-checked`} label="Checked" value={sourceItem.checked ?? ""} hint="Enter only after opening the source and confirming the version and course use." onChange={(value) => {
                  const sources = [...entry.content.sources]; sources[index] = { ...sourceItem, checked: value }; updateContent("sources", sources);
                }} />
                <InputField id={`source-${index}-review-by`} label="Review by (optional)" type="date" value={sourceItem.reviewBy??""} hint="When to revisit this source. Changing the URL, publisher or title clears the previous verification date." onChange={value=>{
                  const sources=[...entry.content.sources];sources[index]={...sourceItem,reviewBy:value||undefined};updateContent("sources",sources);
                }}/>
                <InputField id={`source-${index}-url`} label="URL (optional)" type="url" hint="Open the exact link first. Learners must reach substantive public content without searching or signing in; PubMed/database records are blocked." value={sourceItem.url ?? ""} onChange={(value) => {
                  const sources = [...entry.content.sources]; sources[index] = { ...sourceItem, checked:"", url: value || undefined }; updateContent("sources", sources);
                }} />
                </div>
                {sourceItem.url && /^https:\/\//i.test(sourceItem.url) && <a className="source-open-link" href={sourceItem.url} target="_blank" rel="noreferrer">Open this source to check it <ExternalLink size={15} aria-hidden="true" /><span className="visually-hidden"> (opens in a new tab)</span></a>}
                <TextAreaField id={`source-${index}-note`} label="How this source is used" hint="State whether it governs the course, supports a claim, supplies a worked example or provides comparison practice." value={sourceItem.note} onChange={(value) => {
                  const sources = [...entry.content.sources]; sources[index] = { ...sourceItem, note: value }; updateContent("sources", sources);
                }} rows={3} />
                {entry.content.sources.length > 1 && <button type="button" className="text-danger" onClick={() => {
                  if (lessonUses + guideUses + mediaUses || entry.content.modules.some(m => m.sections.some(part => part.sourceReferences?.some(ref => ref.sourceId === sourceItem.id))) || entry.content.fieldGuide.some(g => g.sourceReferences?.some(ref => ref.sourceId === sourceItem.id))) {
                    window.alert("This source is in use. Unlink it in Teach, Apply & reference or Media before removing it.");
                    return;
                  }
                  if (window.confirm("Remove this source from the draft?")) updateContent("sources", entry.content.sources.filter((_, sourceIndex) => sourceIndex !== index));
                }}><Trash2 size={16} aria-hidden="true" /> Remove source</button>}
              </div>
            </details>;
          })}
        </div>
      </Card></div>
    </div>
  );

  const renderStages = () => {
    if (!currentStage) return <div className="empty-panel"><h1>No course section</h1><EmptyButton onClick={addCourseStage}>Add the first course section</EmptyButton></div>;
    const stage = currentStage;
    const spot=partial??(contentReady?entry:undefined);
    const linkedDiagnostics = entry.content.diagnosticQuestions.filter((item) => item.moduleId === stage.id).length;
    const linkedCards = entry.content.flashcards.filter((item) => item.moduleId === stage.id).length;
    const linkedGlossary = entry.content.glossary.filter((item) => item.moduleId === stage.id).length;
    const linkedContrasts = entry.content.contrasts.filter((item) => item.moduleId === stage.id).length;
    const linkedCaseSteps = entry.content.caseStudies.reduce((total, study) => total + study.steps.filter((step) => step.moduleId === stage.id).length, 0);
    const linkedSlides = entry.content.slides.filter((slide) => slide.stage === stage.id).length;
    // Older Workshop drafts stored the former generic 300/100 profile. Treat
    // that shape as the Workshop baseline so its editor and its exported
    // package agree after the lighter baseline was introduced.
    const storedProfile = entry.qualityProfile;
    const qualityProfile = storedProfile && storedProfile.minimumAssignmentCriteria === 2 &&
      storedProfile.minimumWorkedReasoningPassages === 0 && storedProfile.minimumCaseStageCoverage === 0
      ? workshopQualityProfile(entry.content.modules.length,entry.manifest.format==="awareness")
      : storedProfile ?? workshopQualityProfile(entry.content.modules.length,entry.manifest.format==="awareness");
    return (
      <div className="workspace-stack">
        <div className="page-heading with-action">
          <div><span className="eyebrow">3 · Teach</span><h1>Edit a section</h1></div>
          <EmptyButton onClick={addCourseStage}>Add course section</EmptyButton>
        </div>
        <StageTabs entry={entry} active={stage.id} setActive={setActiveStage} />
              <details className="section-ops"><summary>Organise this section</summary>
          <p>Moves keep linked content together. Copies get new question and section identifiers and refer to the same source slides. Check any numbers written in the text.</p>
          <div className="wt-actions">
            {[-1,1].map(step=><button className="secondary" type="button" key={step} disabled={!entry.content.modules[stage.number-1+step]} onClick={()=>setEntry(refreshLinks({...entry,content:{...entry.content,modules:moved(entry.content.modules,stage.number-1,stage.number-1+step)}}))}>{step<0?"Move earlier":"Move later"}</button>)}
            <button className="secondary" type="button" onClick={()=>{try{const next=reuse(entry,entry,stage);editCopy(next,next.content.modules.at(-1)!.id);}catch(e){setMessage(String(e));}}}>Duplicate section</button>
            <button className="secondary" type="button" onClick={()=>setTools("reuse")}>Reuse from another course</button>
          </div>
        </details>
        <StepConnection>The active course section is the shared anchor for Teach, Reinforce, case steps and media. Changing its stable id updates those links together; changing its learner-facing title does not break them.</StepConnection>
        {!spot && <p>Finish this section’s required content to preview individual lesson parts and activities. Use Outline to find missing items.</p>}
        {entry.content.modules.length > 1 && <div className="trial-row"><button type="button" className="secondary" disabled={!partial} onClick={() => partial && launchPreview(partial, testRun + "-" + lineage.draftId + "-" + stage.id + "-section")}><Eye size={16}/>Try this section</button><small>{partial ? "Opens a separate one-section preview with its own test results." : "Finish course setup and this section’s Teach and Reinforce fields to try it on its own."}</small></div>}
        {reference}
        <div className="stage-linkage-summary" aria-label={`Connections for Section ${stage.number}`}>
          <strong>Connected to this section</strong>
          <span>{linkedDiagnostics} diagnostic{linkedDiagnostics === 1 ? "" : "s"}</span>
          <span>{linkedCards} review card{linkedCards === 1 ? "" : "s"}</span>
          <span>{linkedGlossary} glossary entr{linkedGlossary === 1 ? "y" : "ies"}</span>
          <span>{linkedContrasts} contrast{linkedContrasts === 1 ? "" : "s"}</span>
          <span>{linkedCaseSteps} case step{linkedCaseSteps === 1 ? "" : "s"}</span>
          <span>{linkedSlides} source slide{linkedSlides === 1 ? "" : "s"}</span>
          <span>{stage.visualAssetId ? "Custom section visual" : stage.illustration === "none" ? "No illustration" : stage.illustration?.includes(":") ? "Template diagram" : "Default section illustration"}</span>
        </div>
        <Card title={`Section ${stage.number}: ${stage.title || "Untitled"}`} eyebrow="Identity and outcome" actions={<button type="button" className="icon-danger" title="Remove course section" aria-label={`Remove Section ${stage.number}`} onClick={() => deleteStage(stage)}><Trash2 size={18} /></button>}>
          <GuidancePanel title="Show a well-shaped course section">
            <p><strong>Outcome:</strong> “Assess whether the evidence supports closing the project and identify the next accountable action.”</p>
            <p><strong>Core idea:</strong> One memorable explanation—not a list of topics. Each lesson part should establish, demonstrate or apply that idea.</p>
          </GuidancePanel>
          <div className="form-grid">
            <StableId id={`stage-${stage.id}-id`} label="Stable section id" value={stage.id} onCommit={(value) => changeStageId(stage.id, value)} hint="Used by questions, progress and support content" />
            <InputField id={`stage-${stage.id}-title`} label="Title" value={stage.title} onChange={(value) => updateStage(stage.id, (item) => ({ ...item, title: value }))} />
            <InputField id={`stage-${stage.id}-subtitle`} label="Subtitle" value={stage.subtitle} onChange={(value) => updateStage(stage.id, (item) => ({ ...item, subtitle: value }))} />
            <div className="read-only-field"><span>Source deck coverage</span><strong>{stage.slides || "No deck slides assigned"}</strong><small>Assign imported slides to this section in Media & source deck. The learner reference is updated automatically.</small></div>
          </div>
          <TextAreaField id={`stage-${stage.id}-outcome`} label="Learning outcome" value={stage.outcome} onChange={(value) => updateStage(stage.id, (item) => ({ ...item, outcome: value }))} rows={2} hint="Start with an observable verb: assess, distinguish, decide, produce…" />
          <TextAreaField id={`stage-${stage.id}-core-idea`} label="The idea to keep" value={stage.coreIdea} onChange={(value) => updateStage(stage.id, (item) => ({ ...item, coreIdea: value }))} rows={3} hint="The one explanation worth remembering after the detail fades" />
        </Card>
        <div id={`stage-${stage.id}-sections`}><Card title="Lesson parts" eyebrow={`${stage.sections.reduce((sum, section) => sum + wordCount(section.body), 0)} of ${qualityProfile.minimumStageBodyWords} minimum body words`} actions={<EmptyButton onClick={() => updateStage(stage.id, (item) => ({ ...item, sections: [...item.sections, { heading: "", body: "", sourceIds: [] }] }))}>Add lesson part</EmptyButton>}>
          <GuidancePanel title="Show a useful lesson-part pattern">
            <p>Start with the decision or problem, explain the principle in plain language, then demonstrate it with a realistic example. Cite the source supporting the claim—not merely a source related to the general topic.</p>
          </GuidancePanel>
          <div className="lesson-list">
            {stage.sections.map((section, index) => (
              <section className="lesson-editor" key={stage.id+":"+editKey+":"+index}>
                <header><strong>{index + 1}</strong><h3>{section.heading || "Untitled lesson part"}</h3>{stage.sections.length > 2 && <button type="button" className="icon-danger" aria-label={`Remove lesson part ${index + 1}`} onClick={() => updateStage(stage.id, (item) => ({ ...item, sections: item.sections.filter((_, sectionIndex) => sectionIndex !== index) }))}><Trash2 size={17} /></button>}</header>
                <SpotPreview entry={spot} section={stage.id} target={index} label={"lesson part "+(index+1)}/>
                <OrderActions label={"lesson part "+(index+1)} total={stage.sections.length} index={index} change={step=>{
                  bump(k=>k+1);
                  updateStage(stage.id,s=>({...s,sections:step?moved(s.sections,index,index+step):[...s.sections.slice(0,index+1),structuredClone(section),...s.sections.slice(index+1)]}));
                }}/>
                <InputField id={`stage-${stage.id}-section-${index}-heading`} label="Heading" value={section.heading} onChange={(value) => updateStage(stage.id, (item) => {
                  const sections = [...item.sections]; sections[index] = { ...section, heading: value }; return { ...item, sections };
                })} />
                <TextAreaField id={`stage-${stage.id}-section-${index}-body`} label="Explanation" value={section.body} onChange={(value) => updateStage(stage.id, (item) => {
                  const sections = [...item.sections]; sections[index] = { ...section, body: value }; return { ...item, sections };
                })} rows={8} />
                <TextAreaField label="Worked example (optional)" value={section.example ?? ""} onChange={(value) => updateStage(stage.id, (item) => {
                  const sections = [...item.sections]; sections[index] = { ...section, example: value || undefined }; return { ...item, sections };
                })} rows={3} />
                <details className="lesson-format" id={`stage-${stage.id}-section-${index}-format`}>
                  <summary>Bullet list and table · {section.bullets?.length ?? 0} bullets · {section.table ? "Table included" : "No table"}</summary>
                  <EditableText label="Bullet points (one per line)" rows={4} value={(section.bullets ?? []).join("\n")}
                    onChange={value => updateStage(stage.id, item => ({...item, sections:item.sections.map((part, i) => i === index ? {...part, bullets:value.split("\n")} : part)}))} />
                  <TableFields table={section.table} onChange={table => updateStage(stage.id, item => ({...item, sections:item.sections.map((part, i) => i === index ? {...part, table} : part)}))} />
                </details>
                <fieldset id={`stage-${stage.id}-section-${index}-source`} className="source-picker"><legend>Sources for this lesson part</legend><p>Selecting a source displays its attribution in the lesson. Add a locator when the claim comes from a particular page, section or imported slide.</p>{entry.content.sources.map((sourceItem) => {
                  const selected = (section.sourceIds ?? []).includes(sourceItem.id);
                  const reference = section.sourceReferences?.find((item) => item.sourceId === sourceItem.id);
                  return <div className="source-reference-editor" key={sourceItem.id}><label><input type="checkbox" checked={selected} onChange={(event) => updateStage(stage.id, (item) => {
                    const sections = [...item.sections];
                    const currentSection = sections[index];
                    const currentIds = currentSection.sourceIds ?? [];
                    const sourceIds = event.target.checked ? [...currentIds, sourceItem.id] : currentIds.filter((id) => id !== sourceItem.id);
                    const sourceReferences = event.target.checked ? currentSection.sourceReferences : (currentSection.sourceReferences ?? []).filter((item) => item.sourceId !== sourceItem.id);
                    sections[index] = { ...currentSection, sourceIds, sourceReferences };
                    return { ...item, sections };
                  })} /><span>{sourceItem.title || `${sourceItem.id} — incomplete`}</span></label>{selected && <div className="form-grid"><InputField label="Page, section or locator" value={reference?.locator ?? ""} onChange={(value) => updateStage(stage.id, (item) => {
                    const sections = [...item.sections];
                    const currentSection = sections[index];
                    const references = (currentSection.sourceReferences ?? []).filter((item) => item.sourceId !== sourceItem.id);
                    references.push({ ...reference, sourceId: sourceItem.id, locator: value || undefined, slideNumbers: reference?.slideNumbers });
                    sections[index] = { ...currentSection, sourceReferences: references };
                    return { ...item, sections };
                  })} /><SlideReferencePicker slides={entry.content.slides} assets={entry.content.assets ?? []} sourceId={sourceItem.id} pending={reference?.removedSlides?.join(", ")} onConfirm={() => updateStage(stage.id, item => ({...item, sections:item.sections.map((part, i) => i !== index ? part : {...part, sourceReferences:part.sourceReferences?.map(r => r.sourceId === sourceItem.id ? {...r, removedSlides:undefined} : r)})}))} value={reference?.slideNumbers} onChange={(slideNumbers) => updateStage(stage.id, (item) => {
                    const sections = [...item.sections];
                    const currentSection = sections[index];
                    const references = (currentSection.sourceReferences ?? []).filter((item) => item.sourceId !== sourceItem.id);
                    references.push({ ...reference, sourceId: sourceItem.id, locator: reference?.locator, slideNumbers: slideNumbers.length ? slideNumbers : undefined });
                    sections[index] = { ...currentSection, sourceReferences: references };
                    return { ...item, sections };
                  })} /></div>}</div>;
                })}</fieldset>
              </section>
            ))}
          </div>
        </Card></div>
        <div id={`stage-${stage.id}-questions`}><Card title="Knowledge questions" eyebrow={`${stage.questions.length} in this course section`} actions={<EmptyButton onClick={() => updateStage(stage.id, (item) => ({ ...item, questions: [...item.questions, blankQuestion(item.id, nextNumericId(`${item.id}-question`, item.questions.map((question) => question.id)))] }))}>Add question</EmptyButton>}>
          <SpotPreview entry={spot} section={stage.id} target=".knowledge-check" label="knowledge check"/>
          {stage.questions.map((question, index) => <QuestionEditor key={question.id} question={question} label={`Question ${index + 1}`} operations={<OrderActions label={"question "+(index+1)} total={stage.questions.length} index={index} change={step=>updateStage(stage.id,s=>({...s,questions:step?moved(s.questions,index,index+step):[...s.questions.slice(0,index+1),copyQuestion(question),...s.questions.slice(index+1)]}))}/>} onChange={(next) => updateStageQuestion(stage.id, "questions", index, next)} onRemove={stage.questions.length > 4 ? () => updateStage(stage.id, (item) => ({ ...item, questions: item.questions.filter((_, itemIndex) => itemIndex !== index) })) : undefined} />)}
        </Card></div>
        <Card title="Additional quiz questions" eyebrow="Included in the learner question pool" actions={<EmptyButton onClick={() => updateContent("supplementaryQuestions", [...entry.content.supplementaryQuestions, blankQuestion(stage.id, nextNumericId(stage.id + "-extra", packageForExport(entry).content.practiceQuestions.map(q => q.id)))])}>Add extra question</EmptyButton>}>
          <p>These optional questions can appear on any attempt, alongside the main knowledge questions. Review them when adapting a template.</p>
          {entry.content.supplementaryQuestions.filter(q => q.moduleId === stage.id).map((q,i) =>
            <QuestionEditor key={q.id} question={q} label={"Extra question " + (i+1)}
              onChange={next => updateContent("supplementaryQuestions", entry.content.supplementaryQuestions.map(old => old.id === q.id ? next : old))}
              onRemove={() => updateContent("supplementaryQuestions", entry.content.supplementaryQuestions.filter(old => old.id !== q.id))} />)}
        </Card>
        <div id={`stage-${stage.id}-scenarios`}><Card title="Decision scenarios" eyebrow={entry.manifest.format==="awareness"?"One applied choice minimum":"Two applied choices are required"}>
          <SpotPreview entry={spot} section={stage.id} target=".scenario-panel" label="scenarios"/>
          {stage.scenarios.map((scenario, index) => <QuestionEditor key={scenario.id} question={scenario} label={`Scenario ${index + 1}`} scenario onChange={(next) => updateStageQuestion(stage.id, "scenarios", index, next)} />)}
        </Card></div>
        <div id={"simulation-"+stage.id}><DecisionEditor key={stage.id} value={stage.simulation} change={simulation=>updateStage(stage.id,m=>({...m,simulation}))}/></div>
        <Card title="Section assignment" eyebrow="Write, compare, self-check">
          <SpotPreview entry={spot} section={stage.id} target=".assignment-panel" label="assignment"/>
          <GuidancePanel title="Show a strong assignment pattern">
            <p>Ask the learner to produce something they could genuinely use at work, provide a worked answer that demonstrates the reasoning, and write criteria that can be observed in the response rather than judged by taste.</p>
          </GuidancePanel>
          <div className="form-grid"><InputField id={`stage-${stage.id}-assignment-title`} label="Assignment title" value={stage.assignment.title} onChange={(value) => updateStage(stage.id, (item) => ({ ...item, assignment: { ...item.assignment, title: value } }))} /><InputField id={`stage-${stage.id}-assignment-instruction`} label="Instruction" value={stage.assignment.instruction} onChange={(value) => updateStage(stage.id, (item) => ({ ...item, assignment: { ...item.assignment, instruction: value } }))} /></div>
          <TextAreaField label="Learner prompts (one per line)" value={stage.assignment.prompts.join("\n")} onChange={(value) => updateStage(stage.id, (item) => ({ ...item, assignment: { ...item.assignment, prompts: value.split("\n") } }))} rows={4} />
          <TextAreaField id={`stage-${stage.id}-assignment-answer`} label="Worked answer" value={stage.assignment.modelAnswer ?? ""} onChange={(value) => updateStage(stage.id, (item) => ({ ...item, assignment: { ...item.assignment, modelAnswer: value } }))} rows={8} minimum={qualityProfile.minimumAssignmentWords} />
          <TextAreaField id={`stage-${stage.id}-assignment-criteria`} label="Self-review criteria (one per line)" value={(stage.assignment.criteria ?? []).join("\n")} onChange={(value) => updateStage(stage.id, (item) => ({ ...item, assignment: { ...item.assignment, criteria: value.split("\n") } }))} rows={4} />
        </Card>
      </div>
    );
  };

  const replaceStageItems = <K extends "diagnosticQuestions" | "flashcards" | "glossary" | "contrasts">(
    key: K,
    stageId: string,
    stageItems: TrainingPackage["content"][K],
  ) => {
    const all = entry.content[key] as Array<{ moduleId?: string }>;
    const retained = all.filter((item) => item.moduleId !== stageId);
    updateContent(key, [...retained, ...(stageItems as Array<{ moduleId?: string }>)] as TrainingPackage["content"][K]);
  };

  const renderSupports = () => {
    if (!currentStage) return null;
    const stage = currentStage;
    const diagnostics = entry.content.diagnosticQuestions.filter((item) => item.moduleId === stage.id);
    const cards = entry.content.flashcards.filter((item) => item.moduleId === stage.id);
    const terms = entry.content.glossary.filter((item) => item.moduleId === stage.id);
    const contrasts = entry.content.contrasts.filter((item) => item.moduleId === stage.id);
    return (
      <div className="workspace-stack">
        <div className="page-heading"><span className="eyebrow">4 · Reinforce</span><h1>Reinforce a section</h1></div>
        <StageTabs entry={entry} active={stage.id} setActive={setActiveStage} />
        <StepConnection>Everything on this page is attached to the active course section above. Check its name before editing. Diagnostics identify gaps; review cards support later recall; glossary and contrast entries appear in the course reference views.</StepConnection>
        {reference}
        <div id={`support-${stage.id}-diagnostic`}><Card title="Diagnostic question" eyebrow="Kept separate from the section knowledge check" actions={<EmptyButton onClick={() => replaceStageItems("diagnosticQuestions", stage.id, [...diagnostics, blankQuestion(stage.id, nextNumericId(`${stage.id}-diagnostic`, diagnostics.map((question) => question.id)))])}>Add diagnostic</EmptyButton>}>
          {diagnostics.map((question, index) => <QuestionEditor key={question.id} question={question} label={`Diagnostic ${index + 1}`} onChange={(next) => {
            const items = [...diagnostics]; items[index] = next as Question; replaceStageItems("diagnosticQuestions", stage.id, items);
          }} onRemove={diagnostics.length > 1 ? () => replaceStageItems("diagnosticQuestions", stage.id, diagnostics.filter((_, itemIndex) => itemIndex !== index)) : undefined} />)}
        </Card></div>
        <div id={`support-${stage.id}-cards`}><Card title="Review cards" eyebrow="Definition, application and discrimination">
          <p>Keep at least one of each kind. Ask learners to explain a term, apply it or tell two ideas apart.</p>
          <div className="wt-actions">{(["definition","application","discrimination"] as const).map(kind=>
            <EmptyButton key={kind} onClick={()=>{
              const card={kind,moduleId:stage.id,id:uniqueKey("card"),front:"",back:""};
              replaceStageItems("flashcards",stage.id,[...cards,card]);
              navigateIssue({area:"supports",stageId:stage.id,severity:"note",id:"new-card",targetId:"support-"+card.id+"-prompt",title:"New "+kind+" card",detail:"Write the prompt and answer."});
            }}>Add {kind} card</EmptyButton>
          )}</div>
          <div className="support-grid">{cards.map((card, index) => <div className="support-card" key={card.id}><span className="pill">{card.kind}</span><InputField id={`support-${card.id}-prompt`} label="Prompt" value={card.front} onChange={(value) => { const items = [...cards]; items[index] = { ...card, front: value }; replaceStageItems("flashcards", stage.id, items); }} /><TextAreaField id={`support-${card.id}-answer`} label="Answer" value={card.back} onChange={(value) => { const items = [...cards]; items[index] = { ...card, back: value }; replaceStageItems("flashcards", stage.id, items); }} rows={3} />
            {cards.some(other=>other.kind===card.kind&&other.id!==card.id)&&
              <button className="text-danger" onClick={()=>{
                if(!(card.front||card.back)||confirm("Remove this "+card.kind+" card? You can undo this edit.")){
                  replaceStageItems("flashcards",stage.id,cards.filter(item=>item.id!==card.id));
                }
              }}>Remove {card.kind} card</button>}
          </div>)}</div>
        </Card></div>
        <div id={`support-${stage.id}-glossary`}><Card title="Glossary" eyebrow="Terms the learner should not be expected to know" actions={<EmptyButton onClick={() => replaceStageItems("glossary", stage.id, [...terms, { term: "", definition: "", origin: "Course", moduleId: stage.id }])}>Add term</EmptyButton>}>
          <div className="support-list">{terms.map((term, index) => <div className="support-row" key={index}><InputField id={`support-${stage.id}-glossary-${index}-term`} label="Term" value={term.term} onChange={(value) => { const items = [...terms]; items[index] = { ...term, term: value }; replaceStageItems("glossary", stage.id, items); }} /><InputField id={`support-${stage.id}-glossary-${index}-origin`} label="Origin" value={term.origin} onChange={(value) => { const items = [...terms]; items[index] = { ...term, origin: value }; replaceStageItems("glossary", stage.id, items); }} /><TextAreaField id={`support-${stage.id}-glossary-${index}-definition`} label="Definition" value={term.definition} onChange={(value) => { const items = [...terms]; items[index] = { ...term, definition: value }; replaceStageItems("glossary", stage.id, items); }} rows={3} />{terms.length > 1 && <button type="button" className="text-danger" onClick={() => replaceStageItems("glossary", stage.id, terms.filter((_, itemIndex) => itemIndex !== index))}><Trash2 size={16} />Remove</button>}</div>)}</div>
        </Card></div>
        <Card title="Practice contrast" eyebrow="Good practice versus the usual substitute" actions={<EmptyButton onClick={() => replaceStageItems("contrasts", stage.id, [...contrasts, { moduleId: stage.id, good: "", usual: "", tell: "" }])}>Add contrast</EmptyButton>}>
          <div className="support-list">{contrasts.map((contrast, index) => <div className="support-row contrast-editor" key={index}><TextAreaField id={`support-${stage.id}-contrast-${index}-good`} label="Good practice" value={contrast.good} onChange={(value) => { const items = [...contrasts]; items[index] = { ...contrast, good: value }; replaceStageItems("contrasts", stage.id, items); }} rows={3} /><TextAreaField id={`support-${stage.id}-contrast-${index}-usual`} label="Common substitute" value={contrast.usual} onChange={(value) => { const items = [...contrasts]; items[index] = { ...contrast, usual: value }; replaceStageItems("contrasts", stage.id, items); }} rows={3} /><TextAreaField id={`support-${stage.id}-contrast-${index}-tell`} label="Observable way to tell" value={contrast.tell} onChange={(value) => { const items = [...contrasts]; items[index] = { ...contrast, tell: value }; replaceStageItems("contrasts", stage.id, items); }} rows={3} />{contrasts.length > 1 && <button type="button" className="text-danger" onClick={() => replaceStageItems("contrasts", stage.id, contrasts.filter((_, itemIndex) => itemIndex !== index))}><Trash2 size={16} />Remove</button>}</div>)}</div>
        </Card>
      </div>
    );
  };

  const renderReview = () => {
    const reviewAreas = NAV.filter((item) => item.id !== "instructions");
    const filteredIssues = issues.filter((issue) => issueFilter === "all" || issue.severity === issueFilter);
    const nextIssue = filteredIssues.find((issue) => issue.severity === "error") ?? filteredIssues[0];
    const firstAreaWithIssues = reviewAreas.find((area) => filteredIssues.some((issue) => issue.area === area.id));
    const humanDecisionCount = [release.subjectMatterChecked, release.learningFlowChecked, release.handlingChecked, release.releaseApproved].filter(Boolean).length;
    const releaseDetails = [
      { id: "manifest-reviewed", complete: calendarDate(entry.manifest.reviewed) },
      { id: "release-reviewer-name", complete: Boolean(release.reviewerName.trim()) },
      { id: "release-reviewer-role", complete: Boolean(release.reviewerRole.trim()) },
      { id: "release-approver-name", complete: Boolean(release.approverName.trim()) },
      { id: "release-approver-role", complete: Boolean(release.approverRole.trim()) },
      { id: "release-approval-scope", complete: Boolean(release.approvalScope.trim()) },
      { id: "release-approval-reference", complete: Boolean(release.approvalReference.trim()) },
      { id: "release-approval-date", complete: calendarDate(release.approvalDate, true) },
    ];
    const releaseDetailCount = releaseDetails.filter((item) => item.complete).length;
    const focusReleaseTarget = (targetId: string, title: string, area: AuthoringIssue["area"] = "review", stageId?: string) => navigateIssue({ stageId, id: `release-${targetId}`, severity: "note", area, targetId, title, detail: "Complete this release requirement." });
    const coverageRows = entry.content.modules.map((stage) => ({
      stage,
      sections: stage.sections.length,
      checks: stage.questions.length + stage.scenarios.length + entry.content.supplementaryQuestions.filter(q => q.moduleId === stage.id).length,
      diagnostics: entry.content.diagnosticQuestions.filter((item) => item.moduleId === stage.id).length,
      cards: entry.content.flashcards.filter((item) => item.moduleId === stage.id).length,
      cases: entry.content.caseStudies.reduce((total, study) => total + study.steps.filter((step) => step.moduleId === stage.id).length, 0),
      sources: new Set(stage.sections.flatMap((section) => section.sourceIds ?? [])).size,
      media: entry.content.slides.filter((slide) => slide.stage === stage.id).length + (stage.visualAssetId ? 1 : 0),
    }));
    return <div className="workspace-stack">
      <div className="page-heading"><span className="eyebrow">7 · Review and export</span><h1>Separate machine checks from release judgement</h1><p>The Workshop can reject malformed or visibly incomplete packages. People remain responsible for subject-matter accuracy, instructional quality, handling and release.</p></div>
      <StepConnection>Automated issues read the whole connected draft. Select an issue to return to its step, active course section and relevant field. Preview is for human learning-flow review; final outputs also require the recorded approvals and Available status.</StepConnection>
      {counts.warnings > 0 && <section className="advisory-banner" role="note">
        <Info size={21} aria-hidden="true" />
        <div><strong>{counts.warnings} advisory warning{counts.warnings === 1 ? "" : "s"} — not blockers</strong><p>These are improvement suggestions, such as an answer option being longer than its distractors or a source check date being missing. They do not disable Preview or any final export. Review them when practical, or record that the advisories were considered below.</p><button type="button" className="secondary" onClick={() => { setIssueFilter("warning"); document.getElementById("review-checks")?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>Review warnings <ChevronRight size={16} /></button></div>
      </section>}
      <section className={`readiness ${untouchedDraft ? "not-started" : releaseReady ? "ready" : contentReady ? "pending" : "blocked"}`}>
        <div className="readiness-icon">{untouchedDraft ? <CircleHelp size={30} /> : releaseReady ? <Check size={30} /> : contentReady ? <ShieldCheck size={30} /> : <AlertTriangle size={30} />}</div>
        <div>
          <span className="eyebrow">Course release state</span>
          <h2>{untouchedDraft ? "Start with Course setup" : releaseReady ? "Approved outputs are unlocked" : contentReady ? "Complete the remaining release gates" : `${counts.errors} blocking issue${counts.errors === 1 ? "" : "s"}`}</h2>
          <p>{untouchedDraft ? "This new draft has not started yet. Complete Course setup first; checks will guide you as content is added." : releaseReady ? "The course passed the encoded checks, is marked Available and carries a completed release record. Advisory warnings remain visible but do not block output." : contentReady ? `The course has no blocking content errors. Final outputs are locked because you must ${releaseGateReasons.join(" and ")}. Advisory warnings are not one of the gates.` : "Use the issue list to return to the relevant field. Preview and final output stay locked until the course is structurally usable."}</p>
        </div>
        <div className="issue-totals"><strong>{counts.errors}</strong><span>{untouchedDraft ? "to complete" : "errors"}</span><strong>{counts.warnings}</strong><span>warnings</span><strong>{counts.notes}</strong><span>notes</span></div>
      </section>
      <Card title="Course coverage" eyebrow="One connected view of every course section">
        <p className="coverage-intro">This matrix exposes accidental gaps before review. Numbers show linked items, not quality: a reviewer must still read and complete the course.</p>
        <div className="coverage-table-wrap">
          <table className="coverage-table">
            <thead><tr><th>Course section</th><th>Lesson parts</th><th>Questions + scenarios</th><th>Diagnostics</th><th>Review cards</th><th>Case steps</th><th>Sources</th><th>Media</th></tr></thead>
            <tbody>{coverageRows.map((row) => <tr key={row.stage.id}>
              <th scope="row"><button type="button" onClick={() => focusReleaseTarget(`stage-${row.stage.id}-title`, `Section ${row.stage.number}: ${row.stage.title || "Untitled"}`, "stages", row.stage.id)}>{row.stage.number}. {row.stage.title || "Untitled"}</button></th>
              <td>{row.sections}</td><td>{row.checks}</td><td>{row.diagnostics}</td><td>{row.cards}</td><td>{row.cases}</td><td>{row.sources}</td><td>{row.media}</td>
            </tr>)}</tbody>
          </table>
        </div>
      </Card>
      <Card title="Checks" eyebrow="Grouped by authoring step" actions={nextIssue && <button type="button" className="secondary" onClick={() => navigateIssue(nextIssue)}>Go to next {nextIssue.severity === "error" ? "blocker" : "issue"}<ChevronRight size={16} /></button>}>
        <div id="review-checks">
          <div className="review-step-summary" aria-label="Issues by authoring step">
            {reviewAreas.map((item) => {
              const areaIssues = issues.filter((issue) => issue.area === item.id);
              const areaErrors = areaIssues.filter((issue) => issue.severity === "error").length;
              return <div key={item.id} className={areaErrors ? "has-errors" : areaIssues.length ? "has-advice" : "complete"}><strong>{item.label}</strong><span>{areaErrors ? `${areaErrors} blocker${areaErrors === 1 ? "" : "s"}` : areaIssues.length ? `${areaIssues.length} advisory` : "Complete"}</span></div>;
            })}
          </div>
          <div className="issue-filters" aria-label="Filter course issues">
            {(["all", "error", "warning", "note"] as IssueFilter[]).map((filter) => {
              const total = filter === "all" ? issues.length : issues.filter((issue) => issue.severity === filter).length;
              const label = filter === "all" ? "All" : filter === "error" ? "Blockers" : filter === "warning" ? "Warnings" : "Notes";
              return <button type="button" key={filter} className={issueFilter === filter ? "active" : ""} aria-pressed={issueFilter === filter} onClick={() => setIssueFilter(filter)}>{label} <span>{total}</span></button>;
            })}
          </div>
          <div className="issue-list">{filteredIssues.length === 0 ? <div className="all-clear"><Check size={20} /><span>{issues.length ? "No issues match this filter." : "No automated issues are currently reported."}</span></div> : reviewAreas.map((area) => {
            const areaIssues = filteredIssues.filter((issue) => issue.area === area.id);
            if (!areaIssues.length) return null;
            const areaErrors = areaIssues.filter((issue) => issue.severity === "error").length;
            return <IssueGroup key={`${area.id}-${issueFilter}`} label={area.label} countLabel={areaErrors ? `${areaErrors} blocker${areaErrors === 1 ? "" : "s"}` : `${areaIssues.length} advisory`} initiallyOpen={!untouchedDraft && area.id === firstAreaWithIssues?.id}>
              {areaIssues.map((issue) => <button type="button" className={`issue ${issue.severity}`} key={issue.id} onClick={() => navigateIssue(issue)}><span className="issue-mark">{issue.severity === "error" ? "!" : issue.severity === "warning" ? "△" : "i"}</span><span><strong>{issue.title}</strong><small>{issue.severity === "warning" ? "Advisory — does not block output. " : ""}{issue.detail}</small></span><ChevronRight size={18} /></button>)}
            </IssueGroup>;
          })}</div>
        </div>
      </Card>
      <Card title="Release checklist" eyebrow="Recorded human decisions">
        <div id="release-progress" className="release-progress" role="group" aria-label="Release gate progress">
          <div className={statusAvailable ? "complete" : "incomplete"}><span>Course status</span><strong>{statusAvailable ? "Available" : "Not available"}</strong>{!statusAvailable && <button type="button" onClick={() => focusReleaseTarget("manifest-status", "Course status", "setup")}>Set status</button>}</div>
          <div className={humanDecisionCount === 4 ? "complete" : "incomplete"}><span>Human decisions</span><strong>{humanDecisionCount} of 4 recorded</strong>{humanDecisionCount < 4 && <button type="button" onClick={() => focusReleaseTarget(["release-subject-matter", "release-learning-flow", "release-handling", "release-approved"].find((_, index) => ![release.subjectMatterChecked, release.learningFlowChecked, release.handlingChecked, release.releaseApproved][index]) ?? "release-subject-matter", "Human release decision")}>Complete next</button>}</div>
          <div className={releaseDetailCount === releaseDetails.length ? "complete" : "incomplete"}><span>Release details</span><strong>{releaseDetailCount} of {releaseDetails.length} complete</strong>{releaseDetailCount < releaseDetails.length && <button type="button" onClick={() => focusReleaseTarget(releaseDetails.find((item) => !item.complete)?.id ?? "manifest-reviewed", "Release detail")}>Complete next</button>}</div>
        </div>
        {release.previousDecision && <details className="prior-review"><summary>Previous review retained for reference only</summary>
          <p>The draft changed or the earlier checks could not be matched. Confirm the checklist for the current version.</p>
          <p>Reviewer: {release.previousDecision.reviewerName || "Not recorded"} · Approver: {release.previousDecision.approverName || "Not recorded"} · {release.previousDecision.approvalDate} · {release.previousDecision.approvalReference}</p>
        </details>}
        <p>Enter the release details first, then confirm the checks. Editing the course or these details resets the confirmations.</p>
        <div className="form-grid release-record-fields" onChangeCapture={() => setRelease(retireChecks)}>
          <InputField id="manifest-reviewed" label="Content review date" required value={entry.manifest.reviewed} onChange={(value) => updateManifest("reviewed", value)} hint="Record this only after a person has completed the content review. Use an unambiguous date, for example 21 August 2026." />
          <InputField id="release-reviewer-name" label="Reviewer name" required value={release.reviewerName} onChange={(value) => setRelease((current) => ({ ...current, reviewerName: value }))} hint="Person who completed the subject and learning-flow review" />
          <InputField id="release-reviewer-role" label="Reviewer role" required value={release.reviewerRole} onChange={(value) => setRelease((current) => ({ ...current, reviewerRole: value }))} hint="Role or team that establishes the reviewer's competence and remit" />
          <InputField id="release-approver-name" label="Approver name" required value={release.approverName} onChange={(value) => setRelease((current) => ({ ...current, approverName: value }))} hint="Accountable person authorising learner use" />
          <InputField id="release-approver-role" label="Approver role" required value={release.approverRole} onChange={(value) => setRelease((current) => ({ ...current, approverRole: value }))} hint="Role or team holding release authority" />
          <InputField id="release-approval-scope" label="Approval scope" required value={release.approvalScope} onChange={(value) => setRelease((current) => ({ ...current, approvalScope: value }))} hint="For example: internal staff, named team, or public learner release" />
          <InputField id="release-approval-reference" label="Approval reference" required value={release.approvalReference} onChange={(value) => setRelease((current) => ({ ...current, approvalReference: value }))} hint="Meeting, email, ticket or document reference — do not include secrets" />
          <InputField id="release-approval-date" label="Approval date" required type="date" value={release.approvalDate} onChange={(value) => setRelease((current) => ({ ...current, approvalDate: value }))} />
        </div>
        <div className="release-checklist">
          <label className="release-option"><input id="release-subject-matter" type="checkbox" checked={release.subjectMatterChecked} onChange={(event) => setRelease((current) => ({ ...current, subjectMatterChecked: event.target.checked }))} /><span><strong>Subject matter checked</strong><small>A competent reviewer checked material claims against the named governing sources.</small></span></label>
          <label className="release-option"><input id="release-learning-flow" type="checkbox" checked={release.learningFlowChecked} onChange={(event) => setRelease((current) => ({ ...current, learningFlowChecked: event.target.checked }))} /><span><strong>Learning flow checked</strong><small>A reviewer completed the course in order, including feedback, scenarios and the assignment.</small></span></label>
          <label className="release-option"><input id="release-handling" type="checkbox" checked={release.handlingChecked} onChange={(event) => setRelease((current) => ({ ...current, handlingChecked: event.target.checked }))} /><span><strong>Audience and handling checked</strong><small>The custodian confirmed who may receive it and that no unsuitable or sensitive material will be exposed.</small></span></label>
          <label className="release-option"><input id="release-approved" type="checkbox" checked={release.releaseApproved} onChange={(event) => setRelease((current) => ({ ...current, releaseApproved: event.target.checked }))} /><span><strong>Release approved</strong><small>The accountable team has authorised this version for learner use.</small></span></label>
          <label className="release-option advisory-option"><input type="checkbox" checked={release.advisoriesReviewed} onChange={(event) => setRelease((current) => ({ ...current, advisoriesReviewed: event.target.checked }))} /><span><strong>Advisory warnings reviewed (optional)</strong><small>Use this when the reviewer has considered the suggestions and deliberately wants to leave one or more in place. It records the decision but never turns a warning into a blocker.</small></span></label>
        </div>
        <div className={`release-status-line ${entry.manifest.status === "available" ? "complete" : "incomplete"}`}>
          {entry.manifest.status === "available" ? <Check size={18} /> : <AlertTriangle size={18} />}
          <span>{entry.manifest.status === "available" ? "Course status is Available." : "Final outputs also require Course setup → Status to be Available."}</span>
        </div>
        <div className={`release-gate-summary ${releaseReady ? "complete" : "incomplete"}`} role="status">
          {releaseReady ? <><Check size={18} /><span><strong>Final outputs unlocked.</strong> Warnings are advisory only and will remain in the validation report.</span></> : <><AlertTriangle size={18} /><div><strong>Final outputs are locked for these reasons:</strong><ul>{releaseGateReasons.map((reason) => <li key={reason}>{reason}.</li>)}</ul><small>{contentReady ? "Preview is available. Finish the release checks for final downloads." : "Full preview is locked until the blocking issues above are resolved."} Advisory warnings never block exports.</small></div></>}
        </div>
      </Card>
      <Card title="Generate outputs" eyebrow="Choose the delivery route">
        {!releaseReady && <button className="help-link" onClick={() => setHelp("export")}>Why can’t I export?</button>}
        <p id="final-output-status" className={`export-gate-status ${releaseReady ? "ready" : "locked"}`}>{releaseReady ? <><Check size={16} />Final outputs are ready. {counts.warnings ? `${counts.warnings} advisory warning${counts.warnings === 1 ? "" : "s"} will be carried in the validation report.` : "There are no advisory warnings."}</> : <><AlertTriangle size={16} />Locked until: {releaseGateReasons.join("; ")}. This is not caused by advisory warnings.</>}</p>
        <div className="export-grid">
          <article><div className="export-icon"><Eye size={24} /></div><h3>Preview</h3><p>Open the actual single-course learner player without declaring a release. Use this for the full learning-flow review.</p><button type="button" className="secondary" disabled={!contentReady} aria-describedby="final-output-status" onClick={preview}><Eye size={17} />Preview course</button><button type="button" disabled={!contentReady} className="secondary" onClick={() => {
            const key = crypto.randomUUID(); setTestRun(key); launchPreview(entry, key + "-" + lineage.draftId);
          }}>Start a fresh test</button><small>Preview resumes this session’s test. A fresh test starts at zero and leaves learner progress alone.</small></article>
          <article><div className="export-icon"><FileText size={24} /></div><h3>Standalone learner course</h3><p>One self-contained offline HTML file. Share it directly; it has no authoring controls, catalogue or switcher.</p><button type="button" className="primary" disabled={!releaseReady} aria-describedby="final-output-status" title={releaseReady ? "Export the approved standalone learner course" : `Locked: ${releaseGateReasons.join("; ")}`} onClick={() => exportLearnerHtml(entry)}><Download size={17} />Export training HTML</button></article>
          <article><div className="export-icon"><FolderGit2 size={24} /></div><h3>Individually hosted course</h3><p>A small ZIP containing an <code>index.html</code> for its own <code>training/&lt;course-id&gt;/</code> web address.</p><button type="button" className="primary" disabled={!releaseReady} aria-describedby="final-output-status" title={releaseReady ? "Export the approved hosted-course ZIP" : `Locked: ${releaseGateReasons.join("; ")}`} onClick={() => exportHostedCourse(entry, release)}><Download size={17} />Export hosted-course ZIP</button></article>
          <article><div className="export-icon"><Archive size={24} /></div><h3>Repository package</h3><p>The canonical course folder, hosted page, release evidence and metadata used by the controlled inspect/install commands.</p><button type="button" className="primary" disabled={!releaseReady} aria-describedby="final-output-status" title={releaseReady ? "Export the approved repository package" : `Locked: ${releaseGateReasons.join("; ")}`} onClick={() => exportDeveloperPackage(entry, issues, release)}><Download size={17} />Export repository ZIP</button></article>
          <article><div className="export-icon"><FileJson size={24} /></div><h3>Complete editable draft</h3><p>A portable JSON checkpoint that another trainer can load and continue. It includes stable draft identity, revision, embedded slides, images and the current review checklist. Its filename records the course version, draft revision, date and time. Approximately {draftSizeLabel}; it is never a learner course.</p><button type="button" className="secondary" onClick={downloadPortableDraft}><Save size={17} />Download complete draft</button></article>
        </div>
      </Card>
      <section className="release-boundary"><ShieldCheck size={22} /><div><strong>Repository and publication boundary</strong><p>Exporting downloads files to this computer only. It does not alter a copied repository or publish online. A release custodian uses the commands on How it works, inspects the generated diff, runs the full verification suite and deliberately pushes the approved change.</p></div></section>
    </div>
  };

  if (loading) return <main role="status">Opening your Workshop draft…</main>;
  const currentIndex = NAV.findIndex((item) => item.id === view);
  const viewIssues = issues.filter((issue) => issue.area === view && issue.severity === "error").length;

  return (
    <div className="studio-shell" aria-busy={Boolean(cloneProgress)}>
      <div className="visually-hidden" role="status" aria-live="polite" aria-atomic="true">{focusAnnouncement}</div>
      {cloneProgress && <div className="operation-overlay" role="dialog" aria-modal="true" aria-labelledby="operation-title"><div><span className="progress-spinner" /><h2 id="operation-title">Creating the editable course</h2><p>{cloneProgress}</p><small>Large source decks can take a moment. Keep this page open.</small></div></div>}
      {help && <HelpPanel start={help} view={view} screens={NAV} issues={issues}
        available={statusAvailable} missing={missingReleaseRecord}
        onClose={() => setHelp(null)}
        onIssue={issue => { setHelp(null); navigateIssue(issue); }}
        onPage={page => { setHelp(null); navigateTo(page); }}
        onTool={id => { setHelp(null); setTools(id); }}
        onPreview={sample => !!launchPreview(sample, "worked-" + crypto.randomUUID(), true)}/>}
      {tools!==null&&<WorkshopTools go={issue=>{setTools(null);navigateIssue(issue);}} start={tools} draft={{package:entry,release,lineage}} active={currentStage} expected={revision.current}
        canWrite={browserReady&&!pendingSave&&!conflict} blocker={issues.find(issue=>issue.severity==="error")} onOpen={openCourse} onEdit={editCopy} onReviewBy={reviewBy=>setLineage({...lineage,reviewBy})} onClose={()=>setTools(null)}/>}
      <aside className="studio-sidebar">
        <div className="studio-brand">
          <img className="department-logo" src={dewrLogoReversed} alt="Australian Government Department of Employment and Workplace Relations" />
          <div><strong>Course Workshop</strong><span>Product Practice authoring</span></div>
        </div>
        <div className="privacy-banner"><ShieldCheck size={17} /><span>Local only. Draft content is not uploaded.</span></div>
        <label className="mobile-step-picker"><span>Current step</span><select value={view} onChange={(event) => navigateTo(event.target.value as View)}>{NAV.map((item, index) => {
          const errors = issues.filter((issue) => issue.area === item.id && issue.severity === "error").length;
          const state = item.id === "review" ? releaseReady ? "ready" : counts.errors ? "blocked" : "review pending" : errors ? untouchedDraft ? "not started" : `${errors} blocker${errors === 1 ? "" : "s"}` : "complete";
          return <option key={item.id} value={item.id}>{index + 1}. {item.label} — {state}</option>;
        })}</select></label>
        <nav className="desktop-step-nav" aria-label="Course authoring steps">{NAV.map((item, index) => {
          const Icon = item.icon;
          const errors = issues.filter((issue) => issue.area === item.id && issue.severity === "error").length;
          return <button type="button" key={item.id} className={view === item.id ? "active" : ""} aria-current={view === item.id ? "step" : undefined} onClick={() => navigateTo(item.id)}><span className="nav-number">{index + 1}</span><Icon size={19} /><span><strong>{item.label}</strong><small>{item.description}</small></span>{errors > 0 && (untouchedDraft ? <b className="pending-label" title={`${item.label} has not started`}>New</b> : <b title={`${errors} blocking issue${errors === 1 ? "" : "s"} in this step`} aria-label={`${errors} blocking issue${errors === 1 ? "" : "s"} in ${item.label}`}>{errors}</b>)}</button>;
        })}</nav>
        <div className="sidebar-status"><span className={releaseReady ? "status-ready" : contentReady || untouchedDraft ? "status-pending" : "status-blocked"}>{releaseReady ? "Ready for controlled release" : untouchedDraft ? "New draft — start with setup" : contentReady ? "Draft in progress" : `${counts.errors} content blocker${counts.errors === 1 ? "" : "s"} to resolve`}</span><small><Save size={13} />{saveLabel}</small></div>
        <div className="sidebar-actions">
          <input ref={importRef} className="visually-hidden" type="file" accept="application/json,.json" aria-label="Load a Course Workshop draft" tabIndex={-1} onChange={(event) => void handleImport(event.target.files?.[0])} />
          <button type="button" onClick={() => importRef.current?.click()}><Upload size={16} />Load draft</button>
          <button type="button" onClick={downloadPortableDraft}><Download size={16} />Save/share draft</button>
          <small className="draft-backup-note">Includes embedded slides and images · approximately {draftSizeLabel}</small>
          <button type="button" onClick={() => startBlankCourse("instructions")}><RotateCcw size={16} />New course</button>
          <a className="feedback-action" href="https://mick353.github.io/Work/trainer-feedback/" target="_blank" rel="noopener noreferrer" aria-label="Give feedback on Course Workshop (opens a separate form in a new tab)"><CircleHelp size={16} />Give Course Workshop feedback<ExternalLink size={14} /></a>
        </div>
      </aside>
      <main id="studio-main" className="studio-main" tabIndex={-1}>
        <header className="topbar">
          <div><span className="course-kicker">Current draft · revision {lineage.revision}</span><strong>{entry.manifest.title || "Untitled training course"}</strong></div><div className="topbar-meta"><span>v{entry.manifest.version}</span><span>{entry.content.modules.length} {pluralize(entry.content.modules.length, "section")}</span><span>{hasDurationEvidence ? `${packageForExport(entry).content.totalMinutes} min` : "Duration pending"}</span></div>
          <button className="secondary tools-open" onClick={()=>setTools("directory")} aria-haspopup="dialog"><Library size={16}/>Course tools</button>
          <button className="secondary help-open" aria-label="Help & guidance" aria-haspopup="dialog" onClick={() => setHelp("page")}>
            <CircleHelp size={17} aria-hidden="true"/>Help<span> &amp; guidance</span>
          </button>
        </header>
        {view!=="instructions" && <div className="edit-ribbon">
          <button type="button" className="secondary" onClick={()=>setTools("outline")}>Outline</button>
          <button type="button" className="secondary" disabled={!history.undo} onClick={()=>stepBack("undo")}>Undo</button>
          <button type="button" className="secondary" disabled={!history.redo} onClick={()=>stepBack("redo")}>Redo</button>
          {view!=="review" && <button className="help-link" onClick={()=>nextEdit?navigateIssue(nextEdit):navigateTo("review")}>
            Next: {nextEdit?.title ?? (releaseReady?"Choose an export":"Preview and review")}
          </button>}
        </div>}
        {conflict && <div className="notice notice-critical recovery-banner" role="alert">
          <span>Another tab saved a newer draft. Autosave here is paused to protect both copies. Save/share this copy before reopening the latest one.</span>
          <button type="button" className="secondary" onClick={downloadPortableDraft}>Download this copy</button>
          <button type="button" className="secondary" onClick={() => { if (window.confirm("Reload the latest saved draft? Unsaved work in this tab will close.")) window.location.reload(); }}>Reload latest</button>
        </div>}
        {storageLoadError && unreadable != null && <button type="button" className="secondary" onClick={() => download("workshop-recovery.json", typeof unreadable === "string" ? unreadable : JSON.stringify(unreadable), "application/json")}>Download original for recovery</button>}
        {message && <div className={`notice ${storageLoadError && message === storageLoadError ? "notice-critical" : ""}`} role={storageLoadError && message === storageLoadError ? "alert" : "status"}><CircleHelp size={18} /><span>{message}</span><button type="button" aria-label="Dismiss message" onClick={() => setMessage("")}>×</button></div>}
        <div className="studio-workspace" key={lineage.draftId + view + revisionKey}
          onFocusCapture={e=>rememberField(lineage.draftId,view,activeStage,e.target)}
          onChangeCapture={e=>rememberField(lineage.draftId,view,activeStage,e.target as HTMLElement)}>{!["instructions","stages","supports"].includes(view) && reference}{view === "instructions" ? renderInstructions() : view === "setup" ? renderSetup() : view === "stages" ? renderStages() : view === "supports" ? renderSupports() : view === "advanced" ? <AdvancedEditor entry={entry} setEntry={setEntry} /> : view === "media" ? <MediaEditor entry={entry} setEntry={setEntry} setMessage={setMessage} /> : renderReview()}</div>
        <footer className="step-footer">
          <button type="button" className="secondary" disabled={currentIndex === 0} onClick={() => navigateTo(NAV[currentIndex - 1]?.id ?? "instructions")}><ChevronLeft size={17} />Previous</button>
          <span>{viewIssues ? `${viewIssues} content blocker${viewIssues === 1 ? "" : "s"} in this step · ${counts.errors} across the course` : counts.errors ? `No content blockers in this step · ${counts.errors} across the course` : view === "review" && !releaseReady ? "Content is clear. Complete the release record here to unlock final outputs." : "No content blockers in this step"}</span>
          <button type="button" className="primary" disabled={currentIndex === NAV.length - 1} onClick={() => navigateTo(NAV[currentIndex + 1]?.id ?? "review")}>Next<ChevronRight size={17} /></button>
        </footer>
      </main>
    </div>
  );
}
