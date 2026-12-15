import { assets, capstoneBriefs, capstoneSteps, caseStudies, contrasts, diagnosticQuestions, manifest, modules, quizPoolFor, supplementaryQuestions, totalMinutes } from "./content";
import {DecisionPractice} from "./Simulation";
import { JournalContext, openPart, useReadingPlace, LessonNotes } from "./journal";
import { useContext, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Clock3,
  Printer,
  RefreshCw,
} from "lucide-react";
import type { Module, Question } from "./package-model";
import { SlideRangeLink } from "./slide-viewer";
import { estimateHours, pluralize, prefersReducedMotion, REVIEW_SESSION_SIZE, scrollBehavior, scrollToSection, shuffle, type View } from "./lib";
import { sectionsToRevisit } from "./recall";
import {
  emptyModuleProgress,
  masteryState,
  MASTERY_QUIZ_THRESHOLD,
  type HistoryEntry,
  type ModuleProgress,
  type ProgressMap,
} from "./state";
import { LessonBody, Feedback, LessonTableView, MasteryRing, PageIntro, QuestionCard, SourceChips } from "./components";
import { GenericStageIllustration, stageIllustrations } from "./illustrations";

/** Questions per stage attempt, sampled from that stage's pool of 8-9. */
const QUIZ_LENGTH = 5;

/**
 * Counted, not typed. The home page states this figure, and a hardcoded one
 * silently becomes a lie the next time the bank grows — which is exactly how
 * the README ended up claiming 68 questions against an actual 122.
 */
const QUESTION_COUNT =
  modules.reduce((total, module) => total + module.questions.length + module.scenarios.length, 0) +
  supplementaryQuestions.length +
  diagnosticQuestions.length;

/**
 * Count a number up to its value once, on mount.
 *
 * The dashboard already held the interesting data and stated it flatly. A
 * number that arrives rather than simply being there is the cheapest possible
 * acknowledgement that the figure is yours and it moved.
 */
function useCountUp(value: number, ms = 620): number {
  const [shown, setShown] = useState(() => (prefersReducedMotion() ? value : 0));
  useEffect(() => {
    if (prefersReducedMotion()) { setShown(value); return; }
    if (value <= 0) { setShown(0); return; }
    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / ms);
      // ease-out cubic, so it settles rather than stopping dead
      setShown(Math.round(value * (1 - Math.pow(1 - k, 3))));
      if (k < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, ms]);
  return shown;
}

/**
 * How far through the page the reader is, 0 to 1.
 *
 * A stage runs to about 13,000px. Knowing how much is left is the most useful
 * feedback available on a page that long, and it costs one scroll listener.
 */
function useReadingProgress(): number {
  const [ratio, setRatio] = useState(0);
  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const doc = document.documentElement;
      const scrollable = doc.scrollHeight - doc.clientHeight;
      setRatio(scrollable > 40 ? Math.min(1, Math.max(0, doc.scrollTop / scrollable)) : 0);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);
  return ratio;
}

/**
 * Which lesson section is currently on screen, for the sticky contents rail.
 *
 * Reading position, not scroll position: the topmost section intersecting the
 * upper part of the viewport wins, so the rail marks what you are reading
 * rather than whatever happens to be at the top edge.
 */
function useActiveSection(ids: string[]): string {
  const [active, setActive] = useState("");
  useEffect(() => {
    if (!ids.length || typeof IntersectionObserver === "undefined") return;
    const seen = new Map<string, boolean>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) seen.set(entry.target.id, entry.isIntersecting);
        const first = ids.find((id) => seen.get(id));
        if (first) setActive(first);
      },
      { rootMargin: "-72px 0px -60% 0px", threshold: 0 },
    );
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [ids.join("|")]);
  return active;
}

/** Stable per-section anchor, so the contents list and the re-teach panel agree. */
const sectionId = (moduleId: string, index: number) => `s-${moduleId}-${index + 1}`;

type Navigate = (view: View) => void;

/**
 * A course can be opened at any section, so "first incomplete" is not always
 * where a returning learner was working. Prefer the most recently attempted
 * unfinished section, then fall back to the first unfinished section. This is
 * deliberately an orientation aid on the Overview, not a lock or a schedule.
 */
function hasMeaningfulProgress(progress: ModuleProgress | undefined): boolean {
  if (!progress) return false;
  return progress.lessonRead || progress.quizScore > 0 || progress.attempts > 0 ||
    progress.scenariosCorrect.length > 0 || progress.reflection.trim().length > 0 ||
    progress.assignment.some((answer) => answer.trim().length > 0);
}

function sectionPrompt(module: Module, progress: ModuleProgress | undefined): string {
  const state = masteryState(progress, module.scenarios.length);
  if (!state.learn) return "Read the lesson, then test what you can recall.";
  if (!state.recall && !state.apply) return "Complete the knowledge check and apply the idea to the scenarios.";
  if (!state.recall) return "Your scenarios are complete; strengthen the knowledge check to demonstrate this section.";
  const remaining = Math.max(0, module.scenarios.length - (progress?.scenariosCorrect.length ?? 0));
  return `Your knowledge check is complete; finish ${remaining} remaining ${pluralize(remaining, "scenario")}.`;
}

export function Dashboard({
  completion,
  mastered,
  quizAverage,
  dueCount,
  nextModule,
  progress,
  history,
  studyDays,
  navigate,
}: {
  completion: number;
  mastered: number;
  quizAverage: number;
  dueCount: number;
  nextModule: Module;
  progress: ProgressMap;
  history: HistoryEntry[];
  studyDays: string[];
  navigate: Navigate;
}) {
  const courseComplete = modules.length > 0 && mastered === modules.length;
  const unfinishedInProgress = modules.filter((module) =>
    !masteryState(progress[module.id], module.scenarios.length).mastered && hasMeaningfulProgress(progress[module.id]),
  );
  const inProgressIds = new Set(unfinishedInProgress.map((module) => module.id));
  const mostRecentUnfinishedId = history
    .filter((entry) => entry.moduleId && inProgressIds.has(entry.moduleId))
    .sort((a, b) => b.at - a.at)[0]?.moduleId;
  const {place}=useContext(JournalContext).journal;
  const recentPart=modules.find(m=>m.id===place?.id && place.version===manifest.version && place.heading===m.sections[place.part]?.heading && !progress[m.id]?.lessonRead && !masteryState(progress[m.id],m.scenarios.length).mastered);
  const suggestedModule = recentPart ?? modules.find((module) => module.id === mostRecentUnfinishedId) ?? unfinishedInProgress[0] ?? nextModule;
  const resuming = !!recentPart || hasMeaningfulProgress(progress[suggestedModule.id]);
  const continueCourse = () => {
    if (courseComplete) return navigate("results");
    if (recentPart && place) return openPart(recentPart.id, place.part, navigate);
    navigate(`module:${suggestedModule.id}`);
  };
  const reviewAvailable = !courseComplete && dueCount > 0;
  const reviewBatchSize = Math.min(dueCount, REVIEW_SESSION_SIZE);
  const mainActionLabel = courseComplete
    ? "View results"
    : resuming
      ? `Continue Section ${suggestedModule.number}`
      : `Start Section ${suggestedModule.number}`;
  const shownCompletion = useCountUp(completion);
  const shownMastered = useCountUp(mastered, 520);

  return (
    <div className="page dashboard-page">
      {/*
        The home page has to answer "what is this?" before it answers "what
        next?". It previously opened on the tagline "Learn the judgement behind
        the frameworks" — true, but it never named the training, so anyone
        arriving cold had to infer what they had opened.
      */}
      <section className="hero">
        <div>
          <span className="eyebrow">Internal training · {manifest.publisher}</span>
          <h1>{manifest.title}</h1>
          <p className="hero-lead">
            {manifest.summary} Work through one course section at a time: understand the idea, retrieve it from
            memory, apply it to a real service decision, then review it later.
          </p>
          <ul className="hero-facts">
            <li>
              <strong>{modules.length} course {pluralize(modules.length, "section")}</strong>
              <span>{manifest.arc}</span>
            </li>
            <li>
              <strong>{estimateHours(totalMinutes).replace("about ", "~")}</strong>
              <span>Reading, in total</span>
            </li>
            <li>
              <strong>{QUESTION_COUNT} questions</strong>
              <span>With feedback on every option</span>
            </li>
            <li>
              <strong>Works offline</strong>
              <span>Progress stays on your device</span>
            </li>
          </ul>
          <div className="button-row">
            <button className="primary" onClick={continueCourse}>
              {mainActionLabel}
              <ChevronRight size={18} aria-hidden="true" />
            </button>
            <button className="secondary" onClick={() => navigate("path")}>
              View course map
            </button>
          </div>
          <p className="dashboard-support">
            Not sure where to begin? <button className="text-button" onClick={() => navigate("diagnostic")}>Take the diagnostic</button> for a recommendation.
          </p>
          <p className="commitment">
            Built for an hour here and there. Nothing needs finishing in a sitting, and the review queue picks up
            wherever you left off.
          </p>
          {/*
            Provenance, not a headline. It sits at the foot of the hero because
            that is what it is worth, and it names the source author only for
            the source — the course sections, questions, practice and worked material
            are separate work, and an earlier byline under the title credited
            them to him.
          */}
          <p className="hero-credits">
            {manifest.sourceAuthor
              ? <>Source material: the <em>{manifest.source}</em> deck by <strong>{manifest.sourceAuthor}</strong>.
                  The course sections, questions, practice and worked material in this package were built around it.</>
              : <>Source material: {manifest.source}. The course sections, questions, practice and worked material in this
                  package were built around them.</>}
          </p>
        </div>
        <div className="hero-index">
          <MasteryRing
            value={shownCompletion}
            label="Mastered"
            sub={`${mastered} of ${modules.length} ${pluralize(modules.length, "section")} demonstrated`}
          />
        </div>
      </section>

      <section className="metric-strip" aria-label="Learning statistics">
        <div>
          <strong>
            {shownMastered}/{modules.length}
          </strong>
          <span>{pluralize(modules.length, "Section")} mastered</span>
        </div>
        <div>
          <strong>
            {quizAverage || "—"}
            {quizAverage ? "%" : ""}
          </strong>
          <span>Quiz average</span>
        </div>
        <div>
          <strong>{dueCount}</strong>
          <span>Cards ready to revisit</span>
        </div>
        <div>
          <strong>{studyDays.length}</strong>
          <span>Study days recorded</span>
        </div>
      </section>

      <section className="next-step" aria-labelledby="next-step-title">
        <span className="eyebrow">Your next step</span>
        <div>
          <div>
            <h2 id="next-step-title">
              {courseComplete
                ? "Course complete — review your results"
                : `${resuming ? "Continue" : "Begin"} with Section ${suggestedModule.number}`}
            </h2>
            <p>
              {courseComplete
                ? `All ${modules.length} course ${pluralize(modules.length, "section")} ${modules.length === 1 ? "is" : "are"} demonstrated. Results brings your evidence together; optional review remains available whenever it is useful.`
                : <><strong>Section {suggestedModule.number}: {suggestedModule.title}</strong> — {resuming ? sectionPrompt(suggestedModule, progress[suggestedModule.id]) : suggestedModule.subtitle}</>}
            </p>
          </div>
          <div className="next-step-actions">
            {courseComplete ? (
              <>
                <button className="primary" onClick={() => navigate("results")}>
                  View results <ChevronRight size={18} aria-hidden="true" />
                </button>
                <button className="secondary" onClick={() => navigate("path")}>Revisit a section</button>
              </>
            ) : (
              <>
                <button className="primary" onClick={continueCourse}>
                  {mainActionLabel} <ChevronRight size={18} aria-hidden="true" />
                </button>
                {reviewAvailable && (
                  <button className="secondary" onClick={() => navigate("review")}>
                    Review {reviewBatchSize} available card{reviewBatchSize === 1 ? "" : "s"}
                  </button>
                )}
              </>
            )}
          </div>
        </div>
        {!courseComplete && reviewAvailable && (
          <p className="next-step-review-note">A short review set is available whenever it suits you; it does not hold up your course progress.</p>
        )}
        <p className="next-step-note">Practice, results and reference material remain available from the <strong>Course</strong> menu when you need them.</p>
      </section>
    </div>
  );
}

export function LearningPath({ progress, navigate }: { progress: ProgressMap; navigate: Navigate }) {
  const [remaining,filter]=useState(false);
  const [compact,reduce]=useState(false);
  const visible=modules.filter(m=>!remaining||!masteryState(progress[m.id],m.scenarios.length).mastered);
  function resume(id:string,selector:string){
    navigate(("module:"+id) as View);
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      const zone=document.querySelector<HTMLElement>(selector);
      if(!zone)return;
      zone.tabIndex=-1;zone.focus({preventScroll:true});zone.scrollIntoView({block:"start"});
    }));
  }
  return (
    <div className="page">
      <PageIntro
        eyebrow={`${modules.length}-section course`}
        title="Your course map"
        body={`Each course section builds one capability, not just a topic. Work through them in order, or return to a completed section whenever you need it.`}
      />
      <p className="path-total">
        {estimateHours(totalMinutes).replace("about", "About")} across {modules.length} course {pluralize(modules.length, "section")}. Each section includes learning, a knowledge check and applied scenarios.
      </p>
      <div className="study-controls no-print">
        <label><input type="checkbox" checked={remaining} onChange={e=>filter(e.target.checked)}/>Still to master</label>
        <label><input type="checkbox" checked={compact} onChange={e=>reduce(e.target.checked)}/>Compact view</label>
        <span role="status">{visible.length?visible.length+" of "+modules.length+" shown":"All sections mastered."}</span>
      </div>
      <div className="path-list">
        {visible.map((module) => {
          const item = progress[module.id] ?? emptyModuleProgress();
          const state = masteryState(item, module.scenarios.length);
          return (
            <article key={module.id} className="path-item" data-stage={module.number}>
              <div className={`path-number ${state.mastered ? "done" : ""}`} aria-hidden="true">
                {state.mastered ? <Check size={20} /> : String(module.number).padStart(2, "0")}
              </div>
              <div className="path-copy">
                <div className="path-meta">
                  <span>{module.minutes} min</span>
                  <SlideRangeLink range={module.slides} />
                  {state.mastered && <span className="mastered-label">Mastered</span>}
                </div>
                <h2>
                  <span className="visually-hidden">Section {module.number}: </span>
                  {module.title}
                </h2>
                {!compact&&<p>{module.subtitle}</p>}
                {!compact&&<ul className="mini-progress">
                  <li className={state.learn ? "done" : ""}>Learn{state.learn && <span className="visually-hidden"> — complete</span>}</li>
                  <li className={state.recall ? "done" : ""}>Recall{state.recall && <span className="visually-hidden"> — complete</span>}</li>
                  <li className={state.apply ? "done" : ""}>Apply{state.apply && <span className="visually-hidden"> — complete</span>}</li>
                </ul>}
                <p className="map-detail">{item.attempts?"Best check: "+item.quizScore+"%":"Check not taken"} · {item.scenariosCorrect.length}/{module.scenarios.length} scenarios correct</p>
                {!state.mastered && state.learn && <button className="text-button" onClick={()=>resume(module.id,state.recall?".scenario-panel":".knowledge-check")}>
                  {state.recall?"Finish scenarios":item.attempts?"Retry check · aim for "+MASTERY_QUIZ_THRESHOLD+"%":"Take knowledge check"}
                </button>}
              </div>
              <button className="secondary" onClick={() => navigate(`module:${module.id}`)}>
                {state.mastered ? "Revisit" : "Open section"}
                <ChevronRight size={17} aria-hidden="true" />
                <span className="visually-hidden"> section {module.number}, {module.title}</span>
              </button>
            </article>
          );
        })}
      </div>
    </div>
  );
}

export function ModuleView({
  module,
  progress,
  update,
  navigate,
  salt,
  onQuizScored,
}: {
  module: Module;
  progress: ModuleProgress;
  update: (changes: Partial<ModuleProgress>) => void;
  navigate: Navigate;
  salt: string;
  onQuizScored: (
    entry: Omit<HistoryEntry, "at">,
    missed?: Question[],
    answered?: { id: string; correct: boolean; confidence?:string }[],
  ) => number;
}) {
  // Each attempt draws a fresh sample from the stage's pool, so retaking is a
  // new test rather than a memory check of the same five items.
  const [quizAttempt, setQuizAttempt] = useState(0);
  const quizPool = useMemo(() => quizPoolFor(module.id), [module.id]);
  const quizQuestions = useMemo(
    () => shuffle(quizPool).slice(0, Math.min(QUIZ_LENGTH, quizPool.length)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [module.id, quizAttempt],
  );
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [confidence,rate]=useState<Record<string,string>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [scenarioAnswers, setScenarioAnswers] = useState<Record<string, number>>({});
  const [scenariosChecked, setScenariosChecked] = useState<Record<string, boolean>>({});

  const state = masteryState(progress, module.scenarios.length);

  const assignmentDrafted = progress.assignment.some((entry) => (entry ?? "").trim().length >= 20);

  const quizAnswered = quizQuestions.filter((question) => answers[question.id] !== undefined).length;
  const [quizChased, setQuizChased] = useState(false);
  const [resurfaced, setResurfaced] = useState(0);
  const [modelShown, setModelShown] = useState(false);
  const [revisit, setRevisit] = useState<string[]>([]);

  const submitQuiz = () => {
    // Point at the first gap rather than refusing to act. Same rule as the
    // diagnostic: the button must always do something the learner can use.
    const firstGap = quizQuestions.findIndex((question) => answers[question.id] === undefined);
    if (firstGap !== -1) {
      setQuizChased(true);
      const slot = document.getElementById(`quiz-q${firstGap + 1}`);
      slot?.scrollIntoView({ behavior: scrollBehavior(), block: "center" });
      slot?.querySelector<HTMLElement>("input, button")?.focus({ preventScroll: true });
      return;
    }
    const correct = quizQuestions.filter((question) => answers[question.id] === question.answer).length;
    const score = Math.round((correct / quizQuestions.length) * 100);
    update({ quizScore: Math.max(progress.quizScore, score), attempts: progress.attempts + 1 });
    const missed = quizQuestions.filter((question) => answers[question.id] !== question.answer);
    const answered = quizQuestions.map((question) => ({
      id: question.id,
      confidence:confidence[question.id],
      correct: answers[question.id] === question.answer,
    }));
    setResurfaced(
      onQuizScored({ kind: "quiz", moduleId: module.id, score, correct, total: quizQuestions.length }, missed, answered),
    );
    setRevisit(sectionsToRevisit(module, missed));
    setQuizSubmitted(true);
  };

  const retryQuiz = () => {
    setAnswers({});
    rate({});
    setQuizSubmitted(false);
    setQuizChased(false);
    setRevisit([]);
    setQuizAttempt((n) => n + 1);
  };

  const checkScenario = (scenarioId: string, answer: number) => {
    setScenariosChecked((current) => ({ ...current, [scenarioId]: true }));
    const scenario = module.scenarios.find((item) => item.id === scenarioId);
    if (!scenario) return;
    const attempts = { ...progress.scenarioAttempts, [scenarioId]: (progress.scenarioAttempts[scenarioId] ?? 0) + 1 };
    const solved = answer === scenario.answer && !progress.scenariosCorrect.includes(scenarioId);
    update({
      scenarioAttempts: attempts,
      ...(solved ? { scenariosCorrect: [...progress.scenariosCorrect, scenarioId] } : {}),
    });
  };

  const retryScenario = (scenarioId: string) => {
    setScenariosChecked((current) => ({ ...current, [scenarioId]: false }));
    setScenarioAnswers((current) => {
      const next = { ...current };
      delete next[scenarioId];
      return next;
    });
  };

  const scenarioAttemptTotal = module.scenarios.reduce(
    (sum, scenario) => sum + (progress.scenarioAttempts[scenario.id] ?? 0),
    0,
  );

  const lastQuizScore = quizSubmitted
    ? Math.round(
        (quizQuestions.filter((question) => answers[question.id] === question.answer).length /
          quizQuestions.length) *
          100,
      )
    : null;

  const StageIllustration = stageIllustrations[module.illustration?.includes(":") ? module.illustration : `${manifest.id}:${module.id}`] ?? GenericStageIllustration;
  const authoredVisual = module.visualAssetId ? assets.find((asset) => asset.id === module.visualAssetId) : undefined;
  const activeSection = useActiveSection(module.sections.map((_, index) => sectionId(module.id, index)));
  const previous=useReadingPlace(module,activeSection);
  const readingProgress = useReadingProgress();
  const stageState = masteryState(progress, module.scenarios.length);
  // Stages that appear in a worked case get a direct pointer to it, so the
  // abstraction and the worked instance are one click apart.
  const workedIn = caseStudies.filter((c) => c.steps.some((step) => step.moduleId === module.id));
  const stageContrasts = contrasts.filter((c) => c.moduleId === module.id);
  const allSourceIds = [...new Set(module.sections.flatMap((section) => section.sourceIds ?? []))];
  const next = modules.find((item) => item.number === module.number + 1);
  const hasCapstone = capstoneBriefs.length > 0 && capstoneSteps.length > 0;

  return (
    // data-stage drives the accent colour for everything inside this page.
    <div className="page module-page" data-stage={module.number}>
      {/* Reading progress. Purely informational, so hidden from the a11y tree —
          the contents rail already announces position semantically. */}
      <div className="reading-progress" aria-hidden="true" style={{ ["--read" as string]: readingProgress }}>
        <i />
      </div>

      <button className="back-button" onClick={() => navigate("path")}>
        <ArrowLeft size={17} aria-hidden="true" /> Course map
      </button>

      {previous&&!progress.lessonRead&&<button className="text-button no-print" onClick={()=>scrollToSection(sectionId(module.id,previous.part))}>Resume reading: {previous.heading}</button>}
      <header className="module-hero">
        <div className="module-index" aria-hidden="true">
          {String(module.number).padStart(2, "0")}
        </div>
        <div>
          <div className="path-meta">
            <span>Section {module.number} of {modules.length}</span>
            <span>
              <Clock3 size={14} aria-hidden="true" /> {module.minutes} minutes
            </span>
            <SlideRangeLink range={module.slides} />
          </div>
          <h1>
            <span className="visually-hidden">Section {module.number}: </span>
            {module.title}
          </h1>
          <p className="module-subtitle">{module.subtitle}</p>
          <div className="outcome-box">
            <strong>Capability outcome</strong>
            <span>{module.outcome}</span>
          </div>

          {/*
            The shape of the course section, before you start it. Microlearning works
            largely by making the size of the commitment visible — a section that
            announces "4 lesson parts, 10 minutes, 6 questions" is a different
            proposition from an unmarked 13,000px page. Each part marks itself
            done as you complete it.
          */}
          <ul className="stage-shape">
            <li className={progress.lessonRead ? "is-done" : ""}>
              {progress.lessonRead && <Check size={14} aria-hidden="true" />}
              <strong>{module.sections.length}</strong> lesson parts
            </li>
            <li>
              <Clock3 size={14} aria-hidden="true" />
              <strong>{module.minutes}</strong> min read
            </li>
            <li className={stageState.recall ? "is-done" : ""}>
              {stageState.recall && <Check size={14} aria-hidden="true" />}
              <strong>{quizPoolFor(module.id).length}</strong> questions
            </li>
            <li className={stageState.apply ? "is-done" : ""}>
              {stageState.apply && <Check size={14} aria-hidden="true" />}
              <strong>{module.scenarios.length}</strong> {module.scenarios.length===1?"scenario":"scenarios"}
            </li>
          </ul>

          {stageState.mastered && (
            <p className="stage-mastered-note">
              <Check size={18} aria-hidden="true" />
              <span>
                Section {module.number} demonstrated — recalled and applied. Your optional reading/reflection record
                stays separate; review cards help the learning hold over time.
              </span>
            </p>
          )}
        </div>
      </header>

      {(authoredVisual || module.illustration !== "none") && <figure className="stage-illustration">
        {authoredVisual ? (
          <>
            <img src={authoredVisual.dataUrl} alt={authoredVisual.alt} />
            {authoredVisual.caption && <figcaption>{authoredVisual.caption}</figcaption>}
          </>
        ) : <StageIllustration />}
      </figure>}

      <section className="core-idea" aria-label="The core idea of this course section">
        <span className="eyebrow">The idea to keep</span>
        <blockquote>{module.coreIdea}</blockquote>
      </section>

      {/*
        In-page contents, and on a wide screen the sticky rail beside the
        lesson.

        A course section runs to about 13,000px. Prose is held at a 68-character
        measure, which is right for reading and left a 649px empty gutter
        beside every paragraph — wider than the text column itself. The
        contents used to sit inline at the top and scroll away, so the reader
        had a very long page, no sense of shape, and half the content area
        doing nothing. Putting one in the other solves both.
      */}
      <div className="lesson-layout">
        <nav className="stage-contents" aria-label="Lesson parts in this course section">
          <span className="eyebrow">In this section</span>
          <ol>
            {module.sections.map((section, index) => (
              <li key={sectionId(module.id,index)}>
                <button
                  className={activeSection === sectionId(module.id, index) ? "active" : ""}
                  aria-current={activeSection === sectionId(module.id, index) ? "true" : undefined}
                  onClick={() => scrollToSection(sectionId(module.id, index))}
                >
                  {section.heading}
                </button>
              </li>
            ))}
          </ol>
        </nav>

      <div className="lesson-sections">
        {module.sections.map((section, index) => (
          <section key={sectionId(module.id,index)} id={sectionId(module.id, index)} className="lesson-section">
            <div className="section-count" aria-hidden="true">
              {String(index + 1).padStart(2, "0")}
            </div>
            <div>
              <h2>{section.heading}</h2>
              <LessonNotes m={module} index={index}/>
              {section.bullets && (
                <ul>
                  {section.bullets.map((bullet) => (
                    <li key={bullet}>{bullet}</li>
                  ))}
                </ul>
              )}
              {section.table && <LessonTableView table={section.table} />}
              {section.example && (
                <div className="worked-example">
                  <strong>Worked example</strong>
                  <p>{section.example}</p>
                </div>
              )}
              {section.sourceIds && section.sourceIds.length > 0 && (
                <div className="section-sources">
                  <span className="section-sources-label">Sources for this section</span>
                  <SourceChips ids={section.sourceIds} references={section.sourceReferences} />
                </div>
              )}
            </div>
          </section>
        ))}
      </div>
      </div>

      {stageContrasts.length > 0 && (
        <section className="contrast-panel">
          <span className="eyebrow">In practice</span>
          <h2>What good looks like, and what usually happens</h2>
          <p className="contrast-intro">
            Agreeing with a principle is easy. The right-hand column is what most teams are actually doing, and the
            tell is how you check which one you are in this week.
          </p>
          {stageContrasts.map((item) => (
            <article key={item.good} className="contrast">
              <div className="contrast-pair">
                <div className="contrast-good">
                  <span>Good</span>
                  <p>{item.good}</p>
                </div>
                <div className="contrast-usual">
                  <span>Usually</span>
                  <p>{item.usual}</p>
                </div>
              </div>
              <p className="contrast-tell"><strong>The tell:</strong> {item.tell}</p>
            </article>
          ))}
        </section>
      )}

      <section className="reflection-panel">
        <span className="eyebrow">Retrieval pause</span>
        <h2>Explain the core idea without copying it</h2>
        <p>Imagine a colleague asks why this section changes a product decision. Write two or three sentences from memory.</p>
        <label>
          <span className="visually-hidden">Your explanation of this section's core idea</span>
          <textarea
            value={progress.reflection}
            onChange={(event) => update({ reflection: event.target.value })}
            placeholder="In my own words…"
            rows={5}
          />
        </label>
        <label className="completion-check">
          <input
            type="checkbox"
            checked={progress.lessonRead}
            onChange={(event) => update({ lessonRead: event.target.checked })}
          />
          <span>Mark the reading and reflection as complete for your own study record.</span>
        </label>
      </section>

      <section className="knowledge-check">
        <div className="section-heading">
          <div>
            <span className="eyebrow">Active recall</span>
            <h2>Knowledge check</h2>
          </div>
          <span className="score-pill">
            Best {progress.quizScore || 0}%
            {progress.attempts > 0 && <span className="attempts"> · {progress.attempts} attempt{progress.attempts === 1 ? "" : "s"}</span>}
          </span>
        </div>
        <p className="check-note">
          {MASTERY_QUIZ_THRESHOLD}% or better completes the Recall requirement. Each attempt draws{" "}
          {quizQuestions.length} questions at random from {quizPool.length} for this section, and answer order is
          shuffled — so retaking is a fresh test, not a memory check.
        </p>
        {quizQuestions.map((question, index) => (
          <div
            key={question.id}
            id={`quiz-q${index + 1}`}
            className={`diagnostic-slot ${
              quizChased && !quizSubmitted && answers[question.id] === undefined ? "unanswered" : ""
            }`}
          >
            <QuestionCard
              question={question}
              number={index + 1}
              total={quizQuestions.length}
              salt={salt}
              selected={answers[question.id] ?? null}
              onSelect={(choice) => setAnswers((current) => ({ ...current, [question.id]: choice }))}
              submitted={quizSubmitted}
            />
            {answers[question.id]!==undefined && !quizSubmitted && <label className="confidence">Confidence (optional)
              <select value={confidence[question.id]??""} onChange={e=>rate({...confidence,[question.id]:e.target.value})}>
                <option value="">Skip</option><option value="sure">Confident</option><option value="unsure">Unsure or guessing</option>
              </select></label>}
            {quizSubmitted && confidence[question.id] && <p>{confidence[question.id]==="sure" ? answers[question.id]!==question.answer?"You felt confident here. Check which assumption led to this choice.":"Your confidence matched this answer." : "Try explaining this answer in your own words."}</p>}
          </div>
        ))}
        {!quizSubmitted ? (
          /*
            Always enabled. The diagnostic had the identical construction —
            `disabled` until every question was answered, with opacity as the
            only signal — and it read as a broken button. A click that explains
            itself beats a click that is silently swallowed.
          */
          <div className="diagnostic-submit">
            <button className="primary" onClick={submitQuiz}>
              Check my recall
              <ChevronRight size={18} aria-hidden="true" />
            </button>
            <p className="diagnostic-progress" role="status" aria-live="polite">
              {quizAnswered === quizQuestions.length
                ? `All ${quizQuestions.length} answered.`
                : `${quizAnswered} of ${quizQuestions.length} answered${
                    quizChased ? ` — ${quizQuestions.length - quizAnswered} still to go, highlighted above.` : "."
                  }`}
            </p>
          </div>
        ) : (
          <div className="quiz-result" role="status" aria-live="polite">
            <strong>
              You scored {lastQuizScore}% this attempt. Best {progress.quizScore}%.
            </strong>
            {resurfaced > 0 && (
              <p className="resurfaced-note">
                {resurfaced} card{resurfaced === 1 ? "" : "s"} covering what you missed{" "}
                {resurfaced === 1 ? "has" : "have"} been added to your review queue.
              </p>
            )}
            {/*
              Failing used to produce a score and nothing else — reread the
              whole stage, which is the least efficient response and the one
              most likely to end the session. Name the sections instead.
            */}
            {revisit.length > 0 && (
              <div className="revisit-panel">
                <span className="eyebrow">Worth rereading</span>
                <ul>
                  {revisit.map((heading) => {
                    const index = module.sections.findIndex((s) => s.heading === heading);
                    return (
                      <li key={heading}>
                        <button onClick={() => scrollToSection(sectionId(module.id, index))}>{heading}</button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
            <button className="secondary" onClick={retryQuiz}>
              <RefreshCw size={16} aria-hidden="true" /> Try these again
            </button>
          </div>
        )}
      </section>

      <section className="scenario-panel">
        <span className="eyebrow">Decision scenarios</span>
        <h2>Apply the judgement</h2>
        <p>
          {module.scenarios.length===1?"Answer the scenario correctly to complete the Apply requirement.":"Both scenarios must be answered correctly to complete the Apply requirement."}{" "}
          {progress.scenariosCorrect.length}/{module.scenarios.length} correct so far.
        </p>
        {module.scenarios.map((scenario, index) => (
          <div key={scenario.id}>
            <QuestionCard
              question={scenario}
              context={scenario.context}
              number={index + 1}
              total={module.scenarios.length}
              salt={salt}
              selected={scenarioAnswers[scenario.id] ?? null}
              onSelect={(choice) => {
                setScenarioAnswers((current) => ({ ...current, [scenario.id]: choice }));
                checkScenario(scenario.id, choice);
              }}
              submitted={Boolean(scenariosChecked[scenario.id])}
            />
            {scenariosChecked[scenario.id] && (
              <div className="scenario-retry">
                <span>
                  {progress.scenarioAttempts[scenario.id] ?? 1} attempt
                  {(progress.scenarioAttempts[scenario.id] ?? 1) === 1 ? "" : "s"}
                </span>
                <button className="secondary" onClick={() => retryScenario(scenario.id)}>
                  <RefreshCw size={16} aria-hidden="true" /> Try this scenario again
                </button>
              </div>
            )}
          </div>
        ))}
      </section>

      {module.simulation&&<DecisionPractice exercise={module.simulation}/>}
      <section className="assignment-panel">
        <span className="eyebrow">Apply it to your work</span>
        <h2>{module.assignment.title}</h2>
        <p>{module.assignment.instruction}</p>
        {module.assignment.prompts.map((prompt, index) => (
          <label key={prompt}>
            <span>{prompt}</span>
            <textarea
              rows={3}
              value={progress.assignment[index] ?? ""}
              onChange={(event) => {
                const nextAnswers = [...progress.assignment];
                nextAnswers[index] = event.target.value;
                update({ assignment: nextAnswers });
              }}
            />
          </label>
        ))}

        {/*
          Constructed response, checked against a model rather than marked.
          The assignments asked for exactly the writing this course is about
          and nothing looked at any of it. Marking free text is impossible in
          an offline single file; revealing a worked answer AFTER commitment,
          against explicit criteria, is not — and it is the difference between
          an exercise and a blank box.

          The model stays hidden until the learner has written something. Seeing
          a good answer before attempting one replaces the work with recognition.
        */}
        {module.assignment.modelAnswer && (
          <div className="model-answer">
            {!modelShown ? (
              <>
                <button
                  className="secondary"
                  onClick={() => setModelShown(true)}
                  disabled={!assignmentDrafted}
                >
                  Compare with a worked answer
                </button>
                <p className="model-gate">
                  {assignmentDrafted
                    ? "Your own answer is saved on this device. The worked answer stays available afterwards."
                    : "Write something against at least one prompt first — reading a good answer before attempting one replaces the work with recognition."}
                </p>
              </>
            ) : (
              <>
                <span className="eyebrow">One worked answer</span>
                <p className="model-caveat">
                  Not the answer. One that satisfies the criteria below, written about provider claiming — yours will be
                  about your service and should look different.
                </p>
                <LessonBody text={module.assignment.modelAnswer} />
                {module.assignment.criteria && (
                  <div className="model-criteria">
                    <span className="eyebrow">Check your own against these</span>
                    <ul>
                      {module.assignment.criteria.map((criterion) => (
                        <li key={criterion}>
                          <label>
                            <input
                              type="checkbox"
                              checked={Boolean(progress.assignmentChecks?.[criterion])}
                              onChange={(event) =>
                                update({
                                  assignmentChecks: {
                                    ...(progress.assignmentChecks ?? {}),
                                    [criterion]: event.target.checked,
                                  },
                                })
                              }
                            />
                            <span>{criterion}</span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </section>

      {workedIn.length > 0 && (
        <aside className="worked-pointer">
          <div>
            <span className="eyebrow">See it applied</span>
            <p>
              This course section is worked end to end in{" "}
              {workedIn.map((c, i) => (
                <span key={c.id}>
                  {i > 0 && (i === workedIn.length - 1 ? " and " : ", ")}
                  <strong>{c.title}</strong>
                </span>
              ))}
              , with the reasoning behind each decision.
            </p>
          </div>
          <button className="secondary" onClick={() => navigate("cases")}>
            Open worked cases
            <ChevronRight size={17} aria-hidden="true" />
          </button>
        </aside>
      )}

      <section className="source-note">
        <span className="eyebrow">Sources used in this section</span>
        <SourceChips ids={allSourceIds} />
      </section>

      {/* One-page summary. Hidden on screen; in print it replaces the page.
          Deliberately the four things worth having at a desk: the core idea,
          the capability outcome, the contrasts with their tells, and the
          artefact prompts. Not the lesson prose — that is for reading, not
          for pinning up. */}
      <section className="stage-print-summary" aria-hidden="true">
        {/* h2, not h1: the visible stage heading already owns the h1 on this
            page, and two of them breaks the document outline. */}
        <header>
          <span>Section {module.number} · {manifest.title}</span>
          <h2>{module.title}</h2>
          <p>{module.subtitle}</p>
        </header>
        <div className="print-core">
          <strong>The idea to keep</strong>
          <p>{module.coreIdea}</p>
        </div>
        <div className="print-outcome">
          <strong>You should be able to</strong>
          <p>{module.outcome}</p>
        </div>
        {stageContrasts.length > 0 && (
          <div className="print-contrasts">
            <strong>Check yourself</strong>
            <table>
              <thead>
                <tr><th>Good</th><th>Usually</th><th>The tell</th></tr>
              </thead>
              <tbody>
                {stageContrasts.map((item) => (
                  <tr key={item.good}>
                    <td>{item.good}</td>
                    <td>{item.usual}</td>
                    <td>{item.tell}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <footer>
          {manifest.title} — internal learning aid.
        </footer>
      </section>

      <div className="stage-actions">
        <button className="secondary" onClick={() => window.print()}>
          <Printer size={17} aria-hidden="true" /> Print a one-page summary
        </button>
        <span>Core idea, outcome and the checks — without the lesson prose.</span>
      </div>

      <footer className="module-footer">
        <div>
          <strong>Section status</strong>
          <span>
            {state.mastered
              ? `Mastered — recall and application complete. Quiz best ${progress.quizScore}% over ${progress.attempts} attempt${progress.attempts === 1 ? "" : "s"}; scenarios solved in ${scenarioAttemptTotal} attempt${scenarioAttemptTotal === 1 ? "" : "s"}.`
              : `Outstanding: ${[!state.recall && "Recall", !state.apply && "Apply"]
                  .filter(Boolean)
                  .join(", ")}.`}
          </span>
        </div>
        {next ? (
          <button className="primary" onClick={() => navigate(`module:${next.id}`)}>
            Next section: {next.title}
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        ) : (
          <button className="primary" onClick={() => navigate(hasCapstone ? "capstone" : "results")}>
            {hasCapstone ? "Open the capstone" : "Review learning results"}
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        )}
      </footer>
    </div>
  );
}

/**
 * The diagnostic samples ONE question per course section rather than nine at random
 * from the pool. Random sampling could miss stages entirely, which matters
 * because the result recommends a starting course section — a recommendation drawn from
 * a set that never tested half the curriculum is not worth much.
 */
function sampleDiagnostic() {
  return modules
    .map((module) => {
      const forStage = diagnosticQuestions.filter((question) => question.moduleId === module.id);
      return shuffle(forStage)[0];
    })
    .filter(Boolean);
}

export function Diagnostic({
  navigate,
  salt,
  onComplete,
}: {
  navigate: Navigate;
  salt: string;
  onComplete: (
    entry: Omit<HistoryEntry, "at">,
    missed?: Question[],
    answered?: { id: string; correct: boolean }[],
  ) => number;
}) {
  const [seed, setSeed] = useState(0);
  const questions = useMemo(
    sampleDiagnostic,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [seed],
  );
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [complete, setComplete] = useState(false);

  const correct = questions.filter((question) => answers[question.id] === question.answer).length;

  // Recommend the earliest section with a wrong answer, so the learner starts at
  // the first break in the chain rather than the most-missed topic.
  const missedModuleIds = questions
    .filter((question) => answers[question.id] !== question.answer)
    .map((question) => question.moduleId);
  const recommendation =
    modules.find((module) => missedModuleIds.includes(module.id)) ?? modules[modules.length - 1];
  const allCorrect = missedModuleIds.length === 0;

  const answered = questions.filter((question) => answers[question.id] !== undefined).length;

  /** Set once you have tried to submit with gaps, so the gaps get marked. */
  const [chased, setChased] = useState(false);
  const [resurfacedCards, setResurfacedCards] = useState(0);

  const [paged,pageMode]=useState(false);
  const [page,setPage]=useState(0);
  function showPage(index:number){
    setPage(index);
    requestAnimationFrame(()=>{
      const el=document.getElementById("diagnostic-q"+(index+1));
      el?.scrollIntoView({behavior:scrollBehavior(),block:"center"});
      (el?.querySelector<HTMLElement>("input:checked, button[aria-pressed=true]") ??
        el?.querySelector<HTMLElement>("input, button"))?.focus({preventScroll:true});
    });
  }
  const submit = () => {
    const firstGap = questions.findIndex((question) => answers[question.id] === undefined);
    if (firstGap !== -1) {
      setChased(true);
      if(paged)return showPage(firstGap);
      const slot = document.getElementById(`diagnostic-q${firstGap + 1}`);
      slot?.scrollIntoView({ behavior: scrollBehavior(), block: "center" });
      // Move focus as well as the viewport, so this works for a keyboard or
      // screen-reader user rather than only for a sighted mouse user.
      slot?.querySelector<HTMLElement>("input, button")?.focus({ preventScroll: true });
      return;
    }
    setComplete(true);
    const missed = questions.filter((question) => answers[question.id] !== question.answer);
    setResurfacedCards(onComplete({
      kind: "diagnostic",
      score: Math.round((correct / questions.length) * 100),
      correct,
      total: questions.length,
    }, missed, questions.map((question) => ({ id: question.id, correct: answers[question.id] === question.answer }))));
    window.scrollTo({ top: 0, behavior: scrollBehavior() });
  };

  const restart = () => {
    setAnswers({});
    setComplete(false);
    setChased(false);
    setPage(0);
    setSeed((value) => value + 1);
  };

  return (
    <div className="page narrow-page">
      <PageIntro
        eyebrow="Five-minute diagnostic"
        title="Find the first weak link"
        body={`This is not a grade. It draws one question per course section from a ${diagnosticQuestions.length}-item pool kept separate from the course quizzes, so every section is tested and a good score means the ideas transfer rather than that you remember the wording.`}
      />
      {!complete ? (
        <section className="knowledge-check diagnostic-list">
          {questions.length>1&&<label className="study-controls"><input type="checkbox" checked={paged} onChange={e=>{
            pageMode(e.target.checked);
            if(e.target.checked)setPage(Math.max(0,questions.findIndex(q=>answers[q.id]===undefined)));
          }}/>One question at a time</label>}
          {questions.map((question, index) => (
            <div
              key={question.id}
              hidden={paged&&index!==page}
              id={`diagnostic-q${index + 1}`}
              className={`diagnostic-slot ${chased && answers[question.id] === undefined ? "unanswered" : ""}`}
            >
              <QuestionCard
                question={question}
                number={index + 1}
                total={questions.length}
                salt={salt}
                selected={answers[question.id] ?? null}
                onSelect={(choice) => setAnswers((current) => ({ ...current, [question.id]: choice }))}
                submitted={false}
              />
            </div>
          ))}

          {/*
            The button used to be `disabled` until all nine were answered, with
            nothing but opacity to say so. Nine questions is a long scroll, so
            missing one is easy — and the result was a solid-looking primary
            button that did nothing when clicked, with no clue which question
            was outstanding.

            It is always enabled now. If anything is missing, the click takes
            you to the first gap and marks the rest, which is what you actually
            wanted the button to tell you.
          */}
          {paged&&<div className="study-controls">
            <button className="secondary" disabled={!page} onClick={()=>showPage(page-1)}>Previous question</button>
            <button className="secondary" disabled={page===questions.length-1} onClick={()=>showPage(page+1)}>Next question</button>
          </div>}
          <div className="diagnostic-submit">
            <button className="primary" onClick={submit}>
              Show recommendation
              <ChevronRight size={18} aria-hidden="true" />
            </button>
            <p className="diagnostic-progress" role="status" aria-live="polite">
              {answered === questions.length
                ? `All ${questions.length} answered.`
                : `${answered} of ${questions.length} answered${
                    chased ? ` — ${questions.length - answered} still to go${paged?".":", highlighted above."}` : "."
                  }`}
            </p>
          </div>
        </section>
      ) : (
        <>
          <section className="diagnostic-result" role="status" aria-live="polite">
            <span className="result-score">
              {correct}/{questions.length}
            </span>
            <div>
              <span className="eyebrow">Recommended starting point</span>
              <h2>
                Section {recommendation.number}: {recommendation.title}
              </h2>
              <p>
                {allCorrect
                  ? `You answered every question correctly. Start with ${recommendation.title} and try the decision scenarios.${capstoneBriefs.length && capstoneSteps.length ? " The capstone is available when you’re ready to bring it all together." : ""}`
                  : recommendation.outcome}
              </p>
              {resurfacedCards > 0 && (
                <p className="resurfaced-note">
                  {resurfacedCards} card{resurfacedCards === 1 ? "" : "s"} covering what you missed{" "}
                  {resurfacedCards === 1 ? "has" : "have"} been added to your review queue.
                </p>
              )}
              <div className="button-row">
                <button className="primary" onClick={() => navigate(`module:${recommendation.id}`)}>
                  Begin here
                  <ChevronRight size={18} aria-hidden="true" />
                </button>
                <button className="secondary" onClick={restart}>
                  <RefreshCw size={16} aria-hidden="true" /> New set
                </button>
              </div>
            </div>
          </section>
          <section className="diagnostic-review">
            <h2>Review your answers</h2>
            {questions.map((question) => (
              <article key={question.id} className="diagnostic-review-item">
                <h3>{question.prompt}</h3>
                <Feedback correct={answers[question.id] === question.answer} rationale={question.rationale} />
              </article>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
