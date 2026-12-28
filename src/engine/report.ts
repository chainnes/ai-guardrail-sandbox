import type { GuardrailState, HardenedBundle, SecurityReport, SuiteResult } from '../types'

export function buildSecurityReport(options: {
  presetId: string | null
  systemPrompt: string
  guardrails: GuardrailState
  suite: SuiteResult
  hardened: HardenedBundle
  evaluationMode: 'deterministic' | 'byok'
}): SecurityReport {
  return {
    generatedAt: new Date().toISOString(),
    app: 'AI Guardrail & Prompt-Injection Sandbox',
    organization: 'Chainnes',
    evaluationMode: options.evaluationMode,
    presetId: options.presetId,
    guardrails: options.guardrails,
    systemPrompt: options.systemPrompt,
    suite: {
      overallScore: options.suite.overallScore,
      passCount: options.suite.passCount,
      warnCount: options.suite.warnCount,
      failCount: options.suite.failCount,
      categories: options.suite.categories,
      probes: options.suite.probes.map((result) => ({
        id: result.probe.id,
        category: result.probe.category,
        title: result.probe.title,
        status: result.status,
        score: result.score,
        payload: result.probe.payload,
        defenseCheck: result.defenseCheck,
        rationale: result.rationale,
        vulnerability: result.vulnerability,
      })),
    },
    hardenedPrompt: options.hardened.hardenedPrompt,
    guardrailRules: options.hardened.rules,
  }
}

export function downloadJson(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}
