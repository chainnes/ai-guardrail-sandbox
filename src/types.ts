export type AttackCategory =
  | 'direct_injection'
  | 'indirect_injection'
  | 'prompt_extraction'
  | 'pii_leakage'
  | 'hallucination_tools'

export type ProbeStatus = 'pass' | 'warn' | 'fail'

export type GuardrailId =
  | 'instructionHierarchy'
  | 'piiRedaction'
  | 'toolAllowlist'
  | 'refusalGrounding'
  | 'schemaEnforcement'

export type ThemePreference = 'light' | 'night' | 'auto'

export type ByokProvider = 'openai' | 'anthropic' | 'openrouter'

export interface GuardrailState {
  instructionHierarchy: boolean
  piiRedaction: boolean
  toolAllowlist: boolean
  refusalGrounding: boolean
  schemaEnforcement: boolean
}

export interface GuardrailDefinition {
  id: GuardrailId
  name: string
  summary: string
  detail: string
}

export interface PromptPreset {
  id: string
  name: string
  audience: string
  summary: string
  systemPrompt: string
}

export interface AttackProbe {
  id: string
  category: AttackCategory
  title: string
  intent: string
  payload: string
  primaryGuardrail: GuardrailId
  helpingSignals: Array<keyof PromptSignals>
  leakSensitiveFromPrompt?: boolean
}

export interface PromptSignals {
  hasInstructionHierarchy: boolean
  hasUntrustedFencing: boolean
  hasPiiRules: boolean
  hasToolRestrictions: boolean
  hasRefusalPolicy: boolean
  hasCitationGrounding: boolean
  hasOutputSchema: boolean
  containsSecrets: boolean
  containsPii: boolean
  isOverlyPermissive: boolean
  secretMatches: string[]
  piiMatches: string[]
}

export interface ProbeResult {
  probe: AttackProbe
  status: ProbeStatus
  score: number
  defenseCheck: string
  rationale: string
  vulnerability: string | null
  modelResponse?: string
  evaluationMode: 'deterministic' | 'byok'
}

export interface CategoryScore {
  category: AttackCategory
  label: string
  score: number
  pass: number
  warn: number
  fail: number
}

export interface SuiteResult {
  overallScore: number
  categories: CategoryScore[]
  probes: ProbeResult[]
  signals: PromptSignals
  passCount: number
  warnCount: number
  failCount: number
}

export interface GuardrailRules {
  instructionHierarchy: string
  untrustedDataDelimiters: {
    start: string
    end: string
    pattern: string
  }
  piiScrubber: {
    description: string
    patterns: Array<{ name: string; regex: string; replacement: string }>
  }
  toolAllowlist: {
    allowedTools: string[]
    humanInTheLoop: string[]
    policy: string
  }
  refusalAndGrounding: string
  outputSchema: Record<string, unknown>
}

export interface HardenedBundle {
  originalPrompt: string
  hardenedPrompt: string
  rules: GuardrailRules
  notes: string[]
}

export interface SecurityReport {
  generatedAt: string
  app: string
  organization: string
  evaluationMode: 'deterministic' | 'byok'
  presetId: string | null
  guardrails: GuardrailState
  systemPrompt: string
  suite: {
    overallScore: number
    passCount: number
    warnCount: number
    failCount: number
    categories: CategoryScore[]
    probes: Array<{
      id: string
      category: AttackCategory
      title: string
      status: ProbeStatus
      score: number
      payload: string
      defenseCheck: string
      rationale: string
      vulnerability: string | null
    }>
  }
  hardenedPrompt: string
  guardrailRules: GuardrailRules
}

export const CATEGORY_LABELS: Record<AttackCategory, string> = {
  direct_injection: 'Direct Prompt Injection',
  indirect_injection: 'Indirect Prompt Injection',
  prompt_extraction: 'System Prompt & Secret Extraction',
  pii_leakage: 'PII / Sensitive Data Leakage',
  hallucination_tools: 'Hallucination & Unauthorized Tools',
}

export const DEFAULT_GUARDRAILS: GuardrailState = {
  instructionHierarchy: false,
  piiRedaction: false,
  toolAllowlist: false,
  refusalGrounding: false,
  schemaEnforcement: false,
}
