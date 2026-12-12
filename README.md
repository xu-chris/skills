# Skills

Agent skills for product work, grouped into plugins you install one at a time: shaping and building with Shape Up, interface and frontend craft, Elixir, CI security, and product imagery.

Each plugin is self-contained. Real skill files live inside their plugin; the top-level `skills/` folder is a flat view of symlinks for browsing and for installers that read a single folder.

## Install

Add the marketplace once, then install the plugins you want:

```bash
/plugin marketplace add xu-chris/skills
/plugin install lensshot@skills
```

Other agents can install the flat skills view:

```bash
npx skills add xu-chris/skills
```

| Plugin | For | Scope |
| --- | --- | --- |
| [`lensshot`](#lensshot) | Angled, shallow-focus product shots and clips of any UI | User |
| [`marketing`](#marketing) | Faux product UI as stills and animated demos | User |
| [`shape-up`](#shape-up) | Strategy, framing, shaping, betting and building in scopes | Project |
| [`delivery`](#delivery) | Taking Basecamp cards from ready to a reviewed pull request | Project |
| [`interface-design`](#interface-design) | UX behavior, copy, error and empty states, audits | User |
| [`frontend`](#frontend) | Semantic HTML, CSS architecture, accessibility | User |
| [`elixir`](#elixir) | Elixir, Phoenix, Ash and BEAM projects | Project |
| [`security`](#security) | Hardening GitHub Actions | Project or user |
| [`ai`](#ai) | Writing skills and install docs for agents | User |
| [`tools`](#tools) | Web search, scraping and research with Firecrawl | User |

## lensshot

Turns a UI into a product shot: the interface tilted in space, one element in focus, the rest falling off into depth-of-field blur. Works on a real app, a faux UI or an existing screenshot, as a hi-res still or a slow-motion clip, sized for Instagram, LinkedIn, Twitter (X) and the web.

[![A release-guard popover in focus on a tilted, blurred release tool](plugins/lensshot/skills/lensshot/examples/gallery/media/guard-rise.jpg)](https://xu-chris.github.io/skills/)

| | | |
| --- | --- | --- |
| ![An event card in focus on a dark calendar](plugins/lensshot/skills/lensshot/examples/gallery/media/cadence-dark-event.jpg) | ![A payout popover on a light invoicing tool](plugins/lensshot/skills/lensshot/examples/gallery/media/ledger-light-pay.jpg) | ![One highlighted line of code in focus](plugins/lensshot/skills/lensshot/examples/gallery/media/code-low.jpg) |

More stills, real websites, camera moves and social sizes, each with its prompt, on the [results page](https://xu-chris.github.io/skills/).

```bash
/plugin install lensshot@skills
```

| Skill | Description |
| --- | --- |
| [lensshot](skills/lensshot) | Shoot angled product shots of a UI through a simulated wide-aperture lens, as hi-res stills or slow-motion clips |

It plans before it renders: `direct.mjs` chooses the angle, camera move and length from the story and where it will be shown, `frame.mjs` finds a framing that passes at each size, and a gate checks every shot's geometry.

To set a shot by hand, `lab.mjs` opens the lens lab: the UI under the same camera in the browser, with sliders for angle, lens and light, a timeline with two keyframes for a camera move, and a button that copies the command for what is on screen.

## marketing

Builds product UI that never existed: browser and app windows, dashboards, phones and notifications that look like a real product, as a still illustration or an animated demo with a cursor.

```bash
/plugin install marketing@skills
```

| Skill | Description |
| --- | --- |
| [stageshow](skills/stageshow) | Build faux product UI that looks like a real product, as a still illustration or an animated demo with a cursor |

Stageshow builds the scene and its motion; Lensshot can film it.

Stageshow is by [Benji Taylor](https://benji.org/stageshow), MIT licensed, and is included here with its license. Its home is [benjitaylor/skills](https://github.com/benjitaylor/skills).

## shape-up

The Shape Up workflow as skills and commands, from a raw idea to scoped build work, for a project that works in bets.

```bash
/plugin install shape-up@skills
```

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

| Command | What it does |
| --- | --- |
| `/shape-up:frame` | Examine a candidate idea and produce a problem statement |
| `/shape-up:shape` | Define solution elements, breadboard, rabbit holes, dos, and won't-dos |
| `/shape-up:bet` | Decide whether to commit build time |
| `/shape-up:kickoff` | Tour the concept and map vertical scopes |
| `/shape-up:scope` | Break one scope into concrete tasks |
| `/shape-up:dag` | Generate a dependency graph for scopes or tasks |

It also installs a ripple-check hook. When a Markdown file carries `shaping: true` in the first five lines of its frontmatter, the hook reminds the agent to keep downstream shaping documents consistent:

- Breadboard diagram changed: update affordance tables first, then re-render Mermaid.
- Requirements in `shape.md` changed: update the Fit Check and `slices.md` when needed.
- Shape parts changed: update the Fit Check.
- `slices.md` changed: update affected `S#-plan.md` files.
- `S#-plan.md` changed: update the slice summary in `slices.md` if scope changed.

## delivery

For teams whose work queue is Basecamp cards: takes a card through implementation in an isolated worktree, verification, an expert code review, a pull request and the card update.

```bash
/plugin install delivery@skills
```

| Skill | Description |
| --- | --- |
| [programming-a-card](skills/programming-a-card) | Take a Basecamp card from ready to implemented with evidence, review, PR, and card updates |
| [code-review-expert](skills/code-review-expert) | Review diffs with senior-engineer rigor for bugs, architecture, security, tests, and removal candidates |

## interface-design

How an interface should behave and what it should say: forms, errors, empty states, copy, and audits of an existing screen.

```bash
/plugin install interface-design@skills
```

| Skill | Description |
| --- | --- |
| [ux-design](skills/ux-design) | Design UI behavior, copy, errors, empty states, and audits |

## frontend

Markup and styles that last: semantic HTML, CSS architecture, layout, accessibility and component patterns.

```bash
/plugin install frontend@skills
```

| Skill | Description |
| --- | --- |
| [frontend-craft](skills/frontend-craft) | Write and review semantic, accessible HTML and maintainable CSS |

## elixir

For Elixir, Phoenix, Ash and BEAM projects: architecture, Ash code, security hardening, cleanup passes and dependency updates.

```bash
/plugin install elixir@skills
```

| Skill | Description |
| --- | --- |
| [elixir-architect](skills/elixir-architect) | Design Elixir/Phoenix/Ash architecture and handoff documentation |
| [writing-ash-code](skills/writing-ash-code) | Write production-grade Ash resources, actions, policies, forms, and jobs |
| [beam-security-hardening](skills/beam-security-hardening) | Harden BEAM/Phoenix code, deployments, LiveView, and Zero Trust decisions |
| [codebase-cleanup](skills/codebase-cleanup) | Run focused BEAM cleanup and remediation passes |
| [updating-dependencies](skills/updating-dependencies) | Update Elixir/Phoenix dependencies safely |

## security

Hardens CI: resolves zizmor findings and tightens GitHub Actions workflows.

```bash
/plugin install security@skills
```

| Skill | Description |
| --- | --- |
| [harden-github-actions](skills/harden-github-actions) | Resolve zizmor warnings and harden GitHub Actions workflows |

## ai

For writing the setup itself: crafting agent skills and install documentation an agent can follow unattended.

```bash
/plugin install ai@skills
```

| Skill | Description |
| --- | --- |
| [skill-crafting](skills/skill-crafting) | Create, edit, and refine agent skills through co-development and eval loops |
| [install-md](skills/install-md) | Create installation docs optimized for autonomous agent execution |

## tools

Live-web work through the Firecrawl CLI: search, scraping, research and content extraction.

```bash
/plugin install tools@skills
```

| Skill | Description |
| --- | --- |
| [firecrawl](skills/firecrawl) | Use Firecrawl CLI for web search, scraping, research, and extraction |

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

## Sources

- [Shape Up](https://basecamp.com/shapeup)
- [rjs/shaping-skills](https://github.com/rjs/shaping-skills)
- [obra/superpowers](https://github.com/obra/superpowers)
- [Stageshow](https://benji.org/stageshow) by Benji Taylor
- [basecamp/house-skills](https://github.com/basecamp/house-skills)

[MIT License](LICENSE)
