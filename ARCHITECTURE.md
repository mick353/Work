# Architecture

How this repository fits together, for someone arriving with only the code.

The short version: it is a React app with no application backend, accounts or telemetry, which renders one **training package** at a time out of a registry. The standalone learner and authoring files work entirely locally; the published PWA naturally fetches its static HTML and assets from its host. The build can preserve the combined catalogue or replace it at bundle time with one isolated course, and each mode emits a standalone HTML file and a web/PWA folder.

---

## 1. The one idea that explains the layout

**A course is data. The player is code. They meet at exactly one interface.**

`src/package-model.ts` defines the versioned, course-neutral contract:

- `PackageManifest` — schema version, course version, stable id and provenance. It also carries title, subtitle, publisher, source artefact, `sourceAuthor` (optional — whoever wrote that artefact), review date, status, summary and curriculum arc.
- `CourseQualityProfile` — versioned, course-owned regression floors for depth, assessment, worked reasoning, assignments and cases.
- `PackageContent` — everything a course owns: modules, sources, questions in four separate pools, flashcards, glossary, case studies, contrasts, divergences, toolkit templates, capstone steps and briefs, field guide, an optional worked-example document, slides.

Each `src/courses/<course-id>/index.ts` assembles one complete `TrainingPackage` and default-exports it. `src/package-catalog.ts` is the combined registry. `src/packages.ts` validates that catalogue at startup and exposes `trainingPackages`. Adding a course means adding one self-contained course folder and one catalogue import; it does not mean touching a view.

**Nothing in `views-*` imports a course file.** Everything goes through `src/content.ts`, which resolves the active package once at module load and re-exports its content under stable names. This indirection is the whole reason the claim "adding a package is a data operation" is true; before it existed, every view named its content directly and the claim was false.

```
courses/<id>/index.ts ──▶ package-catalog.ts ──▶ packages.ts
                                                   │
                                                   ▼
                                              content.ts ──▶ every view
                                                   │
                                                   └── active package id from localStorage

single export: build.mjs replaces package-catalog.ts with [selected course]
```

The package shape contains data only. Curated course sources are TypeScript; Course Workshop emits the same shape as JSON and passes it through `package-validation.ts` before export.

### Why switching packages does a full page reload

`content.ts` resolves at module load, not in a React context. That is deliberate. Storage keys are namespaced per package, so switching has to re-read all of them; a reload is the honest way to do that. Given the reload, a context would add a hook call to every view to solve a problem the reload already solves.

The practical consequence for anyone editing: **the active package is fixed for the lifetime of the page.** Do not write code that expects it to change under you.

---

## 2. Storage

Learner state is `localStorage`. Course Workshop uses a separate local IndexedDB store for asset-capable authoring drafts. Neither application has an application server, account, sync or telemetry. This describes data movement, not data sensitivity: learner answers, authoring text and downloaded JSON can still contain personal, sensitive or internal material.

Two tiers, and the split matters:

| Scope | Key shape | Examples |
|---|---|---|
| **Per package** | `product-practice-v2:<packageId>:<key>` | progress, flashcard schedule, capstone drafts, journal, study days, question history |
| **Shared across courses** | `product-practice-v2:<key>` | theme, reading preferences (`reading-style`), shuffle salt, sidebar group state, active package id |

Shared settings belong to the site in this browser profile, not to a signed-in account. Switching courses keeps the reading preferences and the seed used to order answers.

`storageKey()` in `lib.ts` applies the namespace. `readStored` / `writeStored` guard against quota errors and private-mode failures rather than throwing. Data written before namespacing existed migrates on first load rather than presenting as a reset.

Each package namespace also records the course content version. If learning data exists against a different or previously unrecorded version, a native modal asks the learner to keep it or start that package fresh. The fresh route clears only `product-practice-v2:<packageId>:` keys and then records the current version; shared settings and other packages remain untouched.

**Backups** are JSON, named `pp-<packageId>-<YYYY-MM-DD>-<HHMM>[-before-reset].json` in local time. Restore rejects a malformed file rather than clearing progress — there is a QA check for that specific failure.

---

## 3. Combined and individual builds

With no selector, `scripts/build.mjs` emits the published combined catalogue:

| | `Product-Management-Learning-System.html` | `docs/` |
|---|---|---|
| Slides | All 98 inlined as base64 data URIs | Separate `.webp` files, lazy-loaded |
| Service worker | **No** | Yes, network-first |
| Web manifest, icons | No | Yes |
| Runs from | `file://`, USB, email attachment | GitHub Pages |

The PWA pieces are kept out of the standalone file because a service worker registration that can never succeed on `file://` would only log errors. The slides are inlined there for the opposite reason: a single file that loses its images the first time someone emails it on is not a single file.

With `--course <course-id>`, an esbuild catalogue plugin imports only that course and emits:

- `exports/<course-id>/<course-id>.html`
- `exports/<course-id>/site/`
- `exports/<course-id>/releases/<version>/` with exact copies and a SHA-256 release manifest

This is compile-time isolation, not a runtime filter: the other course's content is absent from the JavaScript bundle, and its asset folder is not copied. The single-course UI omits the switcher and package-position count; a `#library` route returns to the course overview. `scripts/qa-exports.mjs` verifies these properties for every course folder.

Both asset behaviours are asserted in QA, because getting them backwards is invisible until someone is on mobile data or receives an emailed file.

The service worker's cache name is stamped with a hash of the built HTML (`__BUILD_VERSION__`), so each release invalidates the last. Its document cache is route-specific: the learner home, Course Workshop and any `training/<course-id>/` page retain separate responses. A nested navigation must never replace the cached root `index.html`.

**`docs/` is generated. Never edit it by hand.** GitHub Pages is configured to serve `/docs` on `main`, which is why the build lands there.

### Course Workshop build

The trainer-only guide lives in `authoring/Help.tsx`. It uses `help-content.ts` for screen guidance and shares the tool IDs, names and examples in `course-tools.ts` with `ToolDirectory.tsx`. Direct shortcuts use those IDs rather than display positions. Help reads the editor’s existing issue list, status and missing release requirements. No independent release rules, help service or trainer analytics are needed. The fictional example in `worked-example.ts` uses the Short awareness plan, a fresh draft identity, blank checks and the same player and JSON export as trainer work. It is not a catalogue entry or an approved course.

`scripts/build-authoring.mjs` creates `Course-Authoring-Studio.html` as a separate standalone browser application and writes its hosted counterpart with app icons and manifest links to `docs/course-workshop/index.html`. During the build it bundles the existing player against a JSON package supplied at runtime, embeds that inert player template, embeds the PDF.js worker, and serialises every maintained catalogue course as an editable template. Curated slide files are converted to embedded course assets in that template so a clone never depends on repository-relative media. **Export training HTML** inserts one validated package into the player template in the browser.

Because every template is embedded, the build enforces a 12 MB self-contained Workshop budget. Exceeding it is a release-blocking architecture decision, not a number to raise automatically.

This is reuse of the real player, not a second learner implementation. Generated courses inherit the same storage namespacing, navigation, mastery behaviour and single-course UI. Course Workshop draft state uses a separate IndexedDB database because embedded decks exceed practical `localStorage` limits; smaller drafts are mirrored to the current v2 Workshop key. Version-1 browser/file drafts are migrated with inherited review/release evidence cleared. The published copy contains no user drafts and does not upload course content.

The editor checks structure and unique keys before replacing an open draft. A browser save compares its last known revision and writes a new token within one IndexedDB transaction. A stale tab pauses instead of overwriting a newer save. A v2 draft can bind release declarations to the canonical package and checklist with a SHA-256 fingerprint. An absent or mismatched fingerprint retires current confirmations without deleting the course. This is change detection, not digital signing.

The same store keeps the current recovery key, a local catalogue, each draft by lineage id and checkpoint records. The revision comparison, catalogue update and draft writes share one transaction. Five automatic points roll over per draft; manually named checkpoints remain until removed or browser data is lost. These are not off-device backups. Read-only worksheets return a separate file tied to the canonical course digest. A saved review adds an immutable draft checkpoint plus a catalogue entry with the digest, per-section comments and local responses. Saving responses checks the prior review and current draft revision together. Review notes are not part of checkpoint JSON, portable drafts or published courses. No accounts, automated approval, remote storage or draft merging are involved.

`authoring/editing.ts` holds a bounded in-memory undo/redo history and a separate browser bookmark by draft identity. Loading another copy resets history. Undo and redo retire approvals. The outline, checked CSV or TSV rows, selected prose replacements and slide assignment each apply as one edit. `authoring/spreadsheet.ts` validates the entire batch against the draft and prepares a copy for preview. Only confirmation applies the copy and opens the first imported field. Lesson and activity previews use the embedded player in a dialog with an isolated preview key.

The package-scoped journal stores notes, bookmarks, highlights, the current reading position and workplace plan. Positions require a matching version, section and lesson heading. Lesson reading preferences use a global browser key separate from the package record and are not part of progress backups. The course map and paged diagnostic share the existing mastery and score logic. The local revision pack uses only questions missed at least once, with notes off by default. A calendar download creates a single event and requests a reminder without exporting learner details. New backups identify their course and include the journal and per-question history. Confidence is optional. Targeted rehearsal, simulations and portfolio output are independent of assessed mastery.

Workshop previews use a separate test storage prefix. Section previews include the selected section, its supporting exercises and referenced material, not unrelated unfinished sections or course-wide activities. Released courses continue to use their existing package progress keys.

Trainer media is course data, not an executable upload. The package contract admits PNG/JPEG/WebP data URLs with a bounded total size, required alternative text and optional source ownership. PDF import renders pages into those inert image assets and extracts searchable text; SVG and arbitrary file types are rejected. `Module.visualAssetId`, `Slide.assetId` and source references connect the data to the existing section, deck and citation views. Imported JSON is checked both for the declared data-URL prefix and matching PNG/JPEG/WebP binary signature. Source links are restricted to credential-free HTTPS.

The repository ZIP is an output boundary, not a repository mutation. It carries canonical package data, the target course folder, an isolated hosted page, encoded-check results and the declared human release record. That record identifies reviewer/approver roles and scope and carries the SHA-256 digest of the exact canonical JSON; a matching versioned copy travels in the course folder. `scripts/install-course-package.mjs` independently recomputes the digest and checks, then supports two explicit mutations: `--install` adds the course folder/assets plus one catalogue entry; `--host` adds only `public/training/<course-id>/`. Both refuse overwrites and never commit or push. The custodian's review of the underlying authority and resulting Git diff remains load-bearing.

---

## 4. Where the learning design lives

| Concern | File | Note |
|---|---|---|
| Seeded option shuffling | `lib.ts` | Mulberry32 seeded from question id + per-install salt. Stable for a given question and browser seed. |
| Spaced repetition | `lib.ts` | SM-2. Ease, interval, lapses, due date. |
| Error-driven recall | `recall.ts` | A wrong answer brings forward cards covering it. Moves the **due date only** — never ease or lapse count, because rating a card the learner has not seen would corrupt it. |
| Mastery rules | `state.ts` | ≥75% on the knowledge check + every scored scenario correct. The reading/reflection tick is a separate learner study record. |
| Question pools | `content.ts` | `quizPoolFor()` merges a section's own items with package supplements. Mixed practice reuses section questions, scenarios and supplements. Diagnostic items are authored separately. |
| Reading time | derived | Word count plus an allowance per question. Never typed by hand. |

**Question selection is dynamic.** A quiz draws up to five questions from its section pool. Mixed practice draws up to ten across sections. The diagnostic selects one per section. Items can repeat, particularly in small pools. Flashcards use a review schedule.

---

## 5. Traps

Behaviours that produce no error and no visible symptom until someone reports one. Check each before shipping a change in its area.

**`grid-template-columns: 1fr` means `minmax(auto, 1fr)`, and `auto` will not shrink below its content.** Any track that might hold a `<pre>`, a table or a long token needs `minmax(0, 1fr)`.

**`--stage-N` and `--accent-N` are not interchangeable.** `--stage-N` is a bright fill colour. `--accent-N` aliases `--stage-N-ink`, a darker variant, used for **text**. Brightening the fill without preserving the split fails contrast across every section at once.

**Colour and background travel together.** A rule that restyles a background without setting `color` leaves whatever the previous rule set. Because section hue is bound per section via `[data-stage]`, the result can be legible on one section and invisible on another, so contrast is checked on every section page in both themes rather than on a sample.

**Keep section IDs stable.** Questions, cards, cases and media reference them within a course. Some broken references are rejected; a valid but incorrect ID can still put content in the wrong place. Curated illustrations use `<packageId>:<moduleId>` to keep courses separate.

**Optional manifest and content fields need handling at every render site.** `sourceAuthor`, `exemplars` and `slides` are each absent from one package. A missing optional field must produce no output rather than a label with nothing after it.

**`sourceAuthor` names whoever wrote the source artefact, and nothing else.** The sections, questions, cards, cases and capstone are separate work. A single `author` field, or a byline under the title, attributes all of it to the source author. There is deliberately no field naming the package author: the separation is carried by the wording "built from".

**The package author is unnamed by design.** A check reads the built artefact and fails if a personal name appears as a package credit.

**`opacity` composites an element *and* its background toward the page.** A disabled button at `opacity: 0.45` computed to 1.04:1 in dark mode. Use real colour tokens for disabled states.

**Never hardcode a course's name, section count, publisher or tagline in a view.** Nineteen views once carried the first package's name as literal text, so switching packages changed the sidebar and the content while the page still said the wrong title. Anything phrased as a fact about the course comes from the manifest.

---

## 6. Verification

`scripts/qa.mjs` runs the comprehensive suite against the real combined artefact in Chromium, writing the exact result to `qa-report.json`. `scripts/qa-exports.mjs` builds every course separately and checks content/asset isolation, single-course routes and chrome, browser/runtime errors, accessibility and capstone filenames/content. `scripts/qa-authoring.mjs` verifies Course Workshop, its release gate, safe ZIP layouts and generated learner course. `scripts/qa-help.mjs` tests offline guidance, focus, responsive layout, draft-specific blockers and the mini-course round trip. `scripts/qa-advanced.mjs` tests authoring tools and personalised learner practice. `scripts/qa-flow.mjs` covers editing, spreadsheet rejection, review checkpoints, preview focus, mobile study and file privacy. `scripts/qa-release.mjs` exercises package inspection, catalogue installation, individual hosting, overwrite/tamper refusal and route-specific offline document caching. Playwright and its browser resolve from `node_modules`, so there are no absolute paths.

Coverage includes question-bank integrity and item-writing statistics, explicit versioned depth profiles for every maintained course, scoring arithmetic, mastery gating, backup and curriculum-version choices, package switching *through the button*, contrast across all section-page/theme combinations, axe-core rules tagged to WCAG 2.0/2.1 A/AA with serious and critical impacts, line measure and horizontal overflow at exercised widths, the project's 24 px target-size rule, keyboard and focus, reduced motion, and console hygiene. Some end-to-end journeys intentionally exercise one representative package and are named accordingly. The individual-export suite loops over every package but does not repeat the whole browser suite. This is regression evidence rather than complete course validation or accessibility certification.

Two rules govern additions to it:

1. **Test through the control the user touches.** Seeding `localStorage` and reloading proves the content layer resolved and nothing else. That is exactly how a broken package switch shipped.
2. **After writing a check, break the thing deliberately and confirm the check fails.** Three checks in this suite were once passing while measuring nothing.

Use `qa-report.json` as the result for a run. The suite's shuffled-question paths are deterministic; investigate missing or changed checks by name rather than maintaining a hard-coded expected total in documentation.

[AUTHORING.md](AUTHORING.md) is the procedure for adding or revising a course. [STANDARDS.md](STANDARDS.md) records the scope of shared, Workshop and course-specific thresholds.

---

## 7. Design decisions

Why the learning design is shaped the way it is. Read before changing any of it.

**A course is a package, not the whole product.** Each package carries a manifest and owns its own storage namespace — the shape SCORM and cmi5 both settled on. Flat top-level content arrays would give two courses one progress record, one review queue and one results page between them, so finishing one would read as partly finishing the other.

**Every optional section can be absent.** Closure Reports has no source deck; Product Management Fundamentals has no worked example document. Each optional section carries an empty state naming what is missing and confirming the rest still works, and navigation hides destinations a package does not fill. Code must not index `[0]` on a content array a smaller package leaves empty.

**Sampling follows the task.** A knowledge check tests one section, mixed practice asks learners to recognise which idea applies across sections, and the diagnostic covers the whole course. Resampling does not guarantee new items.

**Answer options are shuffled per learner, and should be comparable in length.** The permutation is seeded from the question id plus a per-install salt: stable for one person across reloads, different between people. Length matters as much as position — a key that is reliably the longest option makes "click the longest answer" a winning strategy regardless of shuffling. The suite fails the build if that strategy scores above 40%.

**Body copy is set to a measure, not to the container.** A `ch`-based measure applies to running text only — tables and artefacts deliberately break out, because a table is scanned rather than read. QA samples prose at the default reading settings. Learners can adjust text size, line length and spacing in Settings. See [the measurement rules](STANDARDS.md#5-layout-and-typography).

**Section length is computed, never typed.** `stageMinutes()` derives it from word count plus an allowance per question, so the figure moves when the content does. Hand-typed values drift from the content and cannot be trusted once a section is edited.

**Encounter comes before retrieval.** A fresh flashcard enters the learner's available pool only after its lesson has been marked read. An already scheduled card remains available. Merely opening the site records neither a study day nor course progress; study days are recorded by meaningful learning actions.

**Errors drive the review queue.** Getting a question wrong brings forward the eligible flashcards covering it, so the queue is shaped by what you missed rather than by a fixed order. It moves the due date only, never the card's ease or lapse count, because rating a card the learner has not seen would corrupt it with data from a different exercise.

**The completion record is deliberately not a certificate.** It is readable and printable, and states on its face that it is self-recorded in one browser, not issued or verified by anyone. A QA check fails the build if the wording drifts toward implying a credential.

**Assignments are checked against a model, not left blank.** Marking free text is impossible in an offline single file; revealing a worked answer *after* the learner commits their own, against explicit criteria they tick themselves, is not. The model stays disabled until something is written, because seeing a good answer first replaces the work with recognition.

**Motion preference is honoured in JavaScript, not just CSS.** The stylesheet neutralises transitions under `prefers-reduced-motion`, but a JavaScript `scrollIntoView({ behavior: "smooth" })` is not CSS and that rule never reaches it. The QA suite runs a reduced-motion browser context to prove it.

**The deck ships with the app, and the two builds carry it differently.** The standalone HTML inlines all 98 slides as data URIs, because a single file that loses its images the first time it is emailed on is not a single file. The GitHub Pages build leaves them as lazy-loaded files, so a phone downloads about 1 MB and fetches only the slides actually opened. Both are asserted by the QA suite, because getting it backwards is invisible until someone is on mobile data.
