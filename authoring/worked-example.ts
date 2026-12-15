import type { Question } from "../src/package-model";
import { createDraftLineage, EMPTY_RELEASE_CHECKLIST, packageForExport } from "./draft";
import { guidedCourse } from "./reuse";

// Use the same short-course starter and portable draft path as a trainer.
// No templates, saved drafts, approvals or learner progress are copied in.
export function workedExample() {
  const lineage = createDraftLineage();
  const entry = guidedCourse(0, "Hand over an unfinished request", lineage.draftId);
  const { content, manifest } = entry;
  Object.assign(manifest, {
    subtitle: "A worked example for a fictional service desk",
    publisher: "Workshop examples",
    source: "Harbour Desk handover rule (fictional training exercise)",
    summary: "You are finishing a shift with a request still open. Leave a note the next shift can act on without repeating your work.",
    arc: "From a vague update to a clear next action",
  });
  const source = content.sources[0];
  source.title = "Harbour Desk handover rule";
  source.publisher = "Harbour Desk (fictional)";
  source.note = "Exercise only: state the last verified fact, name the agreed owner and specify the next action and check time. A check time is not a promised result.";
  const section = content.modules[0];
  section.title = "Write a usable handover";
  section.subtitle = "Make the next action clear";
  section.outcome = "Turn a vague update into a note stating what is known, who has agreed to act, what they will do and when.";
  section.coreIdea = "Give the next shift a check they can perform, not a result they cannot guarantee.";
  section.sections = [
    {
      heading: "Separate facts from expectations",
      body: "At Harbour Desk, a fictional service team, each shift leaves a note for the next. Start with the last thing you can verify. Sending a request for a booking change proves it was sent. It does not prove that the booking was changed. If a reply is missing, say so.",
      sourceIds: [source.id],
    },
    {
      heading: "Make the next check specific",
      body: "Agree who will take the next action. Name that person, describe the action and give a check time. The owner can check for a reply even if the venue has not responded. Read your note as if you were starting the next shift. Would you know what to do without asking the writer?",
      example: "Instead of “Venue should confirm soon”, write “Change requested at 2 pm. No reply yet. Jo agreed to check the booking inbox at 4 pm today.”",
      sourceIds: [source.id],
    },
  ];

  // Pair each choice with its feedback so the correct answer stays unlabelled.
  function item(id: string, prompt: string, rationale: string, choices: [string, string][]): Question {
    return {
      id, moduleId: section.id, prompt, rationale,
      options: choices.map(([text]) => text),
      answer: choices.findIndex(([, note]) => !note),
      optionNotes: choices.map(([, note]) => note),
    };
  }
  section.questions = [
    item(section.questions[0].id, "You sent a change request but have no reply. Which update can you verify?",
      "Sending is the last confirmed event. The outcome is still open.", [
        ["The booking is being changed.", "The venue may not have read the request."],
        ["Change requested; awaiting reply.", ""],
        ["The venue has accepted it.", "Acceptance needs a reply."],
        ["The booking will change today.", "The venue has not confirmed a time."],
      ]),
    item(section.questions[1].id, "Which wording shows that someone has accepted the next action?",
      "Agreement makes responsibility clear to both shifts.", [
        ["Jo was copied into the email.", "Receiving a copy does not mean accepting a task."],
        ["Jo is rostered on next shift.", "Being present is not an agreement to act."],
        ["Jo agreed to check.", ""],
        ["Jo usually handles venue enquiries.", "A usual role does not confirm this handover."],
      ]),
    item(section.questions[2].id, "The venue has given no response time. What can the new owner commit to?",
      "Checking the inbox is within the owner’s control.", [
        ["Check for replies at 4 pm.", ""],
        ["Get the venue’s answer by 4 pm.", "The reply depends on someone else."],
        ["Finish the booking change by 4 pm.", "There is no confirmed change yet."],
        ["Send the confirmed booking at 4 pm.", "That assumes confirmation will arrive."],
      ]),
    item(section.questions[3].id, "“No reply yet. Jo agreed to check the inbox later.” What would most help the next shift?",
      "A specific check time makes the action observable.", [
        ["The name of the previous shift", "The next owner is already known."],
        ["An estimate of the likely outcome", "An estimate does not schedule the check."],
        ["A copy of the original request", "The original request cannot set the next check."],
        ["The agreed check time", ""],
      ]),
  ];
  section.scenarios = [{
    context: "At 11 am you asked for a replacement pass. There is no reply. Sam agreed to check the inbox at noon today.",
    ...item(section.scenarios[0].id, "Which handover leaves the next shift able to act?",
      "The note separates a sent request from an unconfirmed outcome and assigns a timed check.", [
        ["Pass requested at 11. Sam will collect the new pass at noon.", "Collection assumes it will be ready."],
        ["Pass requested at 11. No reply. Sam checks the inbox at noon.", ""],
        ["Pass requested at 11. No reply. Next shift should check at noon.", "The agreed owner is lost."],
        ["Pass requested at 11. No reply. Sam checks the inbox when free.", "The agreed check time is lost."],
      ]),
  }];
  section.assignment = {
    title: "Rewrite a vague update",
    instruction: "Replace “Waiting on catering”. You emailed the order at 9 am today. There is no reply. Kim agreed to check the orders inbox at 11 am.",
    prompts: ["What can you verify?", "Who will do what, and when?"],
    modelAnswer: "I emailed the catering order at 9 am today. We have not received a reply. Kim agreed to check the orders inbox for confirmation at 11 am today.",
    criteria: ["Reports the sent order without claiming acceptance.", "Names Kim, the orders inbox and the 11 am check."],
  };
  content.diagnosticQuestions = [
    item(content.diagnosticQuestions[0].id, "A courier has not replied. Pat agreed to check tracking at 3 pm. What should follow “Collection requested, no reply”?",
      "Pat can check tracking at the agreed time without guaranteeing collection.", [
        ["Pat will have the parcel collected by 3 pm.", "Collection is not confirmed."],
        ["The team will check tracking at 3 pm.", "The agreement was with Pat."],
        ["Pat checks tracking at 3 pm.", ""],
        ["Pat will check tracking after the next break.", "The agreed time is missing."],
      ]),
  ];
  const prompts = {
    definition: ["What is a check time?", "When the owner will look for an update."],
    application: ["Lee accepts a 2 pm check for a missing quote. What do you write?", "Quote requested, no reply. Lee will check the quotes inbox at 2 pm today."],
    discrimination: ["“Answer by noon” or “check at noon” if no reply is guaranteed?", "Check at noon. It promises an action, not an outcome."],
  };
  for (const card of content.flashcards) [card.front, card.back] = prompts[card.kind];
  content.glossary[0].term = "Agreed owner";
  content.glossary[0].definition = "The person who accepted responsibility for the next action.";
  content.contrasts[0] = {
    moduleId: section.id,
    usual: "The next shift should follow up soon.",
    good: "Jo agreed to check the booking inbox at 4 pm today.",
    tell: "Can you point to a person, an action and a time?",
  };
  return { package: packageForExport(entry), release: { ...EMPTY_RELEASE_CHECKLIST }, lineage };
}
