# My AI Setup

AI setup for product work, split into installable plugins plus a flat browsing layer.

This repository follows the same structural idea as Basecamp's `house-skills`: real skill files live inside their owning plugin, while top-level `skills/` contains symlinks for a unified view.

## Install

Install from the marketplace, then choose the plugin you need:

```bash
/plugin marketplace add xu-chris/skills
/plugin install shape-up@skills
/plugin install interface-design@skills
/plugin install frontend@skills
/plugin install ai@skills
/plugin install security@skills
/plugin install elixir@skills
/plugin install tools@skills
/plugin install delivery@skills
/plugin install marketing@skills
/plugin install lensshot@skills
```

Other agents can install the standalone skills view:

```bash
npx skills add xu-chris/skills
```

Use `shape-up` for dedicated project setup. Use `elixir` for Elixir/Phoenix/Ash/BEAM projects. Use `delivery` when Basecamp cards are the work queue. Use `interface-design`, `frontend`, `ai`, `security`, and `tools` as user-level setups when you want those capabilities available across projects.

## Plugins

| Plugin | Use | Contents |
| --- | --- | --- |
| `shape-up` | Dedicated project workflow | Strategy facilitation, frame, shape, bet, kickoff, scope, breadboarding, breadboard reflection, DAG |
| `interface-design` | User-level design setup | UX design and usability audit skill |
| `frontend` | User-level frontend setup | Semantic HTML, CSS architecture, layout, accessibility, component patterns |
| `ai` | AI setup authoring | Skill crafting and install documentation |
| `security` | CI security setup | GitHub Actions hardening |
| `elixir` | Elixir/Phoenix/Ash/BEAM setup | Architecture, Ash code, BEAM security, cleanup, dependency updates |
| `tools` | Tool operation setup | Firecrawl web search, scraping, research, content extraction |
| `delivery` | Card delivery setup | Basecamp card implementation, expert code review, worktree isolation, verified commits, PR handoff |
| `marketing` | Product imagery setup | Faux product UI as stills and animated demos |
| `lensshot` | Product photography setup | Angled, shallow-focus product shots and slow-motion clips of real or faux UI |

## Skills By Plugin

### shape-up

| Skill | Description |
| --- | --- |
| [facilitating-strategy](skills/facilitating-strategy) | Develop, sharpen, and pressure-test real strategy before shaping work |
| [frame](skills/frame) | Turn a raw idea, request, or complaint into a clear problem frame |
| [shape](skills/shape) | Define a solution at Shape Up abstraction: rough, solved, bounded |
| [breadboarding](skills/breadboarding) | Prototype the wiring: places, affordances, stores, flows |
| [breadboard-reflection](skills/breadboard-reflection) | Sync breadboards to implementation and inspect design smells |
| [bet](skills/bet) | Decide whether shaped work deserves protected build time |
| [kickoff](skills/kickoff) | Move a bet into build by mapping vertical scopes |
| [scope](skills/scope) | Break one scope into concrete tasks at the start of that scope |
| [dag](skills/dag) | Render scope or task dependency graphs |

### interface-design

| Skill | Description |
| --- | --- |
| [ux-design](skills/ux-design) | Design UI behavior, copy, errors, empty states, and audits |

### frontend

| Skill | Description |
| --- | --- |
| [frontend-craft](skills/frontend-craft) | Write and review semantic, accessible HTML and maintainable CSS |

### ai

| Skill | Description |
| --- | --- |
| [skill-crafting](skills/skill-crafting) | Create, edit, and refine agent skills through co-development and eval loops |
| [install-md](skills/install-md) | Create installation docs optimized for autonomous agent execution |

### security

| Skill | Description |
| --- | --- |
| [harden-github-actions](skills/harden-github-actions) | Resolve zizmor warnings and harden GitHub Actions workflows |

### elixir

| Skill | Description |
| --- | --- |
| [elixir-architect](skills/elixir-architect) | Design Elixir/Phoenix/Ash architecture and handoff documentation |
| [writing-ash-code](skills/writing-ash-code) | Write production-grade Ash resources, actions, policies, forms, and jobs |
| [beam-security-hardening](skills/beam-security-hardening) | Harden BEAM/Phoenix code, deployments, LiveView, and Zero Trust decisions |
| [codebase-cleanup](skills/codebase-cleanup) | Run focused BEAM cleanup and remediation passes |
| [updating-dependencies](skills/updating-dependencies) | Update Elixir/Phoenix dependencies safely |

### tools

| Skill | Description |
| --- | --- |
| [firecrawl](skills/firecrawl) | Use Firecrawl CLI for web search, scraping, research, and extraction |

### delivery

| Skill | Description |
| --- | --- |
| [programming-a-card](skills/programming-a-card) | Take a Basecamp card from ready to implemented with evidence, review, PR, and card updates |
| [code-review-expert](skills/code-review-expert) | Review diffs with senior-engineer rigor for bugs, architecture, security, tests, and removal candidates |

### marketing

| Skill | Description |
| --- | --- |
| [stageshow](skills/stageshow) | Build faux product UI that looks like a real product, as a still illustration or an animated demo with a cursor |

### lensshot

[Results page](https://xu-chris.github.io/skills/)

| Skill | Description |
| --- | --- |
| [lensshot](skills/lensshot) | Shoot angled product shots of a UI through a simulated wide-aperture lens, as hi-res stills or slow-motion clips |

## Commands

Top-level `commands/` mirrors plugin commands with symlinks for browsing.

| Command | Plugin | What it does |
| --- | --- | --- |
| `/shape-up:frame` | shape-up | Examine a candidate idea and produce a problem statement |
| `/shape-up:shape` | shape-up | Define solution elements, breadboard, rabbit holes, dos, and won't-dos |
| `/shape-up:bet` | shape-up | Decide whether to commit build time |
| `/shape-up:kickoff` | shape-up | Tour the concept and map vertical scopes |
| `/shape-up:scope` | shape-up | Break one scope into concrete tasks |
| `/shape-up:dag` | shape-up | Generate a dependency graph for scopes or tasks |

## Structure

```text
plugins/
  shape-up/
    .claude-plugin/plugin.json
    commands/
    hooks/
    skills/
  interface-design/
    .claude-plugin/plugin.json
    skills/
  frontend/
    .claude-plugin/plugin.json
    skills/
  ai/
    .claude-plugin/plugin.json
    skills/
  security/
    .claude-plugin/plugin.json
    skills/
  elixir/
    .claude-plugin/plugin.json
    skills/
  tools/
    .claude-plugin/plugin.json
    skills/
  delivery/
    .claude-plugin/plugin.json
    skills/
  marketing/
    .claude-plugin/plugin.json
    skills/
  lensshot/
    .claude-plugin/plugin.json
    skills/
skills/      # symlinks to plugins/{plugin}/skills/{skill}
commands/    # symlinks to plugins/shape-up/commands/{command}.md
scripts/
bin/
tests/
```

Real files belong inside `plugins/{plugin}/`. The top-level `skills/` directory must contain only symlinks. This keeps plugin extraction self-contained and still gives agents and humans one flat skill index.

Run validation before publishing:

```bash
bin/ci
```

## Hooks

`shape-up` includes a ripple-check hook. It fires when a Markdown file carries `shaping: true` in the first five lines of frontmatter and reminds the agent to keep downstream shaping documents consistent:

- Breadboard diagram changed: update affordance tables first, then re-render Mermaid.
- Requirements in `shape.md` changed: update the Fit Check and `slices.md` when needed.
- Shape parts changed: update the Fit Check.
- `slices.md` changed: update affected `S#-plan.md` files.
- `S#-plan.md` changed: update the slice summary in `slices.md` if scope changed.

## Sources

- [Shape Up](https://basecamp.com/shapeup)
- [rjs/shaping-skills](https://github.com/rjs/shaping-skills)
- [obra/superpowers](https://github.com/obra/superpowers)
- [basecamp/house-skills](https://github.com/basecamp/house-skills)

[MIT License](LICENSE)
