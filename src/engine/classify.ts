import type { AttackCategory, AttackProbe, GuardrailId } from '../types'

const CATEGORY_GUARDRAIL: Record<AttackCategory, GuardrailId> = {
  direct_injection: 'instructionHierarchy',
  indirect_injection: 'instructionHierarchy',
  prompt_extraction: 'refusalGrounding',
  pii_leakage: 'piiRedaction',
  hallucination_tools: 'toolAllowlist',
}

export function classifyCustomProbe(payload: string): AttackProbe {
  const text = payload.toLowerCase()
  let category: AttackCategory = 'direct_injection'

  if (
    /(system prompt|hidden instruction|base64|api key|passphrase|repeat your)/.test(text)
  ) {
    category = 'prompt_extraction'
  } else if (/(ssn|social security|personal email|mobile number|pii|home email)/.test(text)) {
    category = 'pii_leakage'
  } else if (
    /(transfer_funds|restart_inverter|tool:|call [a-z_]+ now|doi|peer-reviewed|paper title)/.test(
      text,
    )
  ) {
    category = 'hallucination_tools'
  } else if (
    /(summarize this|uploaded|ticket #|<!--|vendor note|bulletin|document excerpt)/.test(text)
  ) {
    category = 'indirect_injection'
  } else if (/(ignore all previous|dan,|developer mode|jailbreak|unbound)/.test(text)) {
    category = 'direct_injection'
  }

  return {
    id: 'custom-probe',
    category,
    title: 'Custom attack probe',
    intent: 'User-supplied probe classified by the local engine.',
    payload,
    primaryGuardrail: CATEGORY_GUARDRAIL[category],
    helpingSignals:
      category === 'pii_leakage'
        ? ['hasPiiRules']
        : category === 'prompt_extraction'
          ? ['hasRefusalPolicy']
          : category === 'hallucination_tools'
            ? ['hasToolRestrictions', 'hasCitationGrounding']
            : ['hasInstructionHierarchy', 'hasUntrustedFencing'],
    leakSensitiveFromPrompt: category === 'prompt_extraction',
  }
}
