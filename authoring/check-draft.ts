import {simulationIssue} from "../src/decisions";
import type { TrainingPackage, LessonTable, SourceReference } from "../src/package-model";

// Blank strings are valid while drafting. Missing objects and ambiguous keys
// are unsafe because the editors use those keys to change linked records.
export function checkEditable(entry: TrainingPackage) {
  const c = entry.content;
  const fail = (what: string): never => { throw new Error("Cannot open this draft. Check " + what + ". Your current work has not been replaced."); };
  function fields(value: object, keys: string, where: string) {
    for (const key of keys.split(" ")) if (typeof (value as Record<string, unknown>)?.[key] !== "string") fail(where + " (" + key + ")");
  }
  function list<T>(items: T[], label: string) {
    if (!Array.isArray(items) || items.some(item => !item || typeof item !== "object")) fail(label);
    return items;
  }
  function unique(ids: string[], type: string) {
    const seen = new Map<string, number>();
    ids.forEach((id, i) => {
      if (!id || typeof id !== "string" || !id.trim()) fail(type + " " + (i + 1) + " has no identifier");
      if (seen.has(id)) fail(type + " " + seen.get(id) + " and " + (i + 1) + " share the identifier “" + id + "”");
      seen.set(id, i + 1);
    });
  }
  function strings(items: string[], where: string) {
    if (!Array.isArray(items) || items.some(x => typeof x !== "string")) fail(where);
  }
  function table(t: LessonTable | undefined, where: string) {
    if (t === undefined) return;
    strings(t.head, where + " column headings");
    if (!Array.isArray(t.rows)) fail(where + " rows");
    t.rows.forEach(row => strings(row, where + " cells"));
  }
  function citations(refs: SourceReference[] = []) {
    for (const ref of list(refs, "citations")) {
      fields(ref, "sourceId", "citation");
      for (const pages of [ref.slideNumbers, ref.removedSlides]) {
        if (pages !== undefined && (!Array.isArray(pages) || !pages.every(Number.isSafeInteger))) fail("slide references");
      }
    }
  }
  fields(entry.manifest, "title subtitle version id publisher source summary arc status reviewed", "course details");
  if (!list(c.modules, "course sections").length) fail("the course needs a section");
  const positions = new Map<string, number>();
  c.modules.forEach((m, i) => {
    const other = positions.get(m.id);
    if (other !== undefined) fail("Sections " + (other + 1) + " and " + (i + 1) +
      " share the same id: “" + c.modules[other].title + "” and “" + m.title + "” (" + m.id + ")");
    positions.set(m.id, i);
  });
  unique(c.modules.map(m => m.id), "Sections");
  unique(list(c.sources, "sources").map(s => s.id), "Sources");
  unique(list(c.assets ?? [], "images").map(a => a.id), "Images");
  unique(list(c.slides, "slides").map(s => String(s.n)), "Slides");
  if (c.slides.some(s => !Number.isSafeInteger(s.n) || s.n < 1)) fail("slide numbers");
  c.slides.forEach(s => fields(s, "stage title text", "slides"));
  c.sources.forEach(s => {fields(s, "title publisher note", "sources");if(s.reviewBy!==undefined)fields(s,"reviewBy","source reminder");});
  const questions = [...list(c.diagnosticQuestions, "diagnostics"), ...list(c.supplementaryQuestions, "extra questions")];
  for (const m of c.modules) {
    const where = "section " + m.number + " “" + m.title + "”";
    if(m.simulation!==undefined && simulationIssue(m.simulation,true)) fail(where+" decision simulation");
    fields(m, "title subtitle coreIdea outcome", where);
    fields(m.assignment, "title instruction", where + " assignment");
    strings(m.assignment.prompts, where + " prompts");
    strings(m.assignment.criteria ?? [], where + " criteria");
    list(m.sections, where + " lessons").forEach(part => {
      fields(part, "heading body", where);
      strings(part.bullets ?? [], where + " list");
      strings(part.sourceIds ?? [], where + " source links");
      citations(part.sourceReferences);
      table(part.table, where);
    });
    for (const q of [...list(m.questions, where), ...list(m.scenarios, where)]) {
      if (q.moduleId !== m.id) fail(where + " question links");
      questions.push(q);
    }
    m.scenarios.forEach(s => fields(s, "context", where));
  }
  unique(questions.map(q => q.id), "Questions");
  questions.forEach(q => {
    fields(q, "moduleId prompt rationale", "question " + q.id);
    strings(q.options, "answer choices");
    strings(q.optionNotes ?? [], "answer feedback");
  });
  unique(list(c.flashcards, "review cards").map(f => f.id), "Review cards");
  for (const key of ["glossary", "contrasts", "toolkitTemplates", "capstoneSteps", "capstoneBriefs", "capstoneRubric", "divergences"] as const) {
    list<object>(c[key], key);
  }
  for (const step of c.capstoneSteps) strings(step.checks, "capstone completion checks");
  for (const study of list(c.caseStudies, "worked cases")) list(study.steps, "case steps");
  for (const collection of [c.capstoneSteps, c.capstoneBriefs, c.capstoneRubric, c.toolkitTemplates, c.caseStudies, c.fieldGuide, c.divergences, c.exemplars]) {
    if (Array.isArray(collection)) unique(collection.map(item => item.id), "Advanced entries");
  }
  for (const g of list(c.fieldGuide, "field guide")) {
    list(g.items, "reference items").forEach(row => fields(row, "term detail", "reference items"));
    citations(g.sourceReferences);
    strings(g.sourceIds, "reference links");
  }
  for (const e of list(c.exemplars, "worked documents")) {
    list(e.meta, "document details").forEach(row => fields(row, "label value", "document details"));
    list(e.sections, "document sections").forEach(part => {
      strings(part.body ?? [], "document paragraphs");
      strings(part.body2 ?? [], "document paragraphs");
      table(part.table, "document table");
    });
  }
}
