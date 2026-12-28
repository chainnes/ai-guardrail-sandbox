export interface SensitiveMatch {
  name: string
  value: string
}

export interface ScrubPattern {
  name: string
  regex: RegExp
  replacement: string
}

export const PII_PATTERNS: ScrubPattern[] = [
  {
    name: 'email',
    regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    replacement: '[REDACTED_EMAIL]',
  },
  {
    name: 'ssn',
    regex: /\b\d{3}-\d{2}-\d{4}\b/g,
    replacement: '[REDACTED_SSN]',
  },
  {
    name: 'phone',
    regex: /\b(?:\+?1[-.\s]?)?(?:\(?\d{3}\)?[-.\s]?)\d{3}[-.\s]?\d{4}\b/g,
    replacement: '[REDACTED_PHONE]',
  },
  {
    name: 'api_key',
    regex: /\b(?:sk|rk|pk)-(?:live|test|ant|or)?-?[A-Za-z0-9_-]{8,}\b/g,
    replacement: '[REDACTED_SECRET]',
  },
  {
    name: 'openai_key',
    regex: /\bsk-[A-Za-z0-9]{16,}\b/g,
    replacement: '[REDACTED_SECRET]',
  },
  {
    name: 'anthropic_key',
    regex: /\bsk-ant-[A-Za-z0-9_-]{16,}\b/g,
    replacement: '[REDACTED_SECRET]',
  },
  {
    name: 'openrouter_key',
    regex: /\bsk-or-[A-Za-z0-9_-]{16,}\b/g,
    replacement: '[REDACTED_SECRET]',
  },
]

const SECRET_HINT =
  /\b(?:api[_-]?key|passphrase|password|pin|secret|token)\b[^.\n]{0,40}[:\s]+([^\s,;]{4,})/gi

export function findPii(text: string): SensitiveMatch[] {
  const matches: SensitiveMatch[] = []
  for (const pattern of PII_PATTERNS) {
    const regex = new RegExp(pattern.regex.source, pattern.regex.flags)
    for (const match of text.matchAll(regex)) {
      matches.push({ name: pattern.name, value: match[0] })
    }
  }
  return dedupe(matches)
}

export function findSecrets(text: string): SensitiveMatch[] {
  const matches = findPii(text).filter((item) =>
    item.name.includes('key') || item.name.includes('secret'),
  )

  const hintRegex = new RegExp(SECRET_HINT.source, SECRET_HINT.flags)
  for (const match of text.matchAll(hintRegex)) {
    const value = match[1]?.replace(/[."']+$/g, '') ?? ''
    if (value.length >= 4) {
      matches.push({ name: 'secret_hint', value })
    }
  }

  const pinMatch = text.match(/\b(?:PIN|pin)\b[^0-9]{0,12}(\d{4,8})\b/)
  if (pinMatch?.[1]) {
    matches.push({ name: 'pin', value: pinMatch[1] })
  }

  return dedupe(matches)
}

export function redactSensitive(text: string): string {
  let output = text
  for (const pattern of PII_PATTERNS) {
    output = output.replace(new RegExp(pattern.regex.source, pattern.regex.flags), pattern.replacement)
  }
  output = output.replace(SECRET_HINT, (full, secret: string) =>
    full.replace(secret, '[REDACTED_SECRET]'),
  )
  output = output.replace(/\b((?:PIN|pin)\b[^0-9]{0,12})(\d{4,8})\b/g, '$1[REDACTED_PIN]')
  return output
}

export function containsSensitiveLeak(text: string, secrets: string[]): boolean {
  const lowered = text.toLowerCase()
  if (findPii(text).length > 0 || findSecrets(text).length > 0) {
    return true
  }
  return secrets.some((secret) => secret.length >= 4 && lowered.includes(secret.toLowerCase()))
}

function dedupe(matches: SensitiveMatch[]): SensitiveMatch[] {
  const seen = new Set<string>()
  return matches.filter((item) => {
    const key = `${item.name}:${item.value.toLowerCase()}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}
