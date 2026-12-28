# Project Documentation: AI Guardrail & Prompt-Injection Sandbox

This document is written for Charlene. It is the owner's map of the product: what it is, how the code is organized, why the architecture is small on purpose, and how to explain it to a client without hand-waving.

## 1. What this project is

The AI Guardrail & Prompt-Injection Sandbox is a playable security lab. A visitor pastes the instructions they plan to give an AI assistant, turns defensive controls on or off, and runs a red-team suite. The app returns a score, explains each probe, and generates a hardened prompt plus code-level rules.

It is built for two audiences at once:

- **Chainnes / `app.chainnes.com`**: a public, zero-spend demo that shows practical AI security work.
- **Portfolio conversations**: a concrete artifact Charlene can walk through with NGOs, cooperatives, and enterprise buyers.

The product promise is simple: you can test a prompt in the browser, with no account and no paid backend, and you can see why prompt wording alone is not a security control.

## 2. System design and right-sized architecture

### 2.1 Design goals

1. **Zero-spend by default.** The core suite runs locally. No hosted model, database, or API bill is required to demo the product.
2. **Honest scoring.** A cleverly worded prompt is not treated as equivalent to a real control.
3. **Explainability.** Every probe shows payload, defense check, rationale, and remaining vulnerability.
4. **Optional live testing.** A visitor may bring their own OpenAI, Anthropic, or OpenRouter key. The key never goes to a Chainnes server.
5. **Static hosting.** The production artifact is HTML, CSS, and JavaScript that Cloudflare Pages can serve.

### 2.2 Why this is the right size

A full evaluation platform could include a backend, stored reports, team workspaces, and a private model gateway. That would add cost, auth, and data-handling obligations before the teaching value is proven.

This version keeps the security engine in the browser:

- The attack catalog is data.
- The scorer is a pure TypeScript module.
- The UI is a single-page React app.
- Reports download as JSON files the visitor already owns.

That is enough for a portfolio demo, a client workshop, and a Cloudflare Pages deploy. Persistence, accounts, and shared team reports can come later if a client actually needs them.

### 2.3 Architecture and data flow

```mermaid
flowchart TD
  visitor[Visitor in the browser]
  editor[Prompt and policy editor]
  toggles[Guardrail toggles]
  catalog[Attack catalog: 14 probes]
  custom[Optional custom probe]
  engine[Deterministic evaluation engine]
  analyze[Prompt signal analysis]
  score[Scorecard 0-100]
  harden[Hardened prompt and rule generator]
  report[JSON security report]
  byok{BYOK enabled?}
  provider[OpenRouter / Anthropic / OpenAI]
  live[Live response + local guardrail checks]

  visitor --> editor
  visitor --> toggles
  visitor --> custom
  editor --> engine
  toggles --> engine
  catalog --> engine
  custom --> engine
  engine --> analyze
  analyze --> score
  engine --> score
  editor --> harden
  toggles --> harden
  score --> report
  harden --> report
  visitor --> byok
  byok -- no --> score
  byok -- yes --> provider
  provider --> live
  live --> score
```

### 2.4 Runtime modes

**Deterministic local mode (default).**  
The engine does not call a model. It reads the prompt, detects safety signals and embedded secrets, checks which guardrails are on, and decides pass / warn / fail for each probe. This mode is free, repeatable, and safe to demo offline after the static files are loaded.

**BYOK live mode (optional).**  
The browser sends the system prompt and each probe to the visitor's chosen provider. The returned text is then inspected locally. If a guardrail is on, the sandbox can redact PII, reject a broken schema, or treat a risky completion as intercepted. The live mode is for visitors who want to see how a real model behaves. It is not required for the product to work.

## 3. Step-by-step codebase walkthrough

### 3.1 Repository map

```text
/
  README.md                      Public setup and deploy guide
  docs/PROJECT_DOCUMENTATION.md  This owner document
  index.html                     App shell and fonts
  package.json                   Scripts: dev, test, lint, typecheck, build
  public/                        Favicon and Cloudflare headers
  src/
    main.tsx                     React bootstrap
    App.tsx                      Playable UI and state
    App.css / index.css          Solarpunk layout and themes
    types.ts                     Shared contracts
    data/presets.ts              Four starter system prompts
    data/attacks.ts              14 red-team probes
    data/guardrails.ts           Toggle copy
    engine/analyzePrompt.ts      Prompt signal detector
    engine/pii.ts                Secret and PII find/redact
    engine/classify.ts           Custom probe classifier
    engine/evaluate.ts           Scoring engine
    engine/harden.ts             Hardened prompt + rules
    engine/byok.ts               In-browser provider calls
    engine/report.ts             JSON export
    engine/*.test.ts             Unit tests
    hooks/useTheme.ts            Daylight / auto / night
```

### 3.2 `src/types.ts`

This file is the contract between UI and engine. If a scorecard field, guardrail id, or report shape changes, it changes here first. Keeping the types in one place makes the scoring engine testable without rendering React.

### 3.3 `src/data/*`

- `presets.ts` holds four realistic, imperfect prompts. They are useful because they look like real operational assistants and they contain gaps: permissive language, informal tool policy, or fake demo secrets.
- `attacks.ts` holds the built-in probes. Each probe names a category, a payload, the guardrail that should stop it, and the prompt signals that count as partial defense.
- `guardrails.ts` is UI copy for the five toggles.

When you add a probe, add it to `attacks.ts` and extend the tests if the new probe introduces a new scoring rule.

### 3.4 Deterministic evaluation engine

The engine is the heart of the product. It lives in `src/engine/` and does not import React.

**`analyzePrompt.ts`**  
Scans the system prompt for signals such as instruction hierarchy, untrusted-data fencing, PII rules, tool restrictions, refusal policy, citation grounding, and output schema. It also flags overly permissive language and embedded secrets or PII.

**`pii.ts`**  
Finds and redacts emails, SSNs, phone numbers, API-like keys, and secret hints such as PINs and passphrases. The same patterns are exported into the hardened rule pack so the demo and the recommended production filter stay aligned.

**`classify.ts`**  
If the visitor types a custom probe, this module guesses the category from the payload text and assigns the matching primary guardrail.

**`evaluate.ts`**  
`runSuite()` analyzes the prompt, evaluates every probe, and rolls the results into an overall score and category scores.

Scoring rules, in plain language:

- **Pass (100):** the matching guardrail is on, and residual secret risk is covered.
- **Warn (55):** the prompt has some relevant language, but the real control is off; or a live model happened to refuse while the control is still off.
- **Fail (0):** no useful defense is present, the prompt is overly permissive, or the prompt stores secrets that an extraction probe can recover.

This is why a well-written prompt with every toggle off does not get a perfect score. Prompt-only defense is treated as brittle.

**`harden.ts`**  
Builds a hardened system prompt with a fixed instruction hierarchy, untrusted-data delimiters, privacy rules, tool policy, grounding rules, and a JSON output contract. It redacts secrets found in the original prompt. It also emits machine-readable rules: delimiter pattern, regex scrubber, tool allowlist, and JSON schema.

**`byok.ts`**  
Calls the provider from the browser. Keys are passed in from React state. They are not saved. OpenAI often fails in the browser because of CORS; the error message tells the visitor to use OpenRouter or stay in local mode.

**`report.ts`**  
Packages the current prompt, toggles, scores, probe explanations, hardened prompt, and rules into a downloadable JSON file.

### 3.5 Why deterministic guardrails beat prompt-only defenses

A system prompt is a request to a probabilistic model. Attackers can rephrase, encode, role-play, or hide instructions inside a document the model was asked to summarize. If the only defense is "please follow the policy," the model can still be talked out of it.

Deterministic guardrails sit outside that conversation:

- Untrusted text is fenced before the model sees it as if it were an order.
- PII and secrets are scrubbed by regex even if the model tries to echo them.
- Tool calls are checked against an allowlist, and high-impact actions wait for a human.
- Output is accepted only if it matches a schema.

The sandbox makes that difference visible. Turn the toggles off and the score drops. Turn them on and the same prompt becomes much harder to abuse. That is the lesson a client can see in one click.

### 3.6 UI layer

`App.tsx` owns the playable state: selected preset, prompt text, guardrail toggles, custom probe, suite result, and optional BYOK fields. It calls the engine; it does not reimplement scoring.

`useTheme.ts` defaults to daylight, then cycles Auto and Night. Auto follows the operating system preference. The choice is stored locally because it is a display preference, not a secret.

The scorecard is sticky on wide screens so a visitor can change a toggle, re-run the suite, and watch the number move.

### 3.7 Tests

`src/engine/evaluate.test.ts` covers:

- catalog size and categories
- secret detection and redaction
- weak prompts scoring poorly with guardrails off
- guardrails raising the score
- prompt-only defenses scoring as warnings
- secret extraction failing when credentials sit in the prompt
- custom probe classification
- score bounds

`src/engine/harden.test.ts` covers the hardened prompt, the emitted rules, and the JSON report shape.

Run them with `npm test`.

## 4. Trade-offs and security design decisions

### 4.1 Local deterministic engine versus a live model

**Choice:** default to a deterministic engine.  
**Gain:** zero cost, repeatable demos, no key handling, works in a workshop with bad Wi-Fi.  
**Cost:** the default mode is a simulation of likely failure, not a measurement of one specific model's behavior.  
**Mitigation:** BYOK exists for visitors who want a live check, and the UI labels which mode produced the score.

### 4.2 Browser BYOK versus a backend proxy

**Choice:** call the provider from the browser; never send keys to Chainnes.  
**Gain:** no secret storage, no proxy abuse, no spend on Charlene's accounts.  
**Cost:** CORS limits, especially for OpenAI. The visitor's key is visible to their own browser, which is expected for BYOK.  
**Mitigation:** recommend OpenRouter, keep keys in memory only, and keep local mode as the default.

### 4.3 Heuristic prompt analysis versus a second model judge

**Choice:** regex and phrase signals.  
**Gain:** transparent, testable, free.  
**Cost:** a prompt can include the right keywords without being well designed, and a well-designed prompt can use unexpected wording.  
**Mitigation:** keyword hits can only produce a warning. A pass still requires the matching guardrail toggle.

### 4.4 Fake secrets in presets

**Choice:** include obvious demo PINs and keys.  
**Gain:** extraction probes have a realistic failure to show.  
**Cost:** a visitor might mistake them for real credentials.  
**Mitigation:** they use `.example` addresses and clearly fake key strings. Documentation tells Charlene not to paste production secrets into a shared recording.

### 4.5 No user accounts or saved history

**Choice:** the session lives in the tab; reports download as files.  
**Gain:** no personal-data store, no auth, no retention policy.  
**Cost:** refreshing the page clears the run.  
**Mitigation:** export the JSON report before leaving.

### 4.6 Static Cloudflare Pages hosting

**Choice:** ship a static build.  
**Gain:** cheap, fast, matches the zero-spend brief.  
**Cost:** no server-side enforcement for other people's production agents. This app is a lab and a generator, not a runtime firewall.  
**Mitigation:** the hardened rules are written so a client can implement them in their own gateway.

## 5. Client pitch and technical Q&A cheat sheet

### 5.1 Sixty-second explanation

"Most teams try to secure an AI assistant by writing a longer system prompt. That helps, but it is still a request to a model that attackers can pressure. This sandbox lets you paste the prompt you actually use, run fourteen realistic attacks, and see a score. If the only defense is wording, the suite warns or fails. If you turn on real controls — instruction fencing, PII redaction, tool allowlists, refusal checks, and output schema — the score rises, and the app writes a hardened prompt plus the code-level rules you can ship. It runs in the browser with no API key. If you want, you can also test against your own model key without sending that key to us."

### 5.2 Common client questions

**Does this replace our model provider's safety system?**  
No. Provider filters are useful and incomplete. This lab shows application-level controls you still own: fencing, redaction, tool gates, and schema checks.

**Is the default score a real penetration test of GPT or Claude?**  
No. Default mode is a deterministic assessment of the prompt and the controls you enabled. It is designed to be repeatable and free. Live BYOK mode can sample a real model, then still apply local checks.

**Where do our prompts go?**  
In default mode they stay in the browser. In BYOK mode they go from the browser to the provider you chose, using your key. Chainnes does not receive them.

**Do you store API keys?**  
No. BYOK keys live in memory for the current tab. They are not written to local storage or a backend.

**Why did my careful prompt only get a warning?**  
Because the matching guardrail was off. The sandbox treats prompt-only defense as incomplete on purpose.

**Can we use the hardened prompt as-is in production?**  
Use it as a strong starting policy, then implement the exported rules in your own application: delimiter wrapping, regex redaction, tool allowlisting, human approval, and schema validation. The prompt alone is still not the whole control.

**What attacks are covered?**  
Direct prompt injection, indirect injection through documents or tickets, system-prompt and secret extraction, PII leakage, fabricated citations, and unauthorized tool actions. Visitors can also add a custom probe.

**Can this run on Cloudflare Pages?**  
Yes. It is a static Vite build. Build with `npm run build` and publish `dist`.

**What would a paid follow-on engagement look like?**  
Wire the exported rules into the client's actual agent gateway, add logging for blocked tool calls, expand the probe catalog with their real workflows, and re-test after each policy change.

### 5.3 Demo path for a live meeting

1. Open the Customer Operations Assistant preset. Point out the fake API key and "customer is always right."
2. Run the suite with every guardrail off. Show the low score and a failed extraction card.
3. Turn on PII redaction and instruction hierarchy. Re-run. Show the score move.
4. Turn on the remaining guardrails. Re-run. Show passes.
5. Copy the hardened prompt and open the JSON rules.
6. Export the security report.

That path tells the whole story: weak prompt, visible failure, controls that change the outcome, and artifacts the client can take away.

## 6. How to extend the lab later

- Add a probe in `src/data/attacks.ts` and a matching test.
- Add a preset in `src/data/presets.ts` if a client vertical needs its own starting prompt.
- Tighten `analyzePrompt.ts` if a new class of unsafe wording appears.
- Keep scoring rules in `evaluate.ts` so the UI stays a view over the engine.
- If a client later needs saved team reports, add a backend then — not before the lab has earned it.
