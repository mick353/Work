// Stable IDs keep shortcuts and Help independent of the directory's visual order.
export const tools = {
  library: {
    name: "My courses",
    summary: "Open a saved draft, keep a checkpoint or recover an earlier version.",
    example: "Before replacing slides, save a checkpoint called “Original deck”. Restore as copy opens a separate draft without release approval.",
    keywords: "manage backup history restore snapshot reminder local library versions save",
  },
  plan: {
    name: "Start from a plan",
    summary: "Create a separate course with suggested sections. Your current draft stays saved.",
    example: "Choose Short awareness for one focused decision, or Practical skills for a demonstration followed by practice.",
    keywords: "guided new template structure headings format starter",
  },
  outline: {
    name: "Course outline",
    summary: "Jump to a section, find unfinished work or change the teaching order.",
    example: "Move the safety briefing ahead of the exercise. Check the order before applying it. Check any section numbers in your text afterwards.",
    keywords: "arrange reorder organise move sequence issues blockers",
  },
  reuse: {
    name: "Reuse content",
    summary: "Copy a section or question into this draft without changing the original.",
    example: "Borrow a question from another course. Check the destination section before adding it to the question bank.",
    keywords: "copy bank duplicate saved import slides",
  },
  replace: {
    name: "Find and replace",
    summary: "Preview a wording change and choose which matches to replace.",
    example: "Rename a team across lessons and questions. Select only the fields that should change, then recheck the answers.",
    keywords: "rename update text edit bulk change search",
  },
  import: {
    name: "Spreadsheet import",
    summary: "Bring in a batch of questions, glossary terms or review cards. For one item, use Teach or Reinforce directly.",
    example: "Choose Knowledge questions, copy the headings into Excel and start in row 2. Copy the headings and your completed rows back into Workshop. Preview the answers before importing.",
    keywords: "paste quiz excel bulk upload csv tsv flashcards import workbook xlsx template",
  },
  coach: {
    name: "Teaching checks",
    summary: "Spot repeated questions, missing examples and gaps between lessons and tests.",
    example: "If a lesson promises a decision but tests only a definition, try a scenario. These suggestions do not block export.",
    keywords: "quality sources outcomes alignment assessment errors advice",
  },
  compare: {
    name: "Compare versions",
    summary: "See how another draft differs from this one. Neither copy changes.",
    example: "Compare a colleague’s JSON with your draft before deciding which to keep. This does not merge copies. Download the change summary if needed.",
    keywords: "history checkpoint revision changes differences compare files",
  },
  device: {
    name: "Device preview",
    summary: "Try the learner view on a smaller screen or with larger text.",
    example: "Try 390 px and 150% text. Can you still read each answer and reach it with Tab? Check a real device before release too.",
    keywords: "test mobile phone tablet zoom accessibility width keyboard",
  },
  review: {
    name: "Reviewer feedback",
    summary: "Send a worksheet, import comments and track your responses.",
    example: "Ask a colleague to flag unclear questions. Return here with their comments file before changing the course.",
    keywords: "review copy request share feedback worksheet notes resolved approval collaboration handover json",
  },
  facilitate: {
    name: "Run a group session",
    summary: "Discuss scenarios with a group and reveal the reasoning when ready.",
    example: "Ask everyone to choose an option and explain why. Reveal the reasoning only after the group has discussed the alternatives.",
    keywords: "facilitate facilitator classroom workshop discussion answers trainer guide print",
  },
} as const;

export type ToolId = keyof typeof tools;
export type ToolView = ToolId | "directory";

export const toolGroups = [
  {label: "Manage my courses", ids: ["library"]},
  {label: "Build my course", ids: ["plan", "outline", "reuse"]},
  {label: "Edit in bulk", ids: ["replace", "import"]},
  {label: "Check my course", ids: ["coach", "compare", "device"]},
  {label: "Work with others", ids: ["review", "facilitate"]},
] as const satisfies readonly {label:string; ids: readonly ToolId[]}[];

export const toolIds = toolGroups.flatMap(group => [...group.ids]);
