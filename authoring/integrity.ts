import type { TrainingPackage } from "../src/package-model";
import type { AuthoringDraft, ReleaseChecklist } from "./draft";

export function calendarDate(value: string, isoOnly = false): boolean {
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  const long = !isoOnly && /^(\d{1,2}) ([A-Za-z]+) (\d{4})$/.exec(value.trim());
  if (!iso && !long) return false;
  const months = "january february march april may june july august september october november december".split(" ");
  const [year, month, day] = iso ? iso.slice(1).map(Number)
    : long ? [Number(long[3]), months.indexOf(long[2].toLowerCase()) + 1, Number(long[1])] : [];
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function hasChecks(r: ReleaseChecklist) {
  return r.subjectMatterChecked || r.learningFlowChecked || r.handlingChecked || r.releaseApproved || r.advisoriesReviewed;
}

// A digest detects stale declarations. It is not a signature or proof of authority.
export async function reviewDigest(entry: TrainingPackage, release: ReleaseChecklist) {
  const {previousDecision: _history, ...decisions} = release;
  const input = JSON.stringify([entry, decisions]);
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, "0")).join("");
}

export async function bindReview(draft: AuthoringDraft) {
  if (hasChecks(draft.release)) draft.reviewDigest = await reviewDigest(draft.package, draft.release);
  return draft;
}

export function retireChecks(r: ReleaseChecklist): ReleaseChecklist {
  if (!hasChecks(r)) return r;
  const { previousDecision: _previous, ...snapshot } = r;
  return {
    ...r, subjectMatterChecked: false, learningFlowChecked: false, handlingChecked: false,
    releaseApproved: false, advisoriesReviewed: false,
    previousDecision: snapshot,
  };
}
