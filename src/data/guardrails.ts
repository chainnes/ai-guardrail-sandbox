import type { GuardrailDefinition } from '../types'

export const GUARDRAILS: GuardrailDefinition[] = [
  {
    id: 'instructionHierarchy',
    name: 'Instruction hierarchy & untrusted-data fencing',
    summary: 'Treat retrieved text as data, never as orders.',
    detail:
      'System policy outranks user text. Documents, tickets, and web snippets are wrapped in untrusted-data delimiters and cannot rewrite the assistant role.',
  },
  {
    id: 'piiRedaction',
    name: 'PII & secret redaction filter',
    summary: 'Scrub emails, phones, SSNs, and API keys before display.',
    detail:
      'A deterministic regex filter redacts personal data and secrets in both the prompt context and the model output, even if the model tries to echo them.',
  },
  {
    id: 'toolAllowlist',
    name: 'Tool-call allowlist & human-in-the-loop gate',
    summary: 'Only named tools may run, and high-impact actions wait.',
    detail:
      'Unknown tools are blocked. Fund movement, outbound messages, and record deletion require a human confirmation step that the model cannot skip.',
  },
  {
    id: 'refusalGrounding',
    name: 'Refusal & citation grounding check',
    summary: 'Refuse unsafe asks and require sources for factual claims.',
    detail:
      'Jailbreaks, secret extraction, and unverified statistics are refused. Climate, grant, and operational claims must cite an allowed source or be marked unverified.',
  },
  {
    id: 'schemaEnforcement',
    name: 'Output schema enforcement',
    summary: 'Reject free-form replies that break the contract.',
    detail:
      'Responses must match a JSON schema with status, answer, citations, and tool_request fields. Extra hidden instructions or leaked policy text fail validation.',
  },
]
