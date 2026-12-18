import { readDocument } from './importSchema.ts'
export const endpoint: string = import.meta.env?.VITE_PIPING_ENDPOINT?.trim() || ''
export type ParseInput = { notes: string } | { image: string; page: number }
export async function parsePipingDiagram(
  input: ParseInput,
  signal: AbortSignal,
  serviceUrl = endpoint,
) {
  if (!serviceUrl) throw Error('Live parsing needs a configured backend.')
  const url = new URL(serviceUrl, globalThis.location?.href)
  if (
    url.protocol !== 'https:' &&
    !(url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))
  )
    throw Error('Live parsing requires HTTPS outside localhost.')
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
    credentials: 'omit',
    redirect: 'error',
    signal,
  }).catch((e) => {
    if (signal.aborted) throw e
    throw Error('Could not reach the parser. Check the connection or use local review.')
  })
  const messages: Record<number, string> = {
    400: 'Choose a valid image or shorter notes.',
    403: 'Check the allowed site origin.',
    413: 'Choose a smaller file or page.',
    422: 'Unreadable result. Try clearer notes or review manually.',
    429: 'Parser busy. Try again shortly.',
    502: 'The provider did not return a draft. Retry or use manual tracing.',
    503: 'The server has no live parser configured. Use local review.',
  }
  if (!response.ok)
    throw Error(
      'The parsing service returned HTTP ' +
        response.status +
        '. ' +
        (messages[response.status] ?? 'Check the input and try again.'),
    )
  const data = await response.text()
  if (data.length > 500000) throw Error('The server returned an oversized assembly.')
  try {
    return readDocument(JSON.parse(data), true)
  } catch (e) {
    throw Error('Invalid parsing result. ' + (e as Error).message)
  }
}
