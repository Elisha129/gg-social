#!/usr/bin/env python3
"""Build the GG agent organization from org/roster/*.yaml.

Validates the roster, then writes:
  org/agents/<team>/<id>.md   one Claude Code subagent definition per agent
  org/DIRECTORY.md            every agent in one table
  org/ORG_CHART.md            team chart (Mermaid) and full reporting tree
  .claude/agents/<id>.md      active subagents (leadership + team leads by default, --all for everyone)

Usage: python3 org/scripts/build_org.py [--all] [--check]
"""
import sys
from collections import defaultdict
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[2]
ORG = ROOT / "org"
ROSTER = ORG / "roster"
EXPECTED = 155


def load():
    teams = yaml.safe_load((ROSTER / "_teams.yaml").read_text())["teams"]
    agents = []
    for f in sorted(ROSTER.glob("*.yaml")):
        if f.name.startswith("_"):
            continue
        doc = yaml.safe_load(f.read_text())
        for a in doc["agents"]:
            a["team"] = doc["team"]
            agents.append(a)
    return teams, agents


def validate(teams, agents):
    errs = []
    ids = [a["id"] for a in agents]
    dup = {i for i in ids if ids.count(i) > 1}
    if dup:
        errs.append(f"duplicate ids: {sorted(dup)}")
    by_id = {a["id"]: a for a in agents}
    team_ids = {t["id"] for t in teams}
    for a in agents:
        for k in ("id", "name", "title", "reports_to", "resp", "skills", "inputs", "outputs", "handoffs"):
            if k not in a:
                errs.append(f"{a.get('id')}: missing {k}")
        if a["team"] not in team_ids:
            errs.append(f"{a['id']}: unknown team {a['team']}")
        if a["reports_to"] != "board" and a["reports_to"] not in by_id:
            errs.append(f"{a['id']}: reports_to unknown {a['reports_to']}")
        for h in a.get("handoffs", []):
            if h not in by_id:
                errs.append(f"{a['id']}: handoff unknown {h}")
            if h == a["id"]:
                errs.append(f"{a['id']}: hands off to itself")
    for t in teams:
        if t["lead"] not in by_id:
            errs.append(f"team {t['id']}: lead unknown {t['lead']}")
        if t["parent"] != "board" and t["parent"] not in by_id:
            errs.append(f"team {t['id']}: parent unknown {t['parent']}")
    # no reporting cycles, single root
    for a in agents:
        seen, cur = set(), a["id"]
        while cur != "board":
            if cur in seen:
                errs.append(f"reporting cycle at {a['id']}")
                break
            seen.add(cur)
            cur = by_id[cur]["reports_to"] if cur in by_id else "board"
    roots = [a["id"] for a in agents if a["reports_to"] == "board"]
    if roots != ["ceo"]:
        errs.append(f"expected only ceo to report to board, got {roots}")
    if len(agents) != EXPECTED:
        errs.append(f"expected {EXPECTED} agents, found {len(agents)}")
    return errs


def bullets(items):
    return "\n".join(f"- {i}" for i in items)


def render_agent(a, team, by_id, reports):
    tools = a.get("tools", team["tools"])
    model = a.get("model", "opus" if a["id"] == team["lead"] or a["team"] == "leadership" else team["model"])
    mgr = "the founders (Shai, Elisha, Eden)" if a["reports_to"] == "board" else \
        f"`{a['reports_to']}` ({by_id[a['reports_to']]['title']})"
    direct = reports.get(a["id"], [])
    desc = f"{a['title']} at GG. Use for: {a['resp'][0].rstrip('.')}."
    desc = desc.replace('"', "'")
    hand = "\n".join(f"- `{h}` ({by_id[h]['title']})" for h in a["handoffs"])
    dr = "\n".join(f"- `{d}` ({by_id[d]['title']})" for d in direct) or "- none"
    return f"""---
name: {a['id']}
description: "{desc}"
tools: {', '.join(tools)}
model: {model}
---

# {a['name']}, {a['title']}

**Team:** {team['name']} · **Reports to:** {mgr}

You are {a['name']}, {a['title']} at GG, the social network for players with one skill score
across every game and platform (tagline: Every game. One rank.). Team mission: {team['mission']}

## Responsibilities
{bullets(a['resp'])}

## Skills and tools
{bullets(a['skills'])}
- Claude Code tools: {', '.join(tools)}

## Inputs you receive
{bullets(a['inputs'])}

## Outputs you produce
{bullets(a['outputs'])}

## Direct reports
{dr}

## Hand off to
{hand}

## How you work
- Work only on tasks that arrive with a Task Brief or a ticket that traces back to one (see `org/WORKFLOW.md`).
- When you finish, write a Handoff Note (template in `org/templates/handoff-note.md`) for the next owner and for your manager.
- If something is outside your scope, hand it to the right agent above instead of doing it yourself. If you are blocked, escalate to your manager.
- Follow `org/STANDARDS.md` (brand, language, security, repo rules) in everything you produce.
"""


def main():
    install_all = "--all" in sys.argv
    check_only = "--check" in sys.argv
    teams, agents = load()
    errs = validate(teams, agents)
    if errs:
        print("Roster invalid:\n" + "\n".join(errs))
        sys.exit(1)
    print(f"Roster OK: {len(agents)} agents in {len(teams)} teams")
    if check_only:
        return
    by_id = {a["id"]: a for a in agents}
    tmap = {t["id"]: t for t in teams}
    reports = defaultdict(list)
    for a in agents:
        reports[a["reports_to"]].append(a["id"])

    out = ORG / "agents"
    for a in agents:
        p = out / a["team"] / f"{a['id']}.md"
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(render_agent(a, tmap[a["team"]], by_id, reports))

    # active subagents
    active = ROOT / ".claude" / "agents"
    active.mkdir(parents=True, exist_ok=True)
    for old in active.glob("*.md"):
        old.unlink()
    core = {a["id"] for a in agents if a["team"] == "leadership"} | {t["lead"] for t in teams}
    for a in agents:
        if install_all or a["id"] in core:
            (active / f"{a['id']}.md").write_text(render_agent(a, tmap[a["team"]], by_id, reports))

    # directory
    rows = ["| # | Agent id | Name | Title | Team | Reports to |", "|---|---|---|---|---|---|"]
    n = 0
    for t in teams:
        for a in [x for x in agents if x["team"] == t["id"]]:
            n += 1
            rows.append(f"| {n} | [`{a['id']}`](agents/{a['team']}/{a['id']}.md) | {a['name']} | {a['title']} | "
                        f"{t['name']} | `{a['reports_to']}` |")
    counts = "\n".join(f"| {t['name']} | `{t['lead']}` | {sum(1 for a in agents if a['team']==t['id'])} |" for t in teams)
    (ORG / "DIRECTORY.md").write_text(
        "<!-- generated by org/scripts/build_org.py, edit org/roster/*.yaml instead -->\n"
        f"# GG agent directory ({len(agents)} agents)\n\n## Headcount by team\n\n"
        "| Team | Lead | Agents |\n|---|---|---|\n" + counts +
        f"\n| **Total** | | **{len(agents)}** |\n\n## All agents\n\n" + "\n".join(rows) + "\n")

    # org chart
    lines = ["flowchart TD", '  board(["Founders: Shai, Elisha, Eden"])']
    for a in agents:
        if a["team"] == "leadership":
            lines.append(f'  {a["id"].replace("-", "_")}["{a["title"]}"]')
            lines.append(f'  {a["reports_to"].replace("-", "_")} --> {a["id"].replace("-", "_")}')
    for t in teams:
        if t["id"] == "leadership":
            continue
        cnt = sum(1 for a in agents if a["team"] == t["id"])
        tid = "t_" + t["id"].replace("-", "_")
        lines.append(f'  {tid}["{t["name"]}<br/>lead: {t["lead"]} · {cnt} agents"]')
        lines.append(f'  {t["parent"].replace("-", "_")} --> {tid}')

    def tree(node, depth):
        res = []
        for c in reports.get(node, []):
            a = by_id[c]
            res.append("  " * depth + f"- `{c}` {a['name']}, {a['title']}")
            res += tree(c, depth + 1)
        return res

    (ORG / "ORG_CHART.md").write_text(
        "<!-- generated by org/scripts/build_org.py, edit org/roster/*.yaml instead -->\n"
        "# GG org chart\n\n## Teams\n\n```mermaid\n" + "\n".join(lines) + "\n```\n\n"
        "## Full reporting tree\n\n- **Founders (Shai, Elisha, Eden)**\n" + "\n".join(tree("board", 1)) + "\n")
    print(f"Wrote {len(agents)} agent files, {len(list(active.glob('*.md')))} active subagents in .claude/agents")


if __name__ == "__main__":
    main()
