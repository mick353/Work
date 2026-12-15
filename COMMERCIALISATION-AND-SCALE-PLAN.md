# Product Practice --- Commercialisation and Scale Plan

**Status:** Owner working strategy — not a customer offer, forecast or evidence of departmental endorsement\
**Version:** 1.0\
**Date:** 20 September 2026

## Executive decision

Product Practice should initially be commercialised as an
**organisational authoring licence + paid enablement pilot + optional
quality/release support**, not primarily as an online course, LMS, SaaS
platform or bespoke instructional-design consultancy.

The customer buys the capability for its trainers to convert existing
workplace knowledge---policies, procedures, standards, manuals,
presentations and subject-matter expertise---into structured interactive
training.

``` text
CURRENT TRAINER PILOT
→ prove independent trainer use
→ clean commercial demonstration
→ PAID ORGANISATIONAL PILOT
→ one real customer course
→ ANNUAL TEAM / ORGANISATION LICENCE
→ more trainers + courses
→ optional QA / enablement / support
→ larger enterprise / agency licences
→ commercial-producer / partner licences
```

The immediate commercial test is simple: **can an organisation outside
the original workplace use Product Practice to turn its own material
into a useful course with limited assistance, and will it pay to retain
that capability?**

## Operating boundary

This is a decision document for the product owner. It does not authorise
external sales, make an offer, set a public price list, or claim that a
department, employer or customer endorses Product Practice. The public
repository and Pages demonstrations remain evaluation surfaces governed
by the current [LICENSE](LICENSE) and [NOTICE](NOTICE.md).

Before any external commercial use, the owner must complete the
commercial clean-room gate in section 10. In particular, do not use DEWR
branding, internal/restricted source material, a departmental course or
an employer relationship as sales material unless the relevant owner has
given written authority.

## 1. What is being sold

The repository's core model is: **a course is data; the player is
code.** Course Workshop is the trainer-facing authoring application; the
exported learner course is separate from authoring. Current architecture
is local/offline-capable, requires no learner account or application
server for authoring, supports individual course export, keeps current
learner progress/drafts local unless deliberately transferred, and
preserves a controlled release role.

The current delivery shape is one course per export: a self-contained
learner HTML file, or a controlled hosted/repository package. There is
no central learner account, organisation-wide analytics service or LMS
integration in the current product.

Commercially, this is best framed as:

> **A governed workplace-knowledge-to-training production system.**

The existing courses are controlled demonstrations only; they are not
automatically reusable customer or commercial content. The scalable
assets are the Workshop, learner player, authoring/release method,
versioned course-package model and controlled release process.

The public demonstration is for evaluation only. Any pilot, authoring,
hosting, export, support or commercial-production use requires a
separate written agreement.

## 2. Customer problem

Organisations often already possess the knowledge they need to teach.
The unresolved problem is conversion:

``` text
POLICY / PROCEDURE / MANUAL / DECK / SME KNOWLEDGE
→ instructional structure
→ practice
→ assessment
→ feedback
→ workplace application
→ source traceability
→ review
→ DEPLOYABLE TRAINING
```

Product Practice should be positioned around this conversion job.

## 3. What not to do first

Do not lead with selling the existing courses. Do not rebuild Product
Practice as an LMS or SaaS product before paid demand proves that need.
Do not compete feature-for-feature with Articulate. Do not become a
bespoke development shop with a separate codebase for every customer. Do
not add AI merely because competitors advertise AI.

Every major addition should either remove a measured adoption blocker,
reduce support burden, or increase independent trainer success.

## 4. Primary business model: land and expand

### Free evaluation

Use a public demonstration, short demo video and example learner course
to create qualified pilot conversations. A public demonstration is for
viewing and evaluation only; any customer evaluation that involves their
own material or broader use must be separately controlled in writing.
The objective is not self-service consumer checkout.

### Paid organisational pilot

Offer:

> **Bring one real training need and its source material. Your trainer
> will use Product Practice to produce one deployable training
> package.**

Suggested contents: - 60--90 day evaluation licence - up to five
nominated trainers - onboarding - one real customer course - two review
checkpoints - learner export - basic deployment assistance - limited
email support - end-of-pilot review

The written pilot terms must identify the customer's authority to supply
each source, handling/confidentiality requirements, who owns or may use
the resulting course, retention/deletion expectations for local drafts
and exports, and the person authorised to approve release.

**Indicative internal test range: AUD \$4,000--\$8,000 + GST.** A
practical first hypothesis is **\$5,900 + GST**. This is a pricing
experiment, not established willingness-to-pay, and must not be quoted
or offered until the commercial clean-room gate is complete.

Exclude unlimited consulting, custom development, guaranteed LMS
integration, 24/7 support and responsibility for the customer's source
accuracy/approval.

## 5. Annual licensing

Prefer authoring/organisational rights over per-learner pricing.

  -------------------------------------------------------------------------
  Tier                  Intended use           Indicative annual test range
  --------------------- ---------------------- ----------------------------
  Team                  Small L&D/training                      \$6k--\$10k
                        team, e.g. up to 5     
                        authors                

  Business Unit         Larger internal                        \$12k--\$25k
                        capability, e.g. up to 
                        20 authors             

  Organisation          Broad internal use                    \$25k--\$60k+

  Enterprise / Agency   Large deployment                         Negotiated

  Commercial Producer   Consultancy/training                  \$15k--\$40k+
                        company using it for   
                        clients                
  -------------------------------------------------------------------------

These are hypotheses to test against real buyers.

A later site/organisational licence may be easier for government and
enterprise buyers than named-seat administration.

## 6. Commercial-producer licence

Separate internal-use rights from rights to use Product Practice to
produce training commercially for clients. Training consultancies can
become distribution multipliers. Price commercial-production rights
above ordinary internal use.

This channel should come after you can reliably onboard and support an
ordinary organisation.

## 7. Services

Use services to accelerate licence adoption rather than replace
licensing: - trainer onboarding - first-course enablement - course
quality/release review - premium first-course conversion -
deployment/branding assistance - premium support

Avoid a permanent model where revenue equals your personal delivery
hours.

## 8. Recurring revenue

A clean model is **annual authoring licence + maintained versions +
updates + support**.

The eventual commercial agreement can distinguish continuing use of
previously exported learner courses from continuing rights to author new
courses, receive updates and obtain support. Have a commercial/IP lawyer
draft the actual terms.

## 9. Current trainer pilot

The trainers now trying Course Workshop are the highest-value product
evidence currently available. Their participation is an internal
usability and transfer trial, not a commercial pilot, a sales reference
or evidence of employer endorsement.

Capture: - prior authoring experience - real task/source used - time to
first useful preview - time to usable course - assistance required -
points of confusion - suggestions - output produced - whether they would
build another course - whether they would recommend it

The key measure is **independent transfer**: can another trainer succeed
without the creator driving the process?

Also track **support-to-output ratio**: how much of your time is
required for another trainer to produce one useful course? This is a
crucial scalability indicator. Ask separately for permission before
using any anonymised outcome as external evidence.

## 10. Commercial clean-room boundary

Before external sale, obtain professional advice on ownership and
employment/IP boundaries. The repository NOTICE distinguishes
DEWR/source artefacts from original learning/application work, and the
repository licence asserts proprietary rights over original material,
but that does not by itself settle every employment/IP question.

Create an external edition containing: - Product Practice player -
Course Workshop - generic branding - generic documentation/templates -
one demonstration course you clearly own or have permission to
commercialise - no DEWR branding or restricted/internal material - no
implication of departmental endorsement

This is a non-negotiable gating action. Keep a written inventory showing
the owner, permission status and permitted use for every source,
illustration, logo, font, dependency and demonstration artefact in the
external edition. Do not rely on a source citation as permission to
commercialise it.

## 11. Demonstration strategy

Build one short, excellent, legally clean demonstration rather than
another large course. Its purpose is to show the transformation:

``` text
SOURCE MATERIAL
→ COURSE STRUCTURE
→ PRACTICE
→ ASSESSMENT
→ APPLICATION
→ REVIEW
→ LEARNER PACKAGE
```

A 20--40 minute demonstration course is sufficient.

## 12. Marketing

Initially use demonstration-led B2B selling, not paid advertising.

Core message:

> **Bring one procedure, policy, manual, deck or training requirement.
> See how your trainer can turn it into a complete learning package.**

Suggested website headline:

> **Turn workplace knowledge into training people can actually use.**

Supporting line:

> Product Practice helps workplace trainers convert policies,
> procedures, manuals and source material into structured interactive
> courses---without coding.

Calls to action: - See an example - Evaluate Course Workshop under the
published evaluation terms - Discuss a paid organisational pilot

## 13. Three-minute demo

1.  Show a real source document and the training problem.
2.  Open Course Workshop and show source-to-section structure.
3.  Show teaching, assessment, scenario, feedback and applied work.
4.  Show review/checks and explain human approval remains authoritative.
5.  Export/open the learner package.
6.  Close with: **"Give us one real training problem. We will pilot it
    with your trainer."**

## 14. Buyers

Likely champions/buyers include: - L&D managers - capability managers -
internal training teams - operational excellence teams - policy
implementation teams - compliance/onboarding owners - quality/assurance
teams - professional-services training producers

Distinguish the trainer/end user, economic buyer, subject-matter
approver, IT/security reviewer and procurement officer.

## 15. Qualification

Strong early customers have real source material, recurring training
demand, a trainer/SME, an immediate course need and authority to run a
modest pilot.

Avoid early customers demanding a full LMS, SSO, complex analytics,
bespoke integrations, 24/7 support and extensive custom development
before they have tested the core product.

## 16. Sales discovery questions

Ask: 1. What training are you trying to produce? 2. What source governs
it? 3. Who converts it into training today? 4. How long does that take?
5. What is difficult about the current process? 6. How many similar
training needs exist? 7. How often does the source change? 8. Who
reviews/approves training? 9. How is it distributed? 10. Is central
completion tracking mandatory? 11. What would make a pilot impossible?
12. Who approves a pilot? 13. If it works, where else would you use it?

The most valuable expansion question is: **"How many other things do you
need to turn into training?"**

## 17. Government path

Do not begin with a whole-of-government sale.

Use:

``` text
current internal proof
→ another team/business area
→ clean external pilot
→ one agency
→ multiple teams
→ other agencies
→ cross-agency evidence
→ larger licence/procurement
```

As at September 2026, the Commonwealth non-construction procurement
threshold for non-corporate Commonwealth entities is \$125,000. Division
1 applies to all procurements; additional rules generally apply at/above
the relevant threshold. Current rules also contain
Australian-business/SME mechanisms, and Finance guidance describes an
SME exemption allowing direct engagement up to \$500,000 including GST
where its conditions are satisfied and value for money can be
demonstrated.

This does **not** mean a buyer can automatically award any sub-threshold
contract. Entity-specific instructions, panels, approvals, Indigenous
Procurement Policy requirements, value-for-money assessment and the
actual procurement circumstances still apply. The practical point is
only that a modest paid pilot/business-unit licence can be a realistic
procurement unit; you do not need a whole-of-government tender to start.
This is a general commercial hypothesis, not procurement or legal
advice: verify current CPRs, entity-specific rules, thresholds and
exemption conditions with the buyer's procurement adviser before relying
on it.

Eventually prepare: - ABN/business entity and GST arrangements as
applicable - business bank account/domain/email - capability statement -
licence/services agreements - privacy and data-handling statement -
security architecture summary - accessibility evidence - insurance as
required - supplier onboarding information

Monitor AusTender and relevant arrangements, but do not make tender
chasing the initial sales strategy.

## 18. Corporate path

Use the same pilot model. Good sectors are those with changing
procedures, regulated work, small training teams, expensive outsourced
design or large backlogs of source material.

Potential sectors include professional services, utilities,
construction, finance/insurance, healthcare administration,
not-for-profits and training consultancies.

Start where you have warm credibility rather than marketing to every
sector.

## 19. Competitive positioning

**Versus documents/PowerPoint:** adds structured learning, practice,
assessment, application and traceability.

**Versus outsourced instructional design:** aims to make internal
trainers more self-sufficient and reusable.

**Versus broad authoring suites:** narrower, source-led and
simpler/local in its current architecture.

**Versus LMSs:** authoring/learner-package system, not initially learner
management.

**Versus AI course generation:** governed source authority, human review
and explicit release boundaries.

Articulate's current published pricing is roughly USD \$1,449--\$1,749
per author/year for its main L&D authoring offering and includes a far
broader enterprise feature set. Do not position Product Practice as
"cheap Articulate"; position it around the specific source-to-training
job.

## 20. Support model

**Standard licence:** documentation, updates and bounded email support.

**Paid enablement:** onboarding, build workshop, first-course
assistance.

**Premium:** priority response, scheduled reviews, QA and deployment
help.

Do not promise 24/7 support, unlimited calls, unlimited review or
unlimited custom development.

Documentation should include a Quick Start, Trainer Guide, Reviewer
Guide, Release Guide, IT/Security Overview, Known Limitations, FAQ and
Support Policy.

## 21. Security/privacy

Describe the architecture precisely rather than claiming generic
security. Current useful facts include local drafts/progress, no
required application account/server for current authoring and no current
application telemetry. Local files can still contain sensitive
information. A local-first browser design is not, by itself, a security
certification or permission to handle an organisation's sensitive source
material outside its own information-handling rules.

For serious buyers, prepare a data-flow and dependency document covering
storage, network calls, update/release process, browser requirements,
vulnerability handling and support lifecycle.

## 22. Accessibility

The repository correctly recognises that automated checks do not prove
accessibility conformance. Before making formal accessibility claims,
perform manual keyboard, screen-reader, zoom/reflow, colour/contrast and
device testing, and obtain specialist assessment where procurement
requires it.

## 23. AI

AI should be an accelerator only when it removes a measured authoring
bottleneck. Possible later uses include draft sections, questions,
scenarios, glossary extraction and source mapping. Preserve source
boundaries, review, traceability and human release authority.

Do not turn the product into a generic "AI course generator".

## 24. Feature-request rule

Classify requests: - **Blocks multiple credible paid sales:** strong
candidate. - **Repeated by serious prospects:** roadmap candidate. -
**Helpful preference:** defer. - **Turns Product Practice into another
product:** usually reject.

## 25. Pricing mechanics

Do not price from development hours alone. Test against customer value,
alternatives, support burden, organisational scope and expected course
volume.

Ask: **"How many training packages will you need over the next 12
months, and how are you producing them today?"**

Use pilots to create real ROI evidence. Do not promise unmeasured
savings.

## 26. Twelve-month sequence

### Phase 1 --- Prove transfer (now--6 weeks)

Complete current trainer pilot, capture evidence, fix genuine blockers,
measure support required.

**Gate:** another trainer can produce meaningful work without you
driving the process.

### Phase 2 --- Clear commercial boundary (parallel, 2--8 weeks)

Professional IP/employment review; written source/asset permissions
inventory; separate departmental/source content; generic branding; clean
demonstration.

**Gate:** external edition contains only material that can lawfully be
commercialised, with the evidence retained; commercial terms have been
professionally reviewed before any offer is issued.

### Phase 3 --- Package the offer (weeks 6--10)

Landing page, 3-minute demo, pilot offer, capability statement, pricing
hypothesis, FAQ, data/security summary and commercial documents.

### Phase 4 --- First paid pilots (months 3--6)

Target 3--5 organisations. Goal: **1--3 paid pilots**, not thousands of
leads.

### Phase 5 --- Licence conversion (months 4--9)

Convert successful pilots to annual licences. Refine onboarding, support
and pricing.

### Phase 6 --- Repeatable selling (months 6--12)

Case studies, referrals, repeatable proposals, government/corporate
procurement pack and first commercial-producer test.

### Phase 7 --- Scale decision

Only after evidence choose among a profitable licensing business,
enterprise product, government specialist product, partner network, SaaS
or licensing/acquisition by a larger vendor.

## 27. First 30 days

1.  Do not substantially rebuild the product.
2.  Let current trainers continue using Course Workshop.
3.  Capture friction and support required.
4.  Require a real course attempt, not a toy.
5.  Record whether they want to build another.
6.  Create a pilot evidence template.
7.  Obtain professional advice on workplace/IP boundaries.
8.  Inventory every departmental, third-party and creator-owned asset;
    record its owner, permission and permitted external use.
9.  Define and build the commercial clean-room edition.
10. Select a legally clean demonstration source.
11. Create generic branding.
12. Record a 3-minute demonstration.
13. Draft the paid-pilot one-pager, clearly labelled as draft until the
    commercial gate is met.
14. Identify ten warm buyer/champion conversations only after the
    clean-room gate is met.
15. Do not buy ads.
16. Do not build billing infrastructure.
17. Do not build SaaS.
18. Do not hire staff.
19. Do not promise enterprise features.
20. Get the first external buyer conversation.

## 28. Outreach template

**Subject:** Turning existing workplace material into interactive
training

Hi \[Name\],

I have built a trainer-managed system called Product Practice that is
being prepared to help turn workplace material---procedures, policies,
manuals and source decks---into structured interactive training
packages.

Rather than commissioning each course from scratch, an organisation's
own trainer uses Course Workshop to build the learning package,
assessment, scenarios, applied work and source traceability, then
exports a learner-ready course.

I am looking for a small number of organisations with a real training
need to discuss a structured pilot: one source, one trainer/team, one
real course. A pilot would proceed only under agreed terms and with the
customer's authorised material and approvers.

If that is relevant to something your team is currently trying to turn
into training, I can show the complete source-to-course process in about
15 minutes.

Regards,\
\[Name\]

## 29. Pilot close

At pilot end ask: - Do you want to keep using it? - Who else would
author? - How many courses next year? - Which teams? - What support is
needed? - What prevents an annual licence? - Who approves that purchase?

Then issue the annual proposal.

## 30. Objections

**"We already have an LMS."**\
Product Practice is not initially replacing it. Establish whether the
authoring/export model fits their environment.

**"We already have Articulate."**\
Articulate is broad. Product Practice is a narrower source-led workplace
authoring/review workflow. Test whether that workflow solves a gap.

**"We need analytics."**\
The current local player does not provide central learner analytics.
Establish whether that is mandatory before sale.

**"Can AI build it automatically?"**\
AI may accelerate drafting later; source authority, review and release
remain human-governed.

**"Can you customise it?"**\
Test the standard product first; distinguish configuration from bespoke
product development.

## 31. Founder decision rules

Build when a feature blocks multiple credible paid opportunities,
reduces support burden, increases independent trainer success or
strengthens the core transformation.

Sell services when they accelerate adoption and licensing. Avoid
services that make you the permanent author.

## 32. Commercial interpretation

The commercial resolution chain is:

``` text
ORGANISATION HAS KNOWLEDGE
→ needs workforce capability
→ knowledge must become training
→ trainer needs production method/tool
→ PRODUCT PRACTICE
→ course produced
→ human review/approval
→ learner package deployed
→ organisation sees outcome
→ additional training backlog becomes visible
→ repeat use
→ licence value
```

The highest-leverage commercial node is **successful independent trainer
production of a real organisational course**.

That event can generate customer value, product proof, trainer adoption,
management confidence, further course demand, licence demand, case
evidence and referrals simultaneously.

## 33. Minimum-effort monetisation architecture

``` text
EXISTING PRODUCT
→ CURRENT TRAINER PILOT
→ CLEAN DEMO
→ ~$5.9K PAID PILOT
→ $6K–$25K TEAM/BUSINESS-UNIT ANNUAL LICENCE
→ OPTIONAL ENABLEMENT / QA
→ LARGER ORGANISATIONAL LICENCE
→ COMMERCIAL-PRODUCER LICENCE
```

Do not insert SaaS, LMS, AI, a marketplace, learner subscriptions,
advertising or a large sales operation between the trainer pilot and the
first paid pilot.

## 34. Illustrative small-business economics

This is not a forecast, only a demonstration that organisational
licensing does not require consumer scale:

``` text
5 team licences × $8,000             $40,000
5 business-unit licences × $18,000   $90,000
3 pilots × $5,900                    $17,700
4 enablement engagements × $3,000    $12,000
                                     -------
Illustrative annual revenue         $159,700
```

A few larger licences could produce a different mix with fewer
customers.

## 35. Stop conditions

Stop or reposition if evidence shows trainers cannot independently use
the system, support burden remains extreme, legal/IP boundaries prevent
commercialisation, credible buyers will not pay, or required customer
capabilities fundamentally conflict with the architecture.

Negative evidence is useful. Do not protect the idea from the market.

## 36. Immediate decision

The project is at:

``` text
CREATOR SUCCESS
→ OTHER TRAINER SUCCESS
→ EXTERNAL PAID SUCCESS
```

The current trainer trial is testing the second transition. It is not a
commercial case study or a departmental endorsement.

The next major product asset is not another feature. It is **evidence
that another trainer can create a real course successfully**.

The next commercial experiment after that is a **paid external
organisational pilot**.

Everything else should support those two outcomes.

------------------------------------------------------------------------

# Appendix A --- Offer card

## Product Practice --- Organisational Pilot

**Turn one real workplace source into a deployable interactive course.**

Includes: - 60--90 day pilot licence - up to 5 trainer participants -
Course Workshop - onboarding - one real course - two review
checkpoints - learner export - basic deployment assistance - bounded
email support - end-of-pilot evaluation

Customer supplies: - authoritative source - trainer/author -
subject-matter reviewer - approval authority - timely feedback

**Indicative internal test fee: AUD \$5,900 + GST.** Do not quote or
offer it until the commercial clean-room gate and written pilot terms are
complete.

Success means the trainer can use the system, a real course is produced,
support requirements are understood and the customer can make an
informed annual-licence decision.

# Appendix B --- Buyer one-liner

> **Product Practice helps workplace trainers turn the policies,
> procedures, manuals and expertise their organisation already has into
> structured interactive training---without needing to code or
> commission every course from scratch.**

# Appendix C --- Claims discipline

Current repository evidence supports describing Product Practice as a
trainer-facing authoring tool capable of producing individual learner
packages; local/offline-capable; based on a versioned training-package
model; designed to separate source material from the learning platform;
structured around source authority and human review; and supported by
bounded automated checks.

The governing detail is in [NOTICE.md](NOTICE.md) (source/brand and data
boundaries), [LICENSE](LICENSE) (evaluation and proprietary rights),
[COURSE-WORKSHOP.md](COURSE-WORKSHOP.md) (authoring, export and release
behaviour) and [ROADMAP.md](ROADMAP.md) (implemented versus externally
evidenced readiness). Update this plan if those facts change.

Do not yet claim proven cost savings, superior learning outcomes, formal
WCAG conformance, enterprise security certification, LMS compatibility,
whole-of-government approval, universal regulatory compliance, proven
customer ROI or scalable commercial adoption without additional
evidence.

# Appendix D --- Sources checked 20 September 2026

Product Practice: - https://github.com/mick353/Work -
https://mick353.github.io/Work/ -
https://mick353.github.io/Work/course-workshop/ -
https://github.com/mick353/Work/blob/main/AUTHORING.md -
https://github.com/mick353/Work/blob/main/COURSE-WORKSHOP.md -
https://github.com/mick353/Work/blob/main/ROADMAP.md -
https://github.com/mick353/Work/blob/main/STANDARDS.md -
https://github.com/mick353/Work/blob/main/LEARNING-SYSTEM-DIRECTION.md -
https://github.com/mick353/Work/blob/main/LICENSE -
https://github.com/mick353/Work/blob/main/NOTICE.md -
https://github.com/mick353/Work/blob/main/DEPLOYMENT-INTEGRITY-AND-HOSTING-OPTIONS.md

Market/procurement: -
https://www.finance.gov.au/government/procurement/commonwealth-procurement-rules -
https://www.finance.gov.au/government/procurement/commonwealth-procurement-rules/procurement-method -
https://www.finance.gov.au/about-us/news/2025/commonwealth-procurement-rules-are-changing -
https://www.finance.gov.au/government/procurement/buying-australian-government/procurement-practice/procurement-smes-guidance-cprs-appendix-exemption-17 -
https://www.articulate.com/360/pricing/ -
https://discoverlearning.com.au/instructional-design-course-licence-agreement/

# Appendix E --- Operating principle

> **Do not build the company that a hypothetical future customer might
> need. Sell the useful product that already exists, observe where real
> paid adoption fails, and spend effort only where removing that failure
> increases repeatable organisational use.**

For Product Practice:

> **trainer proof → paid pilot → annual licence → organisational
> expansion → partner distribution.**
