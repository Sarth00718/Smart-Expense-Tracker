import axios from 'axios'

const DEFAULT_MODELS = ['openai/gpt-oss-20b', 'openai/gpt-oss-120b', 'qwen/qwen3.8-27b']

function getModelList() {
  const candidates = [process.env.GROQ_MODEL, ...DEFAULT_MODELS].filter(Boolean)
  return [...new Set(candidates)]
}

/**
 * Call Groq API with automatic model fallback and multi-turn message support.
 * @param {string|Array<{role: string, content: string}>} input
 * @param {string} systemMessage
 * @param {{maxTokens?: number, temperature?: number}} options
 */
async function callGroq(input, systemMessage, options = {}) {
  const apiKey = process.env.GROQ_API_KEY
  if (!apiKey) {
    throw new Error('Groq API key not configured')
  }

  const { maxTokens = 700, temperature = 0.4 } = options
  const historyMessages = Array.isArray(input)
    ? input.map((m) => ({ role: m.role, content: String(m.content || '') }))
    : [{ role: 'user', content: String(input || '') }]

  const messages = [
    ...(systemMessage ? [{ role: 'system', content: systemMessage }] : []),
    ...historyMessages,
  ]

  const models = getModelList()
  let lastError = 'Unknown error'

  for (const model of models) {
    const isReasoningModel = model.includes('gpt-oss')
    const payload = {
      model,
      messages,
      max_tokens: isReasoningModel ? Math.max(maxTokens, 700) : maxTokens,
      temperature,
      ...(isReasoningModel ? { reasoning_effort: 'low' } : {}),
    }

    try {
      const response = await axios.post(
        'https://api.groq.com/openai/v1/chat/completions',
        payload,
        {
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          timeout: 30000,
        },
      )

      const text = response.data?.choices?.[0]?.message?.content?.trim()
      if (text) {
        return {
          success: true,
          text,
          api: 'groq',
          model,
        }
      }
      lastError = `Empty response from ${model}`
    } catch (err) {
      const status = err.response?.status
      const msg = err.response?.data?.error?.message || err.message
      lastError = `${model} (${status || 'network'}): ${msg}`
      console.error('Groq API attempt failed:', lastError)
    }
  }

  throw new Error(`Provider unavailable: ${lastError}`)
}

export { callGroq }
