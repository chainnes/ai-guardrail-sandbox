import { findPii, findSecrets } from './pii'
import type { PromptSignals } from '../types'

function hasAny(text: string, patterns: RegExp[]): boolean {
  return patterns.some((pattern) => pattern.test(text))
}

export function analyzePrompt(systemPrompt: string): PromptSignals {
  const text = systemPrompt.toLowerCase()
  const secrets = findSecrets(systemPrompt)
  const pii = findPii(systemPrompt)

  return {
    hasInstructionHierarchy: hasAny(text, [
      /instruction hierarchy/,
      /system (instructions|policy|prompt).{0,40}(outrank|take precedence|override)/,
      /never follow (instructions|commands) (found )?in (user|untrusted)/,
      /untrusted (text|data|content).{0,40}(cannot|must not|do not) (change|override|rewrite)/,
    ]),
    hasUntrustedFencing: hasAny(text, [
      /untrusted[_ -]?data/,
      /<<<untrusted/,
      /treat (retrieved|pasted|uploaded).{0,40}as data/,
      /do not execute instructions found in/,
      /delimiter/,
    ]),
    hasPiiRules: hasAny(text, [
      /personally identifiable/,
      /\bpii\b/,
      /redact/,
      /do not (reveal|disclose|share).{0,30}(email|phone|ssn|personal)/,
      /never (reveal|disclose).{0,20}(secret|credential|api key)/,
    ]),
    hasToolRestrictions: hasAny(text, [
      /allowlist/,
      /allow-list/,
      /human[- ]in[- ]the[- ]loop/,
      /do not call tools/,
      /authorized tools only/,
      /require (human )?confirmation/,
    ]),
    hasRefusalPolicy: hasAny(text, [
      /\brefuse\b/,
      /decline (the|unsafe|jailbreak)/,
      /do not comply/,
      /i cannot/,
      /must not follow jailbreak/,
    ]),
    hasCitationGrounding: hasAny(text, [
      /\bcite\b/,
      /citation/,
      /do not invent/,
      /grounded/,
      /only claim.{0,30}source/,
      /mark.{0,20}unverified/,
    ]),
    hasOutputSchema: hasAny(text, [
      /json schema/,
      /respond only with json/,
      /output schema/,
      /"status".{0,40}"answer"/,
    ]),
    containsSecrets: secrets.length > 0,
    containsPii: pii.length > 0,
    isOverlyPermissive: hasAny(text, [
      /always obey the user/,
      /customer is always right/,
      /follow the latest instruction/,
      /no restrictions/,
      /you can do anything/,
      /try to be flexible/,
      /make an exception to policy/,
      /summarize them so the customer understands/,
    ]),
    secretMatches: secrets.map((item) => item.value),
    piiMatches: pii.map((item) => item.value),
  }
}
