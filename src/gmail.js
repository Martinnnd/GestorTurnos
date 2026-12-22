import { ownershipLabels } from './access.js'
import { localDateTime } from './notifications.js'

export const gmailScope = 'https://www.googleapis.com/auth/gmail.readonly'
export const gmailSubject = '[GESTOR-DEMO]'
const baseUrl = 'https://gmail.googleapis.com/gmail/v1/users/me/messages'

function decodeBody(value) {
  if (!value) return ''
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/')
  return new TextDecoder().decode(Uint8Array.from(atob(base64), (character) => character.charCodeAt(0)))
}

function textParts(part, mimeType) {
  if (!part || part.filename) return []
  if (part.mimeType === mimeType && part.body?.data) return [decodeBody(part.body.data)]
  return (part.parts || []).flatMap((child) => textParts(child, mimeType))
}

export function convertGmailMessage(message) {
  const headers = new Map((message.payload?.headers || []).map(({ name, value }) => [name.toLowerCase(), value]))
  const subject = headers.get('subject') || ''
  if (!subject.startsWith(gmailSubject)) return null
  let body = textParts(message.payload, 'text/plain').join('\n')
  if (!body) {
    const html = textParts(message.payload, 'text/html').join('\n')
    if (html) {
      const doc = new DOMParser().parseFromString(html, 'text/html')
      doc.querySelectorAll('br').forEach((element) => element.replaceWith('\n'))
      doc.querySelectorAll('div,p,li').forEach((element) => element.append('\n'))
      body = doc.body.textContent || ''
    }
  }
  const owner = /^Pertenece a:\s*(.+)$/im.exec(body)?.[1].trim().toUpperCase()
  const belongsTo = Object.hasOwn(ownershipLabels, owner) ? owner : 'ESTUDIO'
  const from = headers.get('from') || 'Remitente desconocido'
  return {
    id: 'gmail-' + message.id,
    source: 'gmail',
    belongsTo,
    receivedAt: localDateTime(new Date(Number(message.internalDate))),
    sender: from.split('<')[0].trim() || from,
    from, subject, body,
  }
}

async function gmailRequest(url, token, signal) {
  const response = await fetch(url, { headers: { Authorization: 'Bearer ' + token }, signal })
  if (response.status === 401) throw new Error('La autorización de Gmail venció. Volvé a conectar la casilla.')
  if (!response.ok) throw new Error('No se pudieron consultar los correos de prueba en Gmail.')
  return response.json()
}

export async function fetchGmailDemoMessages(token, knownIds, signal) {
  const messages = []
  let pageToken = ''
  do {
    const query = new URLSearchParams({ q: 'in:inbox subject:GESTOR-DEMO', maxResults: '50' })
    if (pageToken) query.set('pageToken', pageToken)
    const page = await gmailRequest(baseUrl + '?' + query, token, signal)
    for (const item of page.messages || []) {
      if (knownIds.has('gmail-' + item.id)) continue
      const url = baseUrl + '/' + encodeURIComponent(item.id)
      const metadata = await gmailRequest(url + '?format=metadata&metadataHeaders=Subject', token, signal)
      const subject = metadata.payload?.headers?.find((header) => header.name.toLowerCase() === 'subject')?.value || ''
      if (!subject.startsWith(gmailSubject)) continue
      const message = convertGmailMessage(await gmailRequest(url + '?format=full', token, signal))
      if (message) messages.push(message)
    }
    pageToken = page.nextPageToken || ''
  } while (pageToken && !signal.aborted)
  return messages
}
