import type { TrainingPackage } from "../src/package-model";
import { workshopQualityProfile } from "../src/course-quality-profiles";
import { refreshLinks } from "./links";
import { evaluateCourse } from "./quality";

// Keep all deck pages so a lesson can still open a cross-section citation.
// Omit unrelated optional activities instead of exposing unfinished content.
export function sectionPreview(entry: TrainingPackage, sectionId: string) {
  const c = entry.content;
  const section = c.modules.find(m => m.id === sectionId);
  if (!section) return;
  const belongs = (item: {moduleId?:string}) => item.moduleId === sectionId;
  const ids = new Set(section.sections.flatMap(p => [...(p.sourceIds ?? []), ...(p.sourceReferences ?? []).map(ref => ref.sourceId)]));
  const pages = new Set(section.sections.flatMap(p => p.sourceReferences?.flatMap(ref => ref.slideNumbers ?? []) ?? []));
  const slides = c.slides.filter(s => pages.has(s.n) || s.stage === sectionId).map(s => ({ ...s, stage: sectionId }));
  const assets = c.assets?.filter(a => section.visualAssetId === a.id || slides.some(s => s.assetId === a.id));
  assets?.forEach(a => { if (a.sourceId) ids.add(a.sourceId); });
  const one = refreshLinks({
    manifest: { ...entry.manifest, status: "draft" },
    qualityProfile: workshopQualityProfile(1,entry.manifest.format==="awareness"),
    content: { ...c, modules:[section], sources:c.sources.filter(s => ids.has(s.id)),
      slides, assets, slideCount: slides.length, diagnosticQuestions:c.diagnosticQuestions.filter(belongs),
      flashcards:c.flashcards.filter(belongs), glossary:c.glossary.filter(belongs), contrasts:c.contrasts.filter(belongs),
      supplementaryQuestions:c.supplementaryQuestions.filter(belongs), toolkitTemplates:[], caseStudies:[], fieldGuide:[],
      capstoneBriefs:[], capstoneSteps:[], capstoneRubric:[], divergences:[], exemplars:[],
    },
  });
  if (!evaluateCourse(one).some(issue => issue.severity === "error")) return one;
}
