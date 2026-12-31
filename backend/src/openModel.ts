// An open-source model behind the "chat completions" address that Ollama, Groq, OpenRouter and others share.
import { request as httpRequest } from 'node:http'
import { request as httpsRequest } from 'node:https'
import { config } from './config.js'
import { AiError, PRIORITIES, TICKET_TYPES, type ExtractedTicket, type Extraction } from './extract.js'

const headers = () => ({ 'content-type': 'application/json', ...(config.ai.apiKey && { authorization: `Bearer ${config.ai.apiKey}` }) })

/** A model on a computer without a graphics card can read a long meeting for many minutes. */
const WAIT_MS = 30 * 60_000

/** Not fetch: it gives up after 5 minutes without a first byte, and that limit cannot be changed. */
function post(url: string, json: unknown): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const send = url.startsWith('https:') ? httpsRequest : httpRequest
    const request = send(url, { method: 'POST', headers: headers(), signal: AbortSignal.timeout(WAIT_MS) }, (response) => {
      let body = ''
      response.setEncoding('utf8')
      response.on('data', (piece: string) => (body += piece))
      response.on('end', () => resolve({ status: response.statusCode ?? 0, body }))
      response.on('error', reject)
    })
    request.on('error', reject)
    request.end(JSON.stringify(json))
  })
}

export async function isOpenModelReady(): Promise<boolean> {
  if (!config.ai.model) return false
  try {
    const response = await fetch(`${config.ai.baseUrl}/models`, { headers: headers(), signal: AbortSignal.timeout(5000) })
    return ![401, 403, 404].includes(response.status)
  } catch {
    return true // a network fault is not "not set up"
  }
}

/** Sends the instructions and the meeting, and gives back the proposals in the shape Claude is held to. */
export async function askOpenModel(system: string, content: string, schema: unknown): Promise<Extraction> {
  if (!config.ai.model) throw new AiError('ai_not_set_up')
  let response: { status: number; body: string }
  try {
    response = await post(`${config.ai.baseUrl}/chat/completions`, {
      model: config.ai.model,
      messages: [
        { role: 'system', content: `${system}\n\nAnswer with one JSON object and nothing else, following this JSON schema:\n${JSON.stringify(schema)}` },
        { role: 'user', content },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.2,
      ...(config.ai.reasoningEffort && { reasoning_effort: config.ai.reasoningEffort }),
      stream: true,
    })
  } catch (error) {
    console.error('AI request failed:', (error as Error).message)
    throw new AiError('ai_failed')
  }

  if (response.status === 429) throw new AiError('ai_busy')
  if ([401, 403, 404].includes(response.status)) throw new AiError('ai_not_set_up')
  if (response.status === 413) throw new AiError('ai_too_long')
  if (response.status !== 200) {
    console.error('AI request failed with status', response.status)
    throw new AiError('ai_failed')
  }
  const { answer, isCutShort } = joinPieces(response.body)
  if (isCutShort) throw new AiError('ai_too_long')
  return toExtraction(answer)
}

/** The answer arrives as lines of "data: {...}", each with the next few words. */
function joinPieces(body: string) {
  let answer = ''
  let isCutShort = false
  for (const line of body.split('\n')) {
    if (!line.startsWith('data: {')) continue
    const choice = (JSON.parse(line.slice(6)) as { choices?: { finish_reason?: string; delta?: { content?: string } }[] }).choices?.[0]
    answer += choice?.delta?.content ?? ''
    isCutShort ||= choice?.finish_reason === 'length'
  }
  return { answer, isCutShort }
}

type Loose = Record<string, unknown>

const str = (value: unknown) => (typeof value === 'string' ? value : '')
const strOrNull = (value: unknown) => (typeof value === 'string' && value && value !== 'null' ? value : null)
const items = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])
const oneOf = <T extends string>(value: unknown, allowed: readonly T[], otherwise: T): T =>
  allowed.find((item) => item.toLowerCase() === str(value).toLowerCase()) ?? otherwise

/** Open models do not always keep to the schema, so every field is checked here before it is used. */
function toExtraction(answer: string): Extraction {
  let found: Loose
  try {
    // Some models put words or a code fence around the object.
    found = JSON.parse(answer.slice(answer.indexOf('{'), answer.lastIndexOf('}') + 1)) as Loose
  } catch {
    throw new AiError('ai_failed')
  }
  if (!Array.isArray(found.tickets)) throw new AiError('ai_failed')

  const tickets = found.tickets
    .filter((item): item is Loose => typeof item === 'object' && item !== null && str((item as Loose).title).trim() !== '')
    .map((item): ExtractedTicket => ({
      title: str(item.title),
      description: str(item.description),
      type: oneOf(item.type, TICKET_TYPES, 'task'),
      priority: oneOf(item.priority, PRIORITIES, 'Medium'),
      due_date: strOrNull(item.due_date),
      owner_id: strOrNull(item.owner_id),
      owner_name: strOrNull(item.owner_name),
      board_id: strOrNull(item.board_id),
      existing_card_id: strOrNull(item.existing_card_id),
      quotes: items(item.quotes).map(Number).filter(Number.isInteger),
    }))

  return {
    summary: str(found.summary),
    decisions: items(found.decisions).map(str).filter(Boolean),
    open_questions: items(found.open_questions).map(str).filter(Boolean),
    tickets,
  }
}
