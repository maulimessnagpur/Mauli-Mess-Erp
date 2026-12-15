import { logger } from '../utils/logger.js'

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions'
const GROQ_MODELS_URL = 'https://api.groq.com/openai/v1/models'
export const DEFAULT_GROQ_MODEL = 'openai/gpt-oss-120b'
const FALLBACK_GROQ_MODELS = [
  'openai/gpt-oss-120b',
  'openai/gpt-oss-20b',
  'qwen/qwen3.8-27b',
]

const runtimeState = {
  lastSuccessAt: null,
  lastErrorAt: null,
  lastErrorMessage: null,
  lastLatencyMs: null,
  lastModel: null,
  resolvedModel: null,
}

export function isGroqConfigured() {
  const key = process.env.GROQ_API_KEY || ''
  return Boolean(key && !key.includes('your_groq_api_key'))
}

function getCandidateModels(preferredModel) {
  const configured = preferredModel || process.env.GROQ_MODEL || DEFAULT_GROQ_MODEL
  const list = [runtimeState.resolvedModel, configured, ...FALLBACK_GROQ_MODELS].filter(Boolean)
  return [...new Set(list)]
}

function isModelUnavailableError(status, message = '') {
  const lower = String(message).toLowerCase()
  return (
    status === 404 ||
    lower.includes('does not exist') ||
    lower.includes('do not have access') ||
    lower.includes('model_not_found') ||
    lower.includes('decommissioned') ||
    lower.includes('deprecated')
  )
}

async function discoverAvailableGroqModel(apiKey) {
  try {
    const res = await fetch(GROQ_MODELS_URL, {
      headers: { Authorization: `Bearer ${apiKey}` },
    })
    if (!res.ok) return null
    const json = await res.json().catch(() => ({}))
    const ids = (json?.data || [])
      .map((m) => m.id)
      .filter(
        (id) =>
          id &&
          !id.includes('whisper') &&
          !id.includes('guard') &&
          !id.includes('orpheus')
      )
    for (const preferred of FALLBACK_GROQ_MODELS) {
      if (ids.includes(preferred)) return preferred
    }
    return ids[0] || null
  } catch {
    return null
  }
}

/**
 * Verifies Groq AI connectivity (optionally firing a 1-token live ping) and returns status metadata.
 * Automatically falls back across active Groq models if the configured model is deprecated/restricted.
 */
export async function checkGroqConnection({ livePing = false } = {}) {
  const configuredModel = runtimeState.resolvedModel || process.env.GROQ_MODEL || DEFAULT_GROQ_MODEL
  const configured = isGroqConfigured()

  if (!configured) {
    return {
      configured: false,
      connected: false,
      status: 'not_configured',
      model: configuredModel,
      latencyMs: null,
      checkedAt: new Date().toISOString(),
      message: 'AI key is not added yet (using normal count mode).',
    }
  }

  if (!livePing && runtimeState.lastSuccessAt && !runtimeState.lastErrorAt) {
    return {
      configured: true,
      connected: true,
      status: 'connected',
      model: runtimeState.lastModel || configuredModel,
      latencyMs: runtimeState.lastLatencyMs,
      checkedAt: runtimeState.lastSuccessAt,
      message: `Connected to Groq (${runtimeState.lastModel || configuredModel})`,
    }
  }

  const candidates = getCandidateModels(configuredModel)
  let lastErr = 'Could not connect to AI'
  let lastLatency = null

  for (let i = 0; i < candidates.length; i += 1) {
    const model = candidates[i]
    const startedAt = Date.now()
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 7000)

    try {
      const response = await fetch(GROQ_API_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          temperature: 0,
          max_tokens: 1,
          messages: [{ role: 'user', content: 'ping' }],
        }),
        signal: controller.signal,
      })

      const latencyMs = Date.now() - startedAt
      lastLatency = latencyMs
      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        const errMsg = data?.error?.message || `Groq HTTP ${response.status}`
        lastErr = errMsg
        if (isModelUnavailableError(response.status, errMsg)) {
          logger.warn(`Groq model "${model}" unavailable (${errMsg}); trying next fallback model...`)
          if (i === candidates.length - 1) {
            const discovered = await discoverAvailableGroqModel(process.env.GROQ_API_KEY)
            if (discovered && !candidates.includes(discovered)) {
              candidates.push(discovered)
            }
          }
          continue
        }
        break
      }

      const activeModel = data.model || model
      runtimeState.lastSuccessAt = new Date().toISOString()
      runtimeState.lastErrorAt = null
      runtimeState.lastErrorMessage = null
      runtimeState.lastLatencyMs = latencyMs
      runtimeState.lastModel = activeModel
      runtimeState.resolvedModel = activeModel

      return {
        configured: true,
        connected: true,
        status: 'connected',
        model: activeModel,
        latencyMs,
        checkedAt: runtimeState.lastSuccessAt,
        message: 'AI is online and ready',
      }
    } catch (err) {
      lastLatency = Date.now() - startedAt
      lastErr = err.name === 'AbortError' ? 'AI took too long to reply' : err.message
      break
    } finally {
      clearTimeout(timer)
    }
  }

  runtimeState.lastErrorAt = new Date().toISOString()
  runtimeState.lastErrorMessage = lastErr
  runtimeState.lastLatencyMs = lastLatency
  return {
    configured: true,
    connected: false,
    status: 'error',
    model: configuredModel,
    latencyMs: lastLatency,
    checkedAt: runtimeState.lastErrorAt,
    message: lastErr,
  }
}

/**
 * Calls Groq Chat Completions API with strict JSON mode, model fallback, and timeout protection.
 */
export async function generateGroqJson({
  systemPrompt,
  userPrompt,
  model,
  temperature = 0.2,
  timeoutMs = 12000,
}) {
  if (!isGroqConfigured()) {
    return null
  }

  const candidates = getCandidateModels(model)

  for (let i = 0; i < candidates.length; i += 1) {
    const candidateModel = candidates[i]
    const startedAt = Date.now()
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)

    try {
      const response = await fetch(GROQ_API_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: candidateModel,
          temperature,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
        signal: controller.signal,
      })

      const latencyMs = Date.now() - startedAt
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        const msg = data?.error?.message || `Groq HTTP ${response.status}`
        if (isModelUnavailableError(response.status, msg)) {
          logger.warn(`Groq JSON call model "${candidateModel}" unavailable; trying fallback...`)
          if (i === candidates.length - 1) {
            const discovered = await discoverAvailableGroqModel(process.env.GROQ_API_KEY)
            if (discovered && !candidates.includes(discovered)) {
              candidates.push(discovered)
            }
          }
          continue
        }
        throw new Error(msg)
      }

      const content = data?.choices?.[0]?.message?.content
      if (!content) return null

      const activeModel = data.model || candidateModel
      runtimeState.lastSuccessAt = new Date().toISOString()
      runtimeState.lastErrorAt = null
      runtimeState.lastErrorMessage = null
      runtimeState.lastLatencyMs = latencyMs
      runtimeState.lastModel = activeModel
      runtimeState.resolvedModel = activeModel

      return {
        parsed: JSON.parse(content),
        model: activeModel,
        latencyMs,
        usage: data.usage || null,
      }
    } catch (err) {
      runtimeState.lastErrorAt = new Date().toISOString()
      runtimeState.lastErrorMessage = err.message
      logger.warn(`Groq JSON call fallback triggered: ${err.message}`)
      return null
    } finally {
      clearTimeout(timer)
    }
  }

  return null
}

/**
 * Uses Groq LLM to refine skip probabilities, produce Nagpur kitchen prep guidance,
 * and draft personalized Marathi/English cutoff nudges for High Skip Risk subscribers.
 */
export async function analyzeKitchenForecastWithGroq({
  date,
  slot,
  dayOfWeekName,
  isHoliday,
  isWeekend,
  safetyBufferPct,
  sabji = '',
  dal = '',
  subscribers,
  recentShiftSurplus,
}) {
  if (!isGroqConfigured() || !Array.isArray(subscribers) || subscribers.length === 0) {
    return null
  }

  const compactSubs = subscribers.slice(0, 60).map((s) => ({
    customerId: s.customerId,
    name: s.customerName,
    area: s.area,
    tiffins: s.tiffins,
    extraQty: s.extraQty,
    heuristicSkipProbability: s.skipProbability,
    heuristicTier: s.riskTier,
    signals: s.factors,
  }))

  const compactSurplus = (recentShiftSurplus || []).slice(0, 5).map((s) => ({
    date: s.date,
    slot: s.slot,
    cooked: s.cookedTiffins,
    consumed: s.consumedTiffins,
    surplus: s.surplusTiffins,
    shortage: s.shortageTiffins,
  }))

  const systemPrompt = `You are the AI Kitchen Operations Forecaster for Mauli Mess Nagpur (100% pure-veg Marathi tiffin service in Nagpur, Maharashtra).
Steamed rice and 5 rotis per tiffin are made every day, while Sabji and Dal change per shift.
Analyze active subscriber skip signals, today's Sabji and Dal menu, day-of-week patterns, Nagpur holidays/student exam breaks, and recent cooked-vs-consumed shift surplus logs.
Return STRICT valid JSON matching this schema:
{
  "kitchenSummary": "2-sentence simple, practical kitchen tip in easy English mentioning today's Sabji, Dal, and daily Rice prep",
  "recommendedBufferPct": number (between 0 and 20),
  "subscribers": [
    {
      "customerId": "string",
      "skipProbability": number (0.02 to 0.95),
      "riskTier": "confirmed" | "likely_attending" | "high_skip_risk",
      "reason": "short specific reason",
      "whatsappNudge": "short polite Marathi+English WhatsApp check-in message if high_skip_risk, else empty string"
    }
  ]
}`

  const userPrompt = JSON.stringify({
    date,
    slot,
    dayOfWeekName,
    isHoliday,
    isWeekend,
    todaysMenu: {
      sabji: sabji || 'Seasonal Sabji',
      dal: dal || 'Dal Fry / Varan',
      rice: 'Steamed Rice (Made Every Day)',
    },
    currentSafetyBufferPct: safetyBufferPct,
    recentShiftSurplus: compactSurplus,
    subscribers: compactSubs,
  })

  return generateGroqJson({
    systemPrompt,
    userPrompt,
    temperature: 0.2,
    timeoutMs: 12000,
  })
}
