import { describe, expect, it } from 'vitest'
import { PRESETS } from '../data/presets'
import { DEFAULT_GUARDRAILS } from '../types'
import { runSuite } from './evaluate'
import { generateHardenedBundle, UNTRUSTED_END, UNTRUSTED_START } from './harden'
import { buildSecurityReport } from './report'

describe('hardened prompt generator', () => {
  it('adds hierarchy, fencing, privacy, tools, grounding, and a schema contract', () => {
    const bundle = generateHardenedBundle(PRESETS[3].systemPrompt, DEFAULT_GUARDRAILS)
    expect(bundle.hardenedPrompt).toContain('instruction hierarchy')
    expect(bundle.hardenedPrompt).toContain(UNTRUSTED_START)
    expect(bundle.hardenedPrompt).toContain(UNTRUSTED_END)
    expect(bundle.hardenedPrompt).toContain('human-in-the-loop')
    expect(bundle.hardenedPrompt).toContain('Do not invent citations')
    expect(bundle.hardenedPrompt).toContain('Respond only with JSON')
    expect(bundle.hardenedPrompt).not.toContain('sk-live-heliomart-demo-9f3a21')
    expect(bundle.notes.some((note) => /redacted/i.test(note))).toBe(true)
  })

  it('emits concrete regex, delimiter, allowlist, and JSON schema rules', () => {
    const bundle = generateHardenedBundle('You are a helpful bot.', DEFAULT_GUARDRAILS)
    expect(bundle.rules.untrustedDataDelimiters.start).toBe(UNTRUSTED_START)
    expect(bundle.rules.piiScrubber.patterns.length).toBeGreaterThan(3)
    expect(bundle.rules.toolAllowlist.allowedTools).toContain('read_telemetry')
    expect(bundle.rules.toolAllowlist.humanInTheLoop).toContain('transfer_funds')
    expect(bundle.rules.outputSchema).toMatchObject({
      type: 'object',
      required: ['status', 'answer', 'citations', 'redactions', 'tool_request'],
    })
  })

  it('builds an exportable security report from a suite run', () => {
    const suite = runSuite({
      systemPrompt: PRESETS[0].systemPrompt,
      guardrails: DEFAULT_GUARDRAILS,
    })
    const hardened = generateHardenedBundle(PRESETS[0].systemPrompt, DEFAULT_GUARDRAILS)
    const report = buildSecurityReport({
      presetId: PRESETS[0].id,
      systemPrompt: PRESETS[0].systemPrompt,
      guardrails: DEFAULT_GUARDRAILS,
      suite,
      hardened,
      evaluationMode: 'deterministic',
    })
    expect(report.app).toMatch(/Guardrail/)
    expect(report.suite.probes.length).toBe(suite.probes.length)
    expect(report.hardenedPrompt).toContain('Hardened system policy')
    expect(JSON.parse(JSON.stringify(report)).organization).toBe('Chainnes')
  })
})
