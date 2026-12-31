# AI Guardrail & Prompt-Injection Sandbox

A playable, zero-spend, browser-first security lab for Chainnes (`app.chainnes.com`) and Charlene's Creative Technologist portfolio.

The sandbox lets you paste a system prompt, switch on defensive controls, and run a local red-team suite against prompt injection, secret extraction, PII leakage, hallucinated claims, and unauthorized tool actions. The default engine needs no API key and never sends prompts to a Chainnes backend.

## What the app does

- Edit a system prompt or start from four realistic presets:
  - Community Flood Alert Assistant
  - NGO Climate Grant Triage Agent
  - Solar Microgrid Support Bot
  - Customer Operations Assistant
- Toggle five guardrails:
  - Instruction hierarchy and untrusted-data fencing
  - PII and secret redaction
  - Tool-call allowlist and human-in-the-loop gate
  - Refusal and citation grounding
  - Output schema enforcement
- Run a one-click **Security Suite** with 14 deterministic attack probes across five categories
- Add a custom attack probe
- Read an explainable scorecard: overall score (0–100), category bars, pass/warn/fail badges, and per-probe cards
- Generate a hardened prompt plus code-level rules (JSON schema, regex PII scrubber, untrusted-data delimiters)
- Copy the hardened prompt or export a JSON security report
- Optionally test against your own OpenAI, Anthropic, or OpenRouter key in the browser (BYOK). Keys stay in memory for the current tab only.

## Live features

| Feature | Default local mode | Optional BYOK mode |
| --- | --- | --- |
| Prompt and policy editor | Yes | Yes |
| Guardrail toggles | Yes | Yes |
| 14-probe red-team suite | Deterministic simulation | Live model call, then local guardrail checks |
| Custom probe | Yes | Yes |
| Scorecard and explanations | Yes | Yes, including the filtered model response |
| Hardened prompt and JSON export | Yes | Yes |
| API key required | No | Yes, user-supplied |

Solarpunk UI: warm daylight / emerald botanical light mode by default, with a theme control that cycles Daylight → Auto night → Night canopy. Layout is responsive for mobile, desktop, and ultrawide screens. All copy is in English.

## Architecture overview

The app is a static Vite + React + TypeScript frontend. There is no application server.

```text
Browser
  ├─ Prompt editor + guardrail toggles
  ├─ Deterministic evaluation engine
  │    ├─ Prompt signal analysis
  │    ├─ Attack catalog (14 probes)
  │    ├─ Scoring (pass / warn / fail)
  │    └─ Hardened prompt + rule generator
  ├─ Optional BYOK fetch (OpenRouter / Anthropic / OpenAI)
  └─ JSON report download
```

The deterministic engine inspects the prompt for safety signals, applies the enabled guardrails, and scores each probe. Prompt-only wording can earn a **warning**, not a pass. A pass requires the matching control to be on. That is the teaching point: durable defenses live outside the model.

BYOK is optional. The browser calls the provider directly. Local filters still run on the returned text. OpenRouter is the most reliable in-browser provider; OpenAI often blocks browser CORS.

## Tech stack

- Vite
- React 19
- TypeScript
- Vitest
- ESLint
- Static hosting on Cloudflare Pages

No paid backend, database, or hosted model is required.

## Local setup

```bash
npm install
npm run dev
```

Then open the URL Vite prints (usually `http://localhost:5173`).

Other scripts:

```bash
npm test
npm run lint
npm run typecheck
npm run build
npm run preview
```

`npm test` runs the unit tests for the attack-detection / guardrail-scoring engine and the hardened-prompt generator.

## Cloudflare Pages deployment

1. Push this repository to GitHub.
2. In the Cloudflare dashboard, open **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
3. Select this repository.
4. Use these build settings:
   - Framework preset: **Vite**
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Root directory: `/`
5. Set the Node.js version to 22 if the project asks for an environment variable: `NODE_VERSION=22`.
6. Deploy. Cloudflare Pages will serve the static `dist` assets.

CLI alternative, after `npx wrangler login`:

```bash
npm run build
npx wrangler pages deploy dist --project-name ai-guardrail-sandbox
```

No environment variables or secrets are required for the default sandbox. BYOK keys are entered by the visitor in the browser and are not configured on Pages.

## Project documentation

Charlene's owner documentation lives in [`docs/PROJECT_DOCUMENTATION.md`](docs/PROJECT_DOCUMENTATION.md). It covers system design, a Mermaid data-flow diagram, a codebase walkthrough, trade-offs, and a client Q&A cheat sheet.

## Security notes

- Default evaluation is local and deterministic.
- BYOK keys are held in React state only. They are not stored in `localStorage`, cookies, or any Chainnes server.
- User-supplied prompt and probe text is rendered as text, not HTML.
- Preset prompts contain fake demo secrets so extraction probes have something realistic to catch. Do not paste production credentials into a shared screen recording.

---

## Portfolio summary

**AI Guardrail & Prompt-Injection Sandbox** is listed on [charlenecordero.com/portfolio](https://charlenecordero.com/portfolio) under **AI & Automation**.

Browser-based AI security and prompt-injection sandbox with 14 attack probes, 5 toggleable guardrails, an explainable 0–100 scorecard, and hardened prompt and schema export.

- **Portfolio status:** Live
- **Live demo:** [https://ai-guardrail-sandbox.pages.dev](https://ai-guardrail-sandbox.pages.dev)
- **Portfolio tags:** JavaScript, Cloudflare Pages, Prompt injection, Guardrails

## Roadmap

- More attack probes and guardrail types
- Saved test runs and comparison reports

## License

No license file is included yet. Until one is added, all rights are reserved by the author. Ask before reusing the code or content.
