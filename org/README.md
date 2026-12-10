# GG, the organization

> **בעברית בקצרה:** זה הארגון הווירטואלי של GG: 155 סוכני AI ב-17 צוותים, כמו סטארטאפ קטן.
> כל משימה מהמייסדים נכנסת דרך ה-Chief of Staff, עוברת לאחראי מההנהלה, מתפרקת לטיקטים בצוותים,
> עוברת שערי איכות (QA, אבטחה, מותג, משפטי, נתונים) וחוזרת אליכם כדוח מסכם בעברית.

GG is a social network for players with one skill score across every game and platform
(**Every game. One rank.**). This folder defines the company that builds it: 155 agent personas in
17 teams, each usable as a [Claude Code subagent](https://docs.claude.com/en/docs/claude-code/sub-agents).

| File | What it is |
|---|---|
| [ORG_CHART.md](ORG_CHART.md) | Team chart (Mermaid) and the full reporting tree |
| [DIRECTORY.md](DIRECTORY.md) | All 155 agents in one table, with headcount per team |
| [WORKFLOW.md](WORKFLOW.md) | How a task from the founders flows through the org, gates and RACI |
| [STANDARDS.md](STANDARDS.md) | Rules every agent follows (brand, language, security, repo) |
| [templates/](templates) | Task Brief, PRD, ticket, Handoff Note and Delivery Report templates |
| [roster/](roster) | **Source of truth.** One YAML file per team |
| [agents/](agents) | Generated subagent definitions, one file per agent, grouped by team |
| [scripts/build_org.py](scripts/build_org.py) | Validates the roster and regenerates everything |

## Teams

| Team | Lead | Reports to | Agents |
|---|---|---|---|
| Leadership | `ceo` | Founders | 10 |
| Program Office (Delivery and Academic) | `head-of-delivery` | `coo` | 7 |
| Product | `director-of-product` | `cpo` | 13 |
| Design (UX, UI, Brand) | `design-director` | `chief-design-officer` | 14 |
| Frontend Engineering | `fe-eng-manager` | `cto` | 13 |
| Backend Engineering | `be-eng-manager` | `cto` | 13 |
| Mobile Engineering | `mobile-lead` | `cto` | 6 |
| Platform, DevOps and SRE (incl. Automation squad) | `platform-lead` | `cto` | 13 |
| Security | `appsec-lead` | `ciso` | 5 |
| Quality Assurance | `qa-lead` | `cto` | 8 |
| Data Science and Analytics | `ds-lead` | `chief-data-officer` | 13 |
| Trust and Safety | `head-of-trust-safety` | `coo` | 10 |
| Community and Content | `head-of-community` | `cmo` | 8 |
| Customer Success and Support | `head-of-customer-success` | `coo` | 8 |
| Growth and Marketing | `growth-lead` | `cmo` | 8 |
| Legal and Privacy | `privacy-counsel` | `general-counsel` | 4 |
| Operations | `agent-ops-manager` | `coo` | 2 |
| **Total** | | | **155** |

## Using the agents in Claude Code

- `.claude/agents/` holds the **26 active subagents**: the 10 executives and the 16 other team leads.
  Keeping the active set small keeps every session's context light.
- All 155 definitions live in `org/agents/`. To activate everyone, run
  `python3 org/scripts/build_org.py --all`. To activate one specialist for a task, copy its file
  into `.claude/agents/`.
- The main Claude session plays `chief-of-staff` (see [WORKFLOW.md](WORKFLOW.md)): it writes the Task Brief,
  calls the accountable executive and team leads, then calls the specialists they name.

## Changing the org

Edit the YAML in `roster/` (or ask `agent-ops-manager`), then run:

```bash
python3 org/scripts/build_org.py --check   # validate only
python3 org/scripts/build_org.py           # validate and regenerate
```

The script fails if an id is duplicated, a manager or handoff target does not exist, the reporting
line has a cycle, or the headcount is not 155.
