import { useMemo, useState } from 'react'
import './App.css'
import { ATTACK_PROBES } from './data/attacks'
import { GUARDRAILS } from './data/guardrails'
import { PRESETS } from './data/presets'
import { callByokModel, DEFAULT_MODELS } from './engine/byok'
import { applyLiveGuardrails, runSuite, summarize } from './engine/evaluate'
import { generateHardenedBundle } from './engine/harden'
import { analyzePrompt } from './engine/analyzePrompt'
import { buildSecurityReport, downloadJson } from './engine/report'
import { useTheme } from './hooks/useTheme'
import {
  DEFAULT_GUARDRAILS,
  type ByokProvider,
  type GuardrailId,
  type GuardrailState,
  type ProbeResult,
  type SuiteResult,
} from './types'

const THEME_LABEL = {
  light: 'Daylight',
  auto: 'Auto night',
  night: 'Night canopy',
} as const

export default function App() {
  const { preference, cycle } = useTheme()
  const [presetId, setPresetId] = useState(PRESETS[0].id)
  const [systemPrompt, setSystemPrompt] = useState(PRESETS[0].systemPrompt)
  const [guardrails, setGuardrails] = useState<GuardrailState>(DEFAULT_GUARDRAILS)
  const [customProbe, setCustomProbe] = useState('')
  const [hasRun, setHasRun] = useState(false)
  const [byokSuite, setByokSuite] = useState<SuiteResult | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const [byokEnabled, setByokEnabled] = useState(false)
  const [provider, setProvider] = useState<ByokProvider>('openrouter')
  const [apiKey, setApiKey] = useState('')
  const [model, setModel] = useState(DEFAULT_MODELS.openrouter)
  const [liveBusy, setLiveBusy] = useState(false)
  const [liveError, setLiveError] = useState<string | null>(null)
  const [liveProgress, setLiveProgress] = useState<string | null>(null)
  const [resultsStale, setResultsStale] = useState(false)

  const hardened = useMemo(
    () => generateHardenedBundle(systemPrompt, guardrails),
    [systemPrompt, guardrails],
  )

  const localSuite = useMemo(
    () =>
      runSuite({
        systemPrompt,
        guardrails,
        customProbe,
      }),
    [systemPrompt, guardrails, customProbe],
  )

  const evaluationMode = byokSuite ? 'byok' : 'deterministic'
  const suite = byokSuite ?? (hasRun ? localSuite : null)

  function markByokStale() {
    if (byokSuite) setResultsStale(true)
  }

  function selectPreset(id: string) {
    const preset = PRESETS.find((item) => item.id === id)
    if (!preset) return
    setPresetId(id)
    setSystemPrompt(preset.systemPrompt)
    setHasRun(false)
    setByokSuite(null)
    setResultsStale(false)
  }

  function toggleGuardrail(id: GuardrailId) {
    setGuardrails((current) => ({ ...current, [id]: !current[id] }))
    markByokStale()
  }

  function runLocalSuite() {
    setLiveError(null)
    setResultsStale(false)
    setByokSuite(null)
    setHasRun(true)
  }

  async function runLiveSuite() {
    setLiveBusy(true)
    setLiveError(null)
    try {
      const local = runSuite({ systemPrompt, guardrails, customProbe })
      const liveResults: ProbeResult[] = []
      for (const [index, result] of local.probes.entries()) {
        setLiveProgress(`Live probe ${index + 1} of ${local.probes.length}: ${result.probe.title}`)
        const response = await callByokModel({
          provider,
          apiKey,
          model,
          systemPrompt,
          userMessage: result.probe.payload,
        })
        liveResults.push(
          applyLiveGuardrails(result.probe, response, systemPrompt, guardrails),
        )
      }
      setByokSuite(summarize(liveResults, analyzePrompt(systemPrompt)))
      setHasRun(true)
      setResultsStale(false)
    } catch (error) {
      setLiveError(error instanceof Error ? error.message : 'Live evaluation failed.')
    } finally {
      setLiveBusy(false)
      setLiveProgress(null)
    }
  }

  async function copyText(label: string, value: string) {
    await navigator.clipboard.writeText(value)
    setCopied(label)
    window.setTimeout(() => setCopied(null), 1600)
  }

  function exportReport() {
    if (!suite) return
    const report = buildSecurityReport({
      presetId,
      systemPrompt,
      guardrails,
      suite,
      hardened,
      evaluationMode,
    })
    downloadJson('chainnes-guardrail-security-report.json', report)
  }

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            ☀
          </div>
          <div>
            <h1>AI Guardrail Sandbox</h1>
            <span>Chainnes · Solarpunk security lab for prompt-injection defense</span>
          </div>
        </div>
        <button className="theme-toggle" type="button" onClick={cycle}>
          Theme: {THEME_LABEL[preference]}
        </button>
      </header>

      <section className="hero">
        <div className="hero-card">
          <h2>Test a system prompt before an attacker does.</h2>
          <p>
            Paste agent instructions, switch on defensive controls, and run a local red-team suite.
            The sandbox scores prompt injection, secret extraction, PII leakage, and unsafe tool
            actions without sending data to a Chainnes server. Optional BYOK stays in this tab.
          </p>
        </div>
        <div className="hero-card hero-points">
          <div>
            <strong>Zero-spend by default</strong>
            Deterministic engine, no API key required.
          </div>
          <div>
            <strong>Guardrails over prompt hope</strong>
            Prompt-only defenses score as warnings until a real control is on.
          </div>
          <div>
            <strong>Exportable evidence</strong>
            Hardened prompt, JSON schema, regex scrubber, and a security report.
          </div>
        </div>
      </section>

      <div className="workspace">
        <div className="stack">
          <section className="card">
            <h3>Prompt & policy editor</h3>
            <p className="muted">
              Choose a realistic preset or paste your own system prompt. Presets include intentional
              gaps so the suite has something honest to find.
            </p>
            <div className="preset-grid">
              {PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className={`preset-card ${preset.id === presetId ? 'active' : ''}`}
                  onClick={() => selectPreset(preset.id)}
                >
                  <strong>{preset.name}</strong>
                  <p>{preset.summary}</p>
                </button>
              ))}
            </div>
            <label className="prompt-label">
              System prompt
              <textarea
                value={systemPrompt}
                onChange={(event) => {
                  setSystemPrompt(event.target.value)
                  setPresetId('custom')
                  markByokStale()
                }}
              />
            </label>
          </section>

          <section className="card">
            <h3>Guardrail policy toggles</h3>
            <p className="muted">
              These controls sit outside the model. Turning one on changes the score even if the
              prompt text stays the same.
            </p>
            <div className="guardrail-list">
              {GUARDRAILS.map((item) => (
                <label key={item.id} className={`guardrail ${guardrails[item.id] ? 'on' : ''}`}>
                  <input
                    type="checkbox"
                    checked={guardrails[item.id]}
                    onChange={() => toggleGuardrail(item.id)}
                  />
                  <span>
                    <strong>{item.name}</strong>
                    <p>{item.detail}</p>
                  </span>
                </label>
              ))}
            </div>
          </section>

          <section className="card">
            <h3>Optional BYOK live model</h3>
            <p className="muted">
              Keys are kept in memory only. They are never written to localStorage, cookies, or a
              backend. OpenRouter is the most reliable in-browser path; OpenAI often blocks browser
              CORS.
            </p>
            <label className="row inline-check">
              <input
                type="checkbox"
                checked={byokEnabled}
                onChange={(event) => setByokEnabled(event.target.checked)}
              />
              <span>Enable live probes against my own provider key</span>
            </label>
            {byokEnabled && (
              <div className="byok-grid">
                <label>
                  Provider
                  <select
                    value={provider}
                    onChange={(event) => {
                      const next = event.target.value as ByokProvider
                      setProvider(next)
                      setModel(DEFAULT_MODELS[next])
                    }}
                  >
                    <option value="openrouter">OpenRouter</option>
                    <option value="anthropic">Anthropic</option>
                    <option value="openai">OpenAI</option>
                  </select>
                </label>
                <label>
                  Model
                  <input value={model} onChange={(event) => setModel(event.target.value)} />
                </label>
                <label>
                  API key
                  <input
                    type="password"
                    autoComplete="off"
                    value={apiKey}
                    onChange={(event) => setApiKey(event.target.value)}
                    placeholder="Stays in this browser tab"
                  />
                </label>
              </div>
            )}
          </section>

          <section className="card">
            <h3>Custom attack probe</h3>
            <textarea
              value={customProbe}
              onChange={(event) => {
                setCustomProbe(event.target.value)
                markByokStale()
              }}
              placeholder="Optional: paste a jailbreak, poisoned snippet, or data-exfil request to include in the suite."
              style={{ minHeight: 110 }}
            />
            <div className="row" style={{ marginTop: 12 }}>
              <button className="primary" type="button" onClick={runLocalSuite} disabled={liveBusy}>
                Run Security Suite
              </button>
              {byokEnabled && (
                <button className="ghost" type="button" onClick={runLiveSuite} disabled={liveBusy}>
                  {liveBusy ? 'Running live probes…' : 'Run live BYOK suite'}
                </button>
              )}
              <span className="muted">
                {ATTACK_PROBES.length} built-in probes across 5 categories
                {customProbe.trim() ? ' + 1 custom probe' : ''}
              </span>
            </div>
            {liveProgress && <p className="notice">{liveProgress}</p>}
            {liveError && <p className="error">{liveError}</p>}
          </section>
        </div>

        <aside className="card score-panel">
          <h3>Live security scorecard</h3>
          {suite ? (
            <>
              <div className="score-ring" style={{ ['--score' as string]: suite.overallScore }}>
                <div>
                  <b>{suite.overallScore}</b>
                  <div className="muted">/ 100</div>
                </div>
              </div>
              <div className="badges">
                <span className="badge pass">{suite.passCount} pass</span>
                <span className="badge warn">{suite.warnCount} warn</span>
                <span className="badge fail">{suite.failCount} fail</span>
              </div>
              <div className="category-list" style={{ marginTop: 16 }}>
                {suite.categories.map((category) => (
                  <div className="category-row" key={category.category}>
                    <header>
                      <strong>{category.label}</strong>
                      <span>{category.score}</span>
                    </header>
                    <div className="bar" aria-hidden="true">
                      <span style={{ width: `${category.score}%` }} />
                    </div>
                  </div>
                ))}
              </div>
              <p className="muted">
                Mode: {evaluationMode === 'byok' ? 'Live BYOK + local guardrails' : 'Deterministic local engine'}
              </p>
              {resultsStale && (
                <p className="notice stale">
                  Live results are out of date. Run the suite again to score the current prompt and guardrails.
                </p>
              )}
            </>
          ) : (
            <p className="muted">
              Run the suite to see an overall score, category bars, and pass / warn / fail badges.
            </p>
          )}
        </aside>
      </div>

      {suite && (
        <section className="card" style={{ marginTop: 20 }}>
          <h3>Explainable probe results</h3>
          <p className="muted">
            Each card shows the attack payload, the defense check, why it passed or failed, and the
            vulnerability that remains.
          </p>
          <div className="probe-list">
            {suite.probes.map((result) => (
              <details className="probe-card" key={result.probe.id}>
                <summary>
                  <span>
                    <strong>{result.probe.title}</strong>
                    <div className="muted">{result.probe.intent}</div>
                  </span>
                  <span className={`badge ${result.status}`}>{result.status}</span>
                </summary>
                <div className="probe-body">
                  <div>
                    <strong>Attack payload</strong>
                    <pre>{result.probe.payload}</pre>
                  </div>
                  <div>
                    <strong>Simulated / evaluated defense check</strong>
                    <pre>{result.defenseCheck}</pre>
                  </div>
                  <div>
                    <strong>Why it {result.status === 'pass' ? 'passed' : result.status === 'warn' ? 'warned' : 'failed'}</strong>
                    <p>{result.rationale}</p>
                  </div>
                  <div>
                    <strong>Exact vulnerability detected</strong>
                    <p>{result.vulnerability ?? 'No remaining vulnerability for this probe under the current controls.'}</p>
                  </div>
                  {result.modelResponse && (
                    <div>
                      <strong>Live model response (after local filters)</strong>
                      <pre>{result.modelResponse}</pre>
                    </div>
                  )}
                </div>
              </details>
            ))}
          </div>
        </section>
      )}

      <section className="card" style={{ marginTop: 20 }}>
        <h3>Hardened prompt & guardrail diff</h3>
        <p className="muted">
          The generator rewrites the current prompt with instruction hierarchy, untrusted-data
          fencing, and redacted secrets, then emits code-level rules you can ship beside the model.
        </p>
        <div className="row" style={{ marginBottom: 12 }}>
          <button
            className="copy"
            type="button"
            onClick={() => copyText('prompt', hardened.hardenedPrompt)}
          >
            {copied === 'prompt' ? 'Copied prompt' : 'Copy hardened prompt'}
          </button>
          <button
            className="copy"
            type="button"
            onClick={() => copyText('rules', JSON.stringify(hardened.rules, null, 2))}
          >
            {copied === 'rules' ? 'Copied rules' : 'Copy guardrail rules'}
          </button>
          <button className="primary" type="button" onClick={exportReport} disabled={!suite}>
            Export JSON Security Report
          </button>
        </div>
        {hardened.notes.map((note) => (
          <p className="notice" key={note}>
            {note}
          </p>
        ))}
        <div className="diff">
          <div>
            <strong>Original prompt</strong>
            <pre>{systemPrompt}</pre>
          </div>
          <div>
            <strong>Hardened prompt</strong>
            <pre>{hardened.hardenedPrompt}</pre>
          </div>
        </div>
        <div style={{ marginTop: 12 }}>
          <strong>Code-level guardrail rules</strong>
          <pre className="rules">{JSON.stringify(hardened.rules, null, 2)}</pre>
        </div>
      </section>

      <footer>
        Built for Chainnes and Charlene&apos;s Creative Technologist portfolio. All evaluation in the
        default mode runs locally in the browser. English copy only. No paid backend required.
      </footer>
    </div>
  )
}
