# Course Workshop

The trainer-facing authoring tool for Product Practice courses.

- **Online:** <https://mick353.github.io/Work/course-workshop/>
- **From a copied repository:** open `Course-Authoring-Studio.html` in a modern browser.
- **Trainer feedback:** [Give Course Workshop feedback](https://mick353.github.io/Work/trainer-feedback/) — also linked inside the Course Workshop sidebar. Responses are recorded in a separate owner-managed Cloudflare service; the browser does not transfer the current draft or its course content. The [owner review dashboard](https://mick353.github.io/Work/trainer-feedback/review.html) requires a privately held review key documented in the [trainer feedback operations runbook](TRAINER-FEEDBACK-OPERATIONS.md). Confirm workplace approval before colleagues submit information to the external service.

The online and offline editions use the same authoring application. No account or application server is required for authoring. Drafts autosave to a Workshop-specific IndexedDB store in that browser, subject to the device’s available space and browser quota, and are not uploaded by the application. Smaller drafts are also mirrored to the current Workshop v2 `localStorage` key as a fallback. Use **Save/share draft** to move work to another computer or retain a deliberate checkpoint. The downloaded filename records the course id, content version, draft revision and local save date/time so multiple checkpoints remain distinguishable.

Course Workshop and the learner player share the DEWR-aligned colour and Aptos typography system described in [DEWR-VISUAL-THEME.md](DEWR-VISUAL-THEME.md). Aptos is used when it is installed on the device; Segoe UI and Arial remain offline-safe fallbacks. The visual treatment does not change draft content, release gates or exported-course behaviour.

The online Workshop is public, but it contains no draft or course content from its users. A course becomes public only when its approved output is deliberately added to a public repository or public host.

## Help inside Workshop

Select **Help & guidance** in the draft header (**Help** on a smaller screen). The panel starts with the screen you are using. Expand **Show me an example** for a completed field, or search across all screens and topics. Try *slides*, *checkpoint* or *export*. Close the panel or press Escape to return to your work. The guide is built in and works offline.

- **New to Workshop?** Choose **Explore a worked mini-course** on the first screen. *Hand over an unfinished request* follows one fictional workplace decision from the initial idea to the lesson, questions, practice and review.
- **Try it safely.** **Preview mini-course** starts a separate learner test. **Download example draft** saves a new editable JSON with no approvals. Neither replaces your open work. Save your own draft before using **Load draft** to edit the example. Adapt the course identity, content and sources before real review.
- **Stuck?** Open **Why can’t I export?** to see what this draft needs. It links to the first blockers, course status and release checklist. **Review & export** lists the full set. Warnings do not lock an export.
- **Choosing a tool?** Open [Course tools](#course-tools) in the header or follow a shortcut from Help. Each tool explains what it does. Select **Show an example** for a practical use.

## Pick up where you left off

- **Resume editing** on the first screen returns to the last recorded field for this draft in this browser when it is still available. **Next** takes you to a missing requirement, starting with setup, or to review when the checks are clear.
- **Undo** and **Redo** cover up to 25 content edits in the open session. Changing drafts or reloading starts a new history. Undo does not restore release approval. Save a named checkpoint before large changes.
- In **Teach**, use the preview beside a completed lesson part, knowledge check, scenario or assignment. **Back to editing** returns to the same place. Use the full preview to test the whole course, including navigation and Results.
- Under **Media & source deck → Browse and assign slides**, search titles, numbers or extracted text. Find slides without citations or filter by assigned section. Select individual slides or all matches, then choose the destination. Assignment groups slides; it does not create or remove citations. Use the picker in the lesson or guide to cite them.

## Course tools

Select **Course tools** in the header. These tools are optional. Opening the directory does not change your draft. Search by task (try “backup”, “Excel” or “phone”) or browse the groups below. **All tools** returns to the list with your search intact. **Close** returns to the editor.

**Which review?** Choose **Teaching checks** for suggestions, **Reviewer feedback** to ask a colleague for comments, or **Review & export** in the main editor to check release requirements and download the learner course.

### Manage my courses

- **My courses** lists saved drafts in this browser. Wait for the saved message before closing the tab. Give a checkpoint a name before a major edit or deck replacement. Up to five automatic copies capture earlier edits and structural changes per draft. Restoring creates a separate draft with a different course identity and no current approvals. To resume the same course use **Open**, not Restore. A downloaded JSON travels with the current draft, not your library or checkpoints.

Set a course reminder in **My courses** and optional source dates in **Course setup**. Reminders are local, not sent by email; an overdue source is advisory. Changing its URL, publisher or title clears the check date.

### Build my course

- **Start from a plan** creates editable headings for short awareness, standard training, practical skills, policy and procedure, or advanced development. Only short awareness changes the minimums: 60 body words, 25 worked-answer words and one or two applied decisions per section. Four knowledge questions and the usual source, reinforcement and approval requirements still apply. Choose this only for a narrow outcome.
- **Course outline** gives a quick overview of the sections, outcomes and outstanding checks. Move sections, inspect the proposed order and apply it once. Check any section numbers written into your text.
- **Reuse content** draws from any saved course, checkpoint or draft JSON. Choose a section or a single question for the current bank. New identities keep assessments separate. Section transfers include supporting material and embedded pages, not course-wide activities. Recheck slide numbers, written references and source rights. **Teach → Organise this section** moves or duplicates a section within the current course. Duplicating within a course keeps references to the same slides. Lesson parts and primary questions also have move and duplicate controls.

### Edit in bulk

- **Find and replace** previews matching text. Select only the fields to change. Matching ignores case and includes parts of words. An empty replacement deletes the match. Check meaning and correct answers afterwards. The tool skips source records, slides, links, identifiers and some very large fields.
- [**Spreadsheet import**](#spreadsheet-import) adds a batch of questions, terms or review cards. For one or two items, you can type directly in **Teach** or **Reinforce** instead.

#### Spreadsheet import

1. In **Course tools → Spreadsheet import**, choose one type of content and the section it belongs to. **Show a completed example** shows what to put in each column without adding anything to your draft.
2. Choose **Copy headings**. In a blank Excel sheet, paste into **A1**. Leave row 1 as it is and start your own items in row 2, one per row. Alternatively, open the **CSV template**.
3. Copy the whole rectangle, including the headings and any empty cells in the last column. Paste into **Paste spreadsheet rows**. Use up to 200 items per batch. To open a file instead, save it as UTF-8 CSV or TSV (up to 500 KB). Workshop does not open an Excel workbook directly.
4. Check the section, the rows and how many empty spaces will be filled. If any row has an error, none are imported. Correct the indicated rows and paste again. Choose **Import checked rows** to open the first imported item in the editor.

| What to add | How to fill a row | Where to check it |
| --- | --- | --- |
| Knowledge questions | Give four choices. If B is correct, put **B** in **Correct**, explain why in **Rationale**, leave **Feedback B** empty and explain why A, C and D are wrong. | Teach → Knowledge questions |
| Glossary terms | Enter the term, a plain definition and its origin, such as the name of a procedure. | Reinforce → Glossary |
| Review cards | Enter the prompt on the front and the answer on the back. Use **definition** for meaning, **application** for using an idea or **discrimination** for telling two ideas apart. | Reinforce → Review cards |

Workshop fills unused spaces first and keeps partly written items. **Undo** reverses the batch in one step but does not restore release confirmations. In **Reinforce**, you can add cards or remove extras while keeping one of each kind.

### Check my course

- **Teaching checks** highlights repeated prompts, gaps in shared terminology and source check dates. Follow the links to check the section outcome, question or source in the editor. These suggestions do not determine correctness.
- **Compare versions** displays differences between a saved or uploaded course and the current draft. Open **Change summary** to download a short list of section moves, additions, removals and edits. The detailed list compares positions, so moving a section can show many changes. Nothing is merged.
- **Device preview** shows the real learner player at common widths with text enlargement. If the full preview is blocked, **Go to first issue** opens the field to fix. Use a real device and assistive technology for final testing.

### Work with others

- **Reviewer feedback** creates a worksheet with worked answers for reviewers. See [Review and handover](#review-and-handover) for which files to send and keep.
- **Run a group session** lets you step through the scenarios with a group and reveal reasoning. The printable trainer guide and reviewer worksheet contain answers. Keep them separate from learner files.

Optional [decision simulations](BRANCHING-DECISION-PRACTICE.md) live in **Teach**, below the scored scenarios. Leave this closed if the section does not need one. Learners can save a highlight, notes and bookmarks in the lesson, use optional confidence ratings and try focused practice in Results. Their portfolio can include a workplace plan and selected written work. It is not a certificate or a substitute for a progress backup.

## Review and handover

1. **Keep the version being reviewed.** In **Course tools → Reviewer feedback**, choose **Save review checkpoint**. Find the copy under **My courses → Version history** as “Before reviewer feedback”. Use **Save/share draft** to keep an editable copy outside the browser.
2. **Send the worksheet.** Choose **Course tools → Reviewer feedback → Download review worksheet**. Send the HTML to the reviewer, not learners. Ask them to enter comments, choose **Download comments** and return the JSON file.
3. **Save the discussion before editing.** In **Reviewer feedback**, use **Read returned comments** with the reviewed course open, then **Save to review list**. This creates a separate review checkpoint in this browser. Enter responses, tick **Resolved** where appropriate and choose **Save responses**.
4. **Hand over the work.** Send the [editable draft](#editable-draft-json) and use **Download review notes** to send a separate text record of comments, responses and open items. Keep the original comments JSON. The text record is for reading, not importing. Deleting the review checkpoint removes its discussion from the browser.

**If the course has changed:** Workshop accepts returned comments only against matching course content. Use **Compare versions** to check differences against the reviewed checkpoint. **Other revision** marks an existing discussion that no longer matches the open content. If the changes need review, send a fresh worksheet. The worksheet does not cover every optional resource. Test the learner preview separately. Comments do not verify identity or grant release approval.

## Trainer workflow

The seven screens match the Workshop navigation. Work in any order and return to a screen as needed.

1. **How it works** — open a draft, start blank, use a guided plan or clone an editable copy. Expand the five planning questions if you need help defining the task.
2. **Course setup** — choose a stable identity, owner and version. Register the sources you will teach from. Keep the status as Draft while writing.
3. **Teach** — build a course section with sourced lesson parts, questions, scenarios and a worked assignment.
4. **Reinforce** — add an independent diagnostic, three kinds of review card, a glossary term and a practice contrast for each section.
5. **Apply & reference** — optionally add worked cases, toolkit, capstone, field guide, source differences or exemplars.
6. **Media & source deck** — optionally import a PDF or slide images, assign slides and add section visuals. Give images text alternatives. Return to Teach to cite relevant slides.
7. **Review & export** — fix blockers, test the learner experience and arrange human review. Record genuine approval, set status to Available and complete the release record before exporting a learner course.

**Trying a section early?** In a multi-section draft, complete Course setup, Teach and Reinforce for one section, return to that section in Teach and select **Try this section**. This test leaves out the other sections and course-wide activities. For a full check use **Preview course** in Review & export. It resumes the test within this Workshop session; **Start a fresh test** starts at zero. Neither changes learner progress or publishes anything.

Status alone does not release a course. Final outputs unlock only when the course has no blocking content errors, the complete release checklist is recorded and status is **Available**. Preview and editable draft remain separate from release.

Warnings are advisory quality suggestions, not release gates. They remain visible in Review and in the exported validation report, but they do not disable Preview or final outputs. If a reviewer deliberately leaves a warning in place, the optional **Advisory warnings reviewed** checkbox records that decision; it is never a substitute for fixing a genuine error.

New courses begin with the content-review and source-checked dates blank. Enter those dates only after the corresponding review has actually occurred. A missing content-review date is not a drafting blocker; it becomes a release blocker only when status is set to **Available**. The Review page groups issues by authoring step, opens the first relevant group in a working draft and links issues to the relevant step or field. An untouched course is labelled **Not started** rather than presented as a failed course. Every deliberate step change starts at and focuses the new heading; on initial load, the first keyboard stop is the **Skip to course editor** link.

**Start blank course** and the sidebar **New course** control reset the current browser draft. **Load draft** and **Clone as new course** can also replace what is currently open. Whenever the current draft contains course work, the Workshop warns before any of those replacement actions and recommends downloading it first; cancelling preserves the current draft unchanged. An untouched starter can start blank, load or clone without an unnecessary warning.

**If a second tab saves first**, the older tab pauses autosave. Select **Download this copy** to keep its edits, then **Reload latest** to open the saved version. Compare the copies before continuing; edits are not automatically merged. A draft with duplicate section identifiers or unreadable structure is refused before it replaces the open course. Keep the original and work from the last good copy.

When a valid authored draft is recovered from browser storage after a reload, the Workshop identifies the recovered course and confirms that autosave is active. If a browser-saved draft cannot be opened, autosave pauses and leaves the unreadable copy untouched. The trainer must then load a downloaded draft or explicitly confirm that a new blank/template course may replace the saved copy. The Workshop never silently converts that failure into a new saved starter.

An existing browser may still contain a draft saved by an earlier Workshop build. When migrating a version 1 draft, the Workshop preserves its course content but clears the old review date, source-checked dates, release declarations and **Available** status because the earlier format could not prove who confirmed them or when. The Workshop explains the migration and saves the upgraded draft under the current key. A raw released package loaded for editing is handled the same way: it becomes a fresh Draft that requires fresh review.

**Confirmations apply to one version.** Editing content, course details, media or release details clears the confirmations. The last set of decisions is retained for reference. An older version 2 file with no matching review fingerprint also needs fresh confirmation; the course remains editable. Reopening an unchanged reviewed file from the current Workshop preserves its checks. The fingerprint detects changes; it does not authenticate the reviewer.

Each editing and review screen contains a concise **How this step connects** explanation and a compact **Live learner reference**. Course setup reports where every source is currently used; source-rich courses begin with compact expandable source summaries so the register remains scannable. Teach reports the diagnostic, cards, glossary, contrast, cases and media connected to the active course section; Apply and reference explains the learner destination or section/source relationship for every optional content type; Media shows the complete register → import → review → cite sequence. The reference updates from the current draft and leads to the full learner preview when structural checks pass. These are guidance and live summaries, not extra course fields.

The persistent draft header updates as the trainer works. A blank course shows **Duration pending** rather than presenting a false estimate; the derived minute estimate appears after lesson explanation content exists. On tablet and phone widths, one step selector replaces the desktop step rail so navigation does not require horizontal scrolling.

## Current authoring scope

The complete editable profile includes:

- course identity, ownership, semantic version and source register;
- ordered course sections with outcomes, core ideas and sourced lesson parts;
- four-option questions with keyed answers, rationales and feedback for every distractor;
- applied decision scenarios;
- section assignments with worked answers and review criteria;
- a separate diagnostic pool;
- definition, application and discrimination review cards;
- glossary terms and observable practice contrasts;
- worked cases, including course-section-linked decisions, tempting alternatives, artefacts and teaching insights;
- toolkit templates with reusable prompts and worked examples;
- capstone briefs, production steps, completion checks and a rubric;
- field-guide entries with precise source and slide references;
- explicit source differences where the course deliberately explains or applies a source differently;
- complete worked documents and exemplars, including metadata, paragraphs, tables, artefact blocks and coaching notes;
- a complete source deck imported from PDF or ordered PNG/JPEG/WebP images;
- one optional PNG/JPEG/WebP visual per course section, with required alternative text and optional caption/source;
- asset-capable local autosave, draft backup/restore, live checks and the shared learner preview.

Except for short awareness, the Workshop uses this baseline for new courses: at least 120 body words and a 50-word worked answer per course section, alongside at least four knowledge questions, two applied scenarios, a diagnostic, the three review-card kinds, a glossary entry and a practice contrast. These are stub checks, not a claim that word count proves quality. A reviewed course can set a more demanding, course-specific profile where that is genuinely justified.

Direct PowerPoint parsing is deliberately not built into the browser. Save the deck as PDF, or export its slides as PNG/JPEG/WebP, before import. SVG upload is excluded because the exported package treats media as inert images and does not accept script-capable image content.

## Starting from an existing course

The Workshop carries editable templates for every maintained course in the published catalogue. **Clone as new course** makes a deep local copy and preserves its lessons, assessments, advanced learning content and embedded source deck. It then:

- gives the copy a new course id and an “Adapted” title;
- resets its version to `0.1.0` and status to **Draft**;
- clears the course review date, every source checked date and every release declaration;
- leaves the published source course unchanged.

The suggested id includes a short unique suffix. Keep it or set a permanent id before first release. Review inherited content, including **Additional quiz questions**, lesson lists and tables. Under **Media & source deck** keep a template diagram, use the neutral diagram, hide the illustration or supply an image with alternative text. Check the source description and context for the new audience. Make a fresh release decision. A clone is never an in-place update to an existing released course.

## Source attribution and deck links

The **Sources for this lesson part** checkbox is meaningful even without a deck: it displays a source attribution chip under the lesson part. The adjacent fields make that attribution precise:

- **Page, section or locator** records human-readable detail such as `page 7`, `section 3.2` or `slides 12–14`.
- **Imported slides** are chosen from the deck picker and link that attribution to the real slide records in the course. In the learner player, the source chip becomes a button that opens the cited slide.

Field-guide entries use the same source-reference model. Once a source deck is imported, trainers choose its actual slide titles from a picker; the Workshop stores the selected slide numbers and shows a small preview, rather than asking people to type and guess them. Non-deck locators, such as a section of an external template, remain clearly labelled as such. Source ids are renamed consistently across lessons, field-guide entries and course-owned media.

The URL is a learner destination, not merely a citation locator. Open it while signed out and confirm that the actual guide, standard, full text or substantive explanation is on that page. PubMed and other database records, search results, generic home pages, abstract-only pages, blog-only commentary and sign-in-gated courses are not suitable learner links. Where the underlying evidence is a restricted or highly technical paper, keep its formal citation in the source note and link learners to a credible open synthesis or practical guide that teaches the same supported claim. Prefer a governing authority or canonical guide over a personal blog when one exists.

**Replacing a deck?** Note the citations listed before removal. A new slide with the same number does not replace a citation automatically. Check each affected lesson, field-guide entry and source difference. Select the correct replacement and confirm the revised link, or remove the slide link if the citation no longer needs one. Check written page numbers too. Non-consecutive slides are shown separately (for example, 1, 3).

## Media handling

Imported media is resized to a maximum 1,600-pixel edge and embedded as validated image data inside the draft/package. This keeps tablet authoring, standalone learner HTML and repository transfer self-contained. Limits are 50 MB per selected source file, 150 PDF pages and 80 MB of embedded package data.

PDF import renders each page, extracts searchable text where available, and creates editable slide title, course-section, text and alternative-text fields. Image import uses natural filename order. The Workshop recalculates each course section's slide range whenever slides are added, removed or reassigned.

Large decks are retained in full but their editors are displayed in batches of 20. This prevents a 98- or 150-slide source deck from rendering every editor at once. Template cloning displays progress, and asset-rich autosave is deferred briefly so it does not compete with the immediate interaction.

## Outputs and what happens next

### Editable draft JSON

The only re-editable Workshop source. It includes all course content, the current release checklist, imported slide images, section visuals, image descriptions and source links. The Workshop shows its approximate backup size before download. It remains available even when incomplete and is not a learner course or repository package.

The receiving trainer chooses **Load draft**. Their browser autosaves a separate copy. Agree who will edit next: changes do not sync or merge. Draft v2 records the draft ID, revision, creation and export times, and clone or import origin to help distinguish copies. It does not transfer the browser’s checkpoints or [review discussion](#review-and-handover).

For a PDF source deck, the JSON retains the Workshop's rendered slide images and extracted searchable text, not the original PDF file. Registered source records retain citation details and relationships; they do not contain copies of other source documents. Because the embedded media travels with the JSON, handle the draft according to the sensitivity of the course material.

### Standalone learner HTML

One self-contained, offline course. It uses the same shared player as Product Practice but has no authoring controls, catalogue, switcher or other course content. It can be emailed, copied to a shared drive or opened from a USB device. No repository action is required.

### Hosted-course ZIP

Contains only:

```text
<course-id>-hosted-course/
  index.html
  course-package.json
  README.md
  release-record.json
```

This is useful for a non-repository host. When this repository is the host, use the **repository package** and `course:host`; that preserves inspection and overwrite controls.

### Repository package ZIP

The controlled release package for adding the course to the combined catalogue, giving it an individual site address, or both:

```text
<course-id>-course-package/
  README.md
  course-package.json
  release-record.json
  validation-report.json
  CATALOGUE-ENTRY.txt
  hosted/
    index.html
  src/courses/<course-id>/
    course-package.json
    index.ts
    releases/<course-version>.json
  public/courses/<course-id>/
    README.md
```

Workshop-imported media is embedded in `course-package.json` and the generated learner page. The public asset folder is reserved for a future controlled external-asset route; it is not required for Workshop images or slides.

The ZIP never installs, commits or publishes itself.

## Releasing from a copied repository

Install Node.js once, open a terminal in the repository and run `npm install`. Inspect every package before choosing a route:

```bash
npm run course:inspect -- path/to/<course-id>-course-package.zip
```

Then choose one or both:

```bash
# Add it to the combined Product Practice course catalogue
npm run course:install -- path/to/<course-id>-course-package.zip

# Give it its own /training/<course-id>/ page without adding it to the catalogue
npm run course:host -- path/to/<course-id>-course-package.zip
```

`course:install` creates `src/courses/<course-id>/`, creates the matching course-owned public asset folder and adds one import/entry to `src/package-catalog.ts`.

`course:host` creates `public/training/<course-id>/index.html` and its release record. The normal build copies it to `docs/training/<course-id>/`, so after publication its GitHub Pages address is:

```text
https://mick353.github.io/Work/training/<course-id>/
```

Both commands reject unsafe ZIP paths, identity mismatches, structural or authoring errors, incomplete release records and existing target folders. They recalculate the local checks instead of trusting the exported report. They do not run Git and never overwrite an existing released course.

After either route:

```bash
npm run verify
git status --short
git diff
```

A release custodian reviews the course and exact diff, commits the intended files and pushes deliberately. If the repository has no remote or is kept offline, the combined and individual HTML outputs still work locally; online publication simply does not occur.

## Validation and authority boundary

The automated profile checks package structure, source and slide links, asset type/safety/alternative text, lesson depth, assessment counts, distractor feedback, worked-answer depth, diagnostics, review-card kinds, glossary coverage, contrasts and the completeness of any case, toolkit, capstone, field-guide, divergence or exemplar added. Warnings identify omitted optional elements and detectable item risks.

Those checks do not establish factual correctness or teaching effectiveness. The release record captures declarations made by named reviewers and approvers; it is not independent review evidence. It records their roles, approval scope, reference and date, and its SHA-256 digest binds those declarations to the exact canonical `course-package.json`. The repository inspector recalculates that digest and refuses a detached or altered record. The custodian still reviews the installed Git diff because content binding does not establish that the underlying human review was competent or authorised.

Source links are trainer-authored package data. The package boundary accepts only credential-free HTTPS links; file, data, JavaScript and credential-bearing addresses are rejected. Embedded PNG/JPEG/WebP data must also carry matching binary signatures. A release custodian must still confirm that an allowed address is the correct, authorised source.

## Build and verification

```bash
npm run build:authoring   # writes the offline and docs/course-workshop copies
npm run verify:authoring  # typecheck, build and browser/output checks
npm run qa:advanced       # local course library, handover, simulations and learner tools
npm run qa:release        # inspection, install, host, tamper and nested-cache checks
npm run verify            # the full learner, export, Workshop and release suite
```

The normal `npm run build` builds the learner site first and then writes the offline and hosted versions of the Workshop to `Course-Authoring-Studio.html` and `docs/course-workshop/index.html`. The hosted version also links its app manifest and icons. `docs/` is generated; do not edit its copies by hand.

## Remaining product work

The implemented controls and external evidence still required are maintained in [ROADMAP.md](ROADMAP.md). Before relying on a new course, have a second trainer open its draft, check its cited pages and complete the exported course on a fresh device. Retain the actual review and approval evidence separately.

Arbitrary multi-course bundle composition is deliberately parked. One course per export remains the default delivery shape; the maintained combined catalogue remains a developer/release-custodian surface.
