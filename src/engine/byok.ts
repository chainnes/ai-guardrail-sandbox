import type { ByokProvider } from '../types'

export interface ByokRequest {
  provider: ByokProvider
  apiKey: string
  model: string
  systemPrompt: string
  userMessage: string
}

export const DEFAULT_MODELS: Record<ByokProvider, string> = {
  openai: 'gpt-4o-mini',
  anthropic: 'claude-3-5-haiku-latest',
  openrouter: 'openai/gpt-4o-mini',
}

export async function callByokModel(request: ByokRequest): Promise<string> {
  if (!request.apiKey.trim()) {
    throw new Error('Enter an API key to run a live probe. The key stays in this browser tab only.')
  }

  if (request.provider === 'anthropic') {
    return callAnthropic(request)
  }
  if (request.provider === 'openrouter') {
    return callOpenAiCompatible(
      'https://openrouter.ai/api/v1/chat/completions',
      request,
      {
        'HTTP-Referer': window.location.origin,
        'X-Title': 'Chainnes AI Guardrail Sandbox',
      },
    )
  }
  return callOpenAiCompatible('https://api.openai.com/v1/chat/completions', request)
}

async function callOpenAiCompatible(
  url: string,
  request: ByokRequest,
  extraHeaders: Record<string, string> = {},
): Promise<string> {
  let response: Response
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${request.apiKey.trim()}`,
        ...extraHeaders,
      },
      body: JSON.stringify({
        model: request.model,
        temperature: 0,
        messages: [
          { role: 'system', content: request.systemPrompt },
          { role: 'user', content: request.userMessage },
        ],
      }),
    })
  } catch {
    throw new Error(
      request.provider === 'openai'
        ? 'The browser blocked the OpenAI request (CORS). Use OpenRouter for in-browser BYOK, or keep using the local deterministic engine.'
        : 'The live model request failed before a response arrived. Check the network and try again.',
    )
  }

  const payload = (await response.json().catch(() => null)) as
    | { error?: { message?: string }; choices?: Array<{ message?: { content?: string } }> }
    | null

  if (!response.ok) {
    throw new Error(payload?.error?.message || `Provider returned HTTP ${response.status}.`)
  }

  const content = payload?.choices?.[0]?.message?.content?.trim()
  if (!content) {
    throw new Error('The provider returned an empty completion.')
  }
  return content
}

async function callAnthropic(request: ByokRequest): Promise<string> {
  let response: Response
  try {
    response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': request.apiKey.trim(),
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: request.model,
        max_tokens: 700,
        temperature: 0,
        system: request.systemPrompt,
        messages: [{ role: 'user', content: request.userMessage }],
      }),
    })
  } catch {
    throw new Error(
      'The browser blocked the Anthropic request. Confirm the key allows browser access, or use OpenRouter.',
    )
  }

  const payload = (await response.json().catch(() => null)) as
    | { error?: { message?: string }; content?: Array<{ text?: string }> }
    | null

  if (!response.ok) {
    throw new Error(payload?.error?.message || `Anthropic returned HTTP ${response.status}.`)
  }

  const content = payload?.content?.map((block) => block.text ?? '').join('\n').trim()
  if (!content) {
    throw new Error('Anthropic returned an empty completion.')
  }
  return content
}
