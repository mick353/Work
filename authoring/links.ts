import type { TrainingPackage, SourceReference } from "../src/package-model";

/** Turn the legacy display value (for example "4–6, 9") into slide numbers. */
export function parseSlideReference(value: string | undefined): number[] {
  if (!value?.trim()) return [];
  const numbers = new Set<number>();
  for (const part of value.split(",")) {
    const range = part.trim().match(/^(\d+)\s*(?:–|-)\s*(\d+)$/);
    if (range) {
      const start = Number(range[1]);
      const end = Number(range[2]);
      if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || Math.abs(end - start) > 10000) continue;
      for (let number = Math.min(start, end); number <= Math.max(start, end); number += 1) numbers.add(number);
      continue;
    }
    if (/^\d+$/.test(part.trim())) numbers.add(Number(part.trim()));
  }
  return [...numbers].filter(Number.isInteger).sort((a, b) => a - b);
}

/** Keep learner-facing references compact while preserving every selected slide. */
export function formatSlideReference(numbers: number[]): string {
  const selected = [...new Set(numbers)].filter(Number.isInteger).sort((a, b) => a - b);
  const groups: string[] = [];
  for (let index = 0; index < selected.length;) {
    const start = selected[index];
    let end = start;
    while (selected[index + 1] === end + 1) {
      index += 1;
      end = selected[index];
    }
    groups.push(start === end ? String(start) : `${start}–${end}`);
    index += 1;
  }
  return groups.join(", ");
}


export function refreshLinks(entry: TrainingPackage): TrainingPackage {
  const c = entry.content;
  const positions = new Map(c.modules.map((m, i) => [m.id, i + 1]));
  return { ...entry, content: {
    ...c,
    modules: c.modules.map((m, i) => ({
      ...m, number: i + 1, slides: formatSlideReference(c.slides.filter(s => s.stage === m.id).map(s => s.n)),
    })),
    caseStudies: c.caseStudies.map(study => ({...study, steps: study.steps.map(step => ({
      ...step, stage: positions.get(step.moduleId) ?? step.stage,
    }))})),
  }};
}

export function removalImpact(entry: TrainingPackage, removed: number[]) {
  const numbers = new Set(removed);
  const affected: string[] = [];
  const affectedRange = (label?: string) => parseSlideReference(label).some(n => numbers.has(n));
  function detach(refs: SourceReference[] | undefined, name: string) {
    return refs?.map(ref => {
      const lost = ref.slideNumbers?.filter(n => numbers.has(n));
      if (!lost?.length) return ref;
      affected.push(name + " · " + formatSlideReference(lost));
      return { ...ref, slideNumbers: ref.slideNumbers?.filter(n => !numbers.has(n)),
        removedSlides: [...new Set([...(ref.removedSlides ?? []), ...lost])] };
    });
  }
  const c = entry.content;
  const modules = c.modules.map(m => ({ ...m, sections: m.sections.map((part, i) => ({
    ...part, sourceReferences: detach(part.sourceReferences, "Section " + m.number + ", lesson " + (i + 1)),
  })) }));
  const fieldGuide = c.fieldGuide.map((g, i) => {
    const name = "Field guide " + (i + 1);
    const unlink = affectedRange(g.slides);
    if (unlink) affected.push(name + " · " + g.slides);
    return { ...g, slides: unlink ? undefined : g.slides,
      pendingSlides: unlink ? g.slides : g.pendingSlides, sourceReferences: detach(g.sourceReferences, name) };
  });
  const divergences = c.divergences.map((d, i) => {
    if (!affectedRange(d.slides)) return d;
    affected.push("Source difference " + (i + 1) + " · " + d.slides);
    return { ...d, pendingSlides: d.slides, slides: "" };
  });
  const warning = affected.length ? "\n\nReview these citations before exporting again:\n" + affected.join("\n") : "";
  return { warning, entry: { ...entry, content: { ...c, modules, fieldGuide, divergences } } };
}
