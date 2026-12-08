# How a task flows through GG

Every task from the founders follows the same path. Small tasks skip steps; nothing skips the gates
that apply to it.

```mermaid
flowchart LR
  F([Founders]) -->|task in Hebrew| COS[chief-of-staff<br/>Task Brief + size]
  COS -->|routes| EX[Accountable executive]
  EX -->|PRD / plan| LEADS[Team leads]
  LEADS -->|tickets| HOD[head-of-delivery<br/>plan + dates]
  HOD --> IC[Specialists do the work]
  IC -->|Handoff Notes| G{Release gates}
  G -->|fix list| IC
  G -->|all pass| RM[release-manager<br/>PR / release]
  RM --> COS
  COS -->|Delivery Report in Hebrew| CEO[ceo sign-off] --> F
```

## 1. Intake (`chief-of-staff`)
1. Reads the request, project instructions and memory. Asks the founders **one** clarifying question only if the goal is ambiguous.
2. Writes a **Task Brief** ([template](templates/task-brief.md)): goal, why, scope in and out, constraints, done criteria, deadline.
3. Sizes it:
   - **S**: one team, under a day (a copy fix, one chart, one bug). Goes straight to a team lead.
   - **M**: two to four teams (a new screen with backend). Goes to one accountable executive.
   - **L**: many teams or a new surface (GP's, skill score in ranks). Goes to the CEO first, then the executives.
4. Picks the **accountable executive** using the routing table below.

## 2. Routing table

| If the task is mainly about... | Accountable | First teams pulled in |
|---|---|---|
| A feature, flow or product question | `cpo` | product, design, frontend, backend |
| Looks, screens, brand, redesign | `chief-design-officer` | design, frontend |
| Code, bugs, performance, infrastructure | `cto` | frontend, backend, platform, qa |
| Skill score, research question, Steam or Kaggle data, recommendations | `chief-data-officer` | data, backend |
| Academic report, deck, poster, deadlines | `coo` | program-office, data, design |
| Moderation, admin panel policy, PRO tag | `coo` | trust-safety, product, backend |
| Support, help center, player feedback | `coo` | customer-success |
| Launch, marketing, community, video | `cmo` | growth, community, design |
| Privacy, terms, licences, minors | `general-counsel` | legal, security |
| Security incident or review | `ciso` | security, platform |
| Adding, changing or removing agents | `coo` | operations |

## 3. Planning
- The accountable executive turns the brief into a **PRD** ([template](templates/prd.md)) for product work, or a
  plan for other work, and names the team leads involved.
- Each team lead breaks it into **tickets** ([template](templates/ticket.md)) with one owner, acceptance criteria and handoffs.
- `head-of-delivery` merges the tickets into one plan with dependencies and dates, and checks them against the academic calendar.

Typical order for a product feature:
`pm-*` PRD → `ux-researcher` (if new) → `ux-*` flows → `ui-lead` screens → `ux-writer` copy →
`be-architect` schema and API contract → `be-*` and `fe-*` build in parallel → `qa-*` tests →
gates → `release-manager` → `help-center-writer` and `lifecycle-messaging` for launch.

## 4. Execution
- Specialists work only on their tickets and finish each one with a **Handoff Note** ([template](templates/handoff-note.md)).
- Blocked for more than half a day: escalate to the team lead, who escalates to `head-of-delivery`, then the executive.
- Code lives on a branch with a PR and a Vercel preview. Nothing is merged before the gates.

## 5. Release gates
A gate applies when the task touches its area. The gate owner signs **pass** or returns a fix list.

| Gate | Owner | Applies when |
|---|---|---|
| QA | `qa-lead` | Any code change |
| Security | `appsec-lead` | Auth, RLS, uploads, admin, secrets, integrations |
| Brand | `brand-guardian` | Any screen, deck, video or marketing asset |
| Accessibility | `qa-visual-a11y` | Any UI change |
| Data validity | `research-methodologist` | Any metric, model or data claim shown to players or written for Ruppin |
| Privacy and legal | `privacy-counsel` | New personal data, third-party data, terms, punishments |
| T&S readiness | `head-of-trust-safety` | New user-generated content or social interaction |
| Support readiness | `head-of-customer-success` | Anything players will notice |
| **Experience** | `design-director` with `ux-researcher` | Any player-facing flow: tested as a brand-new, empty account (no seed data), first 5 minutes judged for clarity and delight, not only function. Added 08/12/2026 after Task 2 retro |

## 6. Delivery
1. `release-manager` merges or publishes, with release notes.
2. `chief-of-staff` writes the **Delivery Report** in Hebrew ([template](templates/delivery-report.md)): what was done, links, what is open.
3. `ceo` signs off and the report goes to the founders.
4. After launch, `product-analyst` reports metrics against the PRD and `voice-of-customer` reports feedback.

## RACI for the main kinds of work

R = does it, A = accountable, C = consulted, I = informed.

| Work | R | A | C | I |
|---|---|---|---|---|
| New feature | pm, ux, fe, be | cpo | qa-lead, appsec-lead, head-of-trust-safety | coo, cmo |
| Redesign | ux, ui, fe-design-system | chief-design-officer | brand-guardian, ux-researcher | cpo |
| Bug fix | fe or be engineer | cto | qa-lead | head-of-customer-success |
| Skill score change | skill-score-scientist | chief-data-officer | research-methodologist, pm-skill-score | academic-liaison |
| Academic deliverable | academic-report-writer, academic-presentation-designer | coo | chief-data-officer, brand-guardian | ceo |
| Policy change | policy-lead | head-of-trust-safety | terms-policies-counsel | cs-manager |
| Launch campaign | growth-lead, social-media-manager | cmo | brand-guardian, pr-comms | cpo |

## Running this in Claude Code

Subagents cannot start other subagents, so the main session acts as the hub:

1. The main session loads `chief-of-staff` behaviour and writes the Task Brief to `org/tasks/<date>-<slug>/brief.md`.
2. It calls the accountable executive and team leads from `.claude/agents/`. Their answer is a plan that names the specialists.
3. It calls each specialist from `org/agents/<team>/<id>.md` (copy into `.claude/agents/` or pass the file as instructions),
   passing the brief, the ticket and the previous Handoff Notes.
4. It saves every Handoff Note next to the brief, runs the gate agents, and writes the Delivery Report.
