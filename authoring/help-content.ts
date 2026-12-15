// The quick start, tool tips and searchable guide share the same descriptions.
export const pageHelp = {
  instructions: {
    task: "Choose a starting point",
    steps: [
      "Start blank for a standard course. For a short course, choose Start from a guided plan → Short awareness.",
      "Clone a published template to adapt its structure. It becomes a separate draft. Save your current work first.",
      "Returning? Use My courses & history in this browser or Open saved JSON for a downloaded draft.",
    ],
    example: "Audience: new service desk staff. Goal: leave the next shift an actionable note. Evidence: a colleague can identify who acts next, what they do and when.",
  },
  setup: {
    task: "Give the course an identity and a source",
    steps: [
      "Choose a unique course ID. Keep it stable for future versions of the same course. Use a different ID for a different course so learner progress stays separate.",
      "Write the title, audience and outcome in learner language. Use the learning arc to show the change from start to finish. Leave Status as Draft while writing.",
      "Register each source once. Explain the claim it supports. Use a direct, readable link if public; leave the link blank for an internal document. Record Checked only after reading it.",
    ],
    example: "Title: Hand over an unfinished request. Learning arc: From a vague update to a clear next action. Source note: The fictional Harbour Desk rule defines the owner, action and check time.",
  },
  stages: {
    task: "Build one section before starting another",
    steps: [
      "Select the course section. Write a measurable outcome, a core idea and at least two lesson parts. Explain the idea, then show it in use. Select a supporting source for each part.",
      "Write four or more knowledge questions. Give each four choices, a reason for the correct answer and specific feedback for every wrong answer. Add two applied scenarios (one or two for Short awareness).",
      "Set a task with a prompt, a worked answer and at least two observable criteria. Complete Reinforce for the same section. In a longer course, use Try this section before finishing the others.",
    ],
    example: "Outcome: Rewrite a vague update as a timed handover. Core idea: Promise a check, not a result. Lesson parts: Separate facts from expectations → Make the next check specific. Criterion: The note names the owner and check time.",
  },
  supports: {
    task: "Give learners a different way to practise",
    steps: [
      "Choose the same section you just taught. Add an independent diagnostic question in a fresh situation. Do not repeat the quiz wording.",
      "Create three review cards: define a term, apply it to a situation and distinguish it from a plausible alternative.",
      "Define a glossary term and contrast a common habit with better practice. Name the observable difference. Repeat for every section.",
    ],
    example: "Definition: What is a check time? Application: What would you write if a quote is late? Discrimination: How does “check at noon” differ from “answer by noon”? Contrast: “Someone will chase it” versus “Jo checks the inbox at noon.”",
  },
  advanced: {
    task: "Add only the extras that help someone do the job",
    steps: [
      "Link a worked case to the sections it demonstrates. Use a toolkit for a reusable prompt, a field guide for a quick lookup and an exemplar for a finished document.",
      "Use a capstone when the learner needs to combine skills. Include a brief, a production step and a rubric. A one-section course can work without one.",
      "Finish or remove any partly built optional items before preview. Explain any differences from the governing material and check the citations.",
    ],
    example: "Toolkit prompt: Last verified fact / agreed owner / next check / time. Worked example: Order sent, no reply / Kim / check orders inbox / 11 am today.",
  },
  media: {
    task: "Choose a section image or cite a slide",
    steps: [
      "For one illustration, attach a section visual. For a reference deck, register its source in Course setup first, then choose that source before import.",
      "Import a PDF or slide images. Export PowerPoint to PDF first. Review slide order, titles, section assignments and text alternatives.",
      "Return to Teach or the field guide. Pick the source and matching slides. If a slide is missing or replaced, check the revised selection before confirming it.",
    ],
    example: "Visual: a handover note with the action highlighted. Alternative text: “Kim will check the orders inbox at 11 am. The order is still unconfirmed.” A citation to the slide is separate from the illustration.",
  },
  review: {
    task: "Test the learner journey before release",
    steps: [
      "Select a blocker to open its editor. Fix the underlying issue and return here. Warnings are advice, not export locks.",
      "Use Preview course to continue a test, or Start a fresh test to begin at zero. Try a wrong answer, read the feedback, retry and check Results.",
      "After real review and approval, set Status to Available and complete the release record. Content changes can invalidate confirmations. Export only for the approved audience.",
    ],
    example: "A trainer correcting the wording needs the editable draft JSON. A colleague reviewing the wording needs the review worksheet. A learner studying offline needs the approved training HTML.",
  },
} as const;

export type WorkshopPage = keyof typeof pageHelp;

export const toolHelp = [
  ["My courses", "Return to a saved draft or save a named checkpoint before a big change. Restore as copy keeps the original and opens a separate draft without release approval."],
  ["New from a plan", "Start a separate draft with suggested headings. Choose Short awareness for one focused decision, or Practical skills for demonstration, practice and reflection."],
  ["Reuse content", "Copy a section from another draft or add a question to the active section’s question bank. Check the source links afterwards. Course-wide cases and capstones stay behind."],
  ["Compare", "Check a saved version or another trainer’s JSON against your current draft. Download a short change summary or check every difference. Comparison does not merge the two copies."],
  ["Review copy", "Make a checkpoint. Send the read-only HTML worksheet to a reviewer. Read their comments JSON here against the unchanged draft. Save comments to the review list to track responses against a local checkpoint. Keep the original file. Comments are not approval."],
  ["Teaching checks", "Look for repeated prompts, missing terms and sources needing review. Use the suggestions to improve the lesson, then ask someone to try it."],
  ["Device preview", "After clearing content blockers, test narrow screens, larger text and keyboard navigation. Check a real device before release too."],
  ["Facilitate", "Lead a group through scenarios. Ask for reasons before revealing the answer. Keep the facilitator guide with trainers because it includes answers."],
  ["Course outline", "Move sections up or down, then apply the order. Open a section to teach it or jump to its first outstanding check. Undo reverses the last edit in this session."],
  ["Find and replace", "Update a term consistently across lessons and questions. Check each before and after, then apply only the replacements you want."],
  ["Spreadsheet import", "Choose a section and download a template. Paste the headings and rows or open the completed CSV. Check the preview before importing. Fill empty slots first, then add new entries."],
] as const;

export const quickStart = [
  ["Set up", "Name the course, state the goal and register your sources."],
  ["Teach and reinforce", "Build one section, its questions, assignment and review material."],
  ["Test and share", "Clear blockers, preview as a learner and save a draft for review."],
] as const;

export const connections = [
  ["Sources and slides", "Register the document in Course setup. Import its slides under Media & source deck. In Teach, choose the source and cite only the slides that support that lesson part. Use the same source in a field guide."],
  ["Sections and questions", "A section ID links lesson parts, questions, scenarios, assignments, review cards and media. Change the display title to rename a section. Use the section selector to check which one you are editing."],
  ["Review and Results", "The section needs a best knowledge check of at least 75% and all scored scenarios correct for mastery. Reading, diagnostic scores, mixed practice, confidence ratings and optional simulations do not replace those checks."],
  ["Outputs", "Preview and final learner files use the same course content. Test progress is separate. A draft JSON includes embedded media, not learner results, local history or the original PowerPoint."],
] as const;

export const topics = {
  start: {
    title: "Quick start",
    lines: [...quickStart.map(([name, detail]) => name + ": " + detail),
      "Start with the decision someone should make at work. One section is enough for one focused task. Add more only when the learner needs another step.",
      "Standard courses need at least 120 lesson body words and 50 worked-answer words per section. Short awareness needs 60 and 25 respectively. Both need at least two lesson parts, four questions and Reinforce. Follow the minimums shown in Teach if a course sets higher requirements.",
      "Save/share draft works before the course is complete. Only approved final files are for learners."],
  },
  worked: {
    title: "Worked mini-course",
    lines: [
      "Idea: A new shift keeps repeating work because notes say “waiting” without saying what happens next.",
      "Course setup: Choose Short awareness. Use the fictional Harbour Desk handover rule as the source for a one-section exercise.",
      "Teach: Show how to separate facts from promises. Check understanding with four questions, then ask the learner to choose a handover for a missing pass and write one for a catering order.",
      "Reinforce: Change the setting to a courier for the diagnostic. Add three cards, an agreed-owner definition and a practice contrast. This exercise needs no deck or capstone.",
      "Review & export: Try the scenario, then compare your own note to the worked answer. The example is a complete draft, not approved material. Adapt the ID, sources and content before real review. After approval, use Export training HTML for offline study.",
    ],
    keywords: "sample demo tutorial walkthrough editable example",
  },
  links: {
    title: "How things connect",
    lines: connections.map(([name, detail]) => name + ": " + detail),
    keywords: "mastery score zero slide references citations",
  },
  tools: {
    title: "Course tools",
    lines: toolHelp.map(([name, detail]) => name + ": " + detail),
    keywords: "advanced features versions history",
  },
  export: {
    title: "Why can’t I export?",
    lines: [
      "A content blocker stops full preview and final files. Warnings and notes do not. You can always download an editable draft.",
      "Draft is for writing, In development for testing and Retired for courses no longer in use. Available is the only release status. It does not publish anything.",
      "Record only completed checks and genuine approval. After edits, check the record again. Downloading a file does not upload it.",
    ],
    keywords: "locked blocked greyed out disabled cannot can't publish warning checklist approval",
  },
  save: {
    title: "Saving and recovery",
    lines: [
      "Autosave stays in this browser. Before changing devices, clearing site data or handing over, choose Save/share draft. Protect that JSON like the source documents it contains.",
      "Open saved JSON to continue on another device. Save the current course first. Agree who edits next; two copies will not merge automatically.",
      "Resume editing returns to the last recorded field in this browser when available. Undo and Redo cover up to 25 edits while this draft stays open. They never restore release approval.",
      "Before a major edit, open Course tools → My courses and save a named checkpoint. Under Version history choose Restore as copy to recover an earlier version without overwriting the original.",
      "If another tab saved first, choose Download this copy before Reload latest. Use Compare to check differences. If local storage is unavailable, keep downloaded backups.",
    ],
    keywords: "restore lost backup file import share sharing crash conflict recover",
  },
  teach: {
    title: "Teaching better courses",
    lines: [
      "Write the task first. Replace “Understand handovers” with “Write a note the next shift can act on”. Test the same skill you promised.",
      "Show a weak example and a stronger one. Ask what changed. Let the learner try a different situation before revealing your worked answer.",
      "Use realistic mistakes for wrong choices. Keep options similar in length. Explain what the learner missed and how to decide next time.",
      "Include the point of the image in words. Test with a colleague who has not seen the draft. If they hesitate, ask what they expected before explaining the answer.",
    ],
    keywords: "writing instructional design assessment feedback distractors accessibility",
  },
  outputs: {
    title: "Which file should I share?",
    lines: [
      "Trainer editing: Save/share draft downloads JSON with embedded images and slides.",
      "On Teach, preview a finished lesson part or activity, then select Back to editing. In Media, browse and assign slides without changing lesson citations.",
      "Reviewer commenting: Course tools → Review copy produces a worksheet with answers, not a learner file.",
      "Learner studying offline: Export training HTML creates a single standalone course.",
      "Web custodian: Export hosted-course ZIP for one web address. Use the repository ZIP to install in the combined catalogue. Both include release records: send them only to authorised custodians, not learners.",
    ],
    keywords: "download handoff handover email sharing public website hosting",
  },
};
