import { studioName } from './access.js'

const hour = 60 * 60 * 1000

export const replyOptions = [
  { id: 'attended', label: 'Sí, asistí' },
  { id: 'absent', label: 'No asistí' },
  { id: 'reschedule', label: 'Necesito reprogramar' },
]

export function appointmentKey(record) {
  return JSON.stringify([record.date, record.time, record.patientId, record.belongsTo, record.history.length])
}

export function currentConversation(record) {
  return (record.whatsappRuns || []).find((run) => run.key === appointmentKey(record))
}

export function appointmentSchedule(record) {
  if (!record.date || !record.time) return null
  const appointment = new Date(record.date + 'T' + record.time).getTime()
  if (!Number.isFinite(appointment)) return null
  return { appointment, reminder: appointment - 42 * hour, followup: appointment + 24 * hour }
}

export function messageSignature(record) {
  return record.belongsTo === 'WG' ? 'Walter Gómez · WG' : studioName
}

export function canStartConversation(record) {
  return Boolean(appointmentSchedule(record)) && record.attendance === 'Pendiente' &&
    !record.needsReschedule && !currentConversation(record)
}

function appointmentText(record) {
  return record.date.split('-').reverse().join('/') + ' a las ' + record.time
}

function outgoing(kind, at, text, record) {
  return { kind, at, direction: 'outgoing', text: text + '\n' + messageSignature(record) }
}

function updateRun(record, run) {
  const runs = record.whatsappRuns || []
  return runs.some((item) => item.key === run.key)
    ? runs.map((item) => item.key === run.key ? run : item)
    : [...runs, run]
}

export function startConversation(record, patient, now) {
  if (!canStartConversation(record)) return record
  const schedule = appointmentSchedule(record)
  // Start before the reminder so any dated demo appointment can be demonstrated.
  const clock = Math.min(now, schedule.reminder - hour)
  const run = {
    key: appointmentKey(record), clock, schedule, signature: messageSignature(record),
    messages: [outgoing('notice', clock, 'Hola, ' + patient + '. Te informamos que tenés un turno de ' + (record.detail || record.service) + ' el ' + appointmentText(record) + (record.location ? ' en ' + record.location : '') + '.', record)],
    reply: '',
  }
  return { ...record, notified: true, whatsappRuns: updateRun(record, run) }
}

export function nextConversationEvent(record) {
  const run = currentConversation(record)
  if (!run || run.reply || record.attendance !== 'Pendiente' || record.needsReschedule) return null
  if (!run.messages.some((message) => message.kind === 'reminder')) return { kind: 'reminder', at: run.schedule.reminder }
  if (!run.messages.some((message) => message.kind === 'followup')) return { kind: 'followup', at: run.schedule.followup }
  return null
}

export function advanceConversation(record, patient) {
  const current = currentConversation(record)
  const event = nextConversationEvent(record)
  if (!current || !event) return record
  const text = event.kind === 'reminder'
    ? 'Hola, ' + patient + '. Te recordamos que faltan 42 horas para tu turno del ' + appointmentText(record) + '.'
    : 'Hola, ' + patient + '. Ayer tenías un turno. ¿Pudiste asistir?\n1. Sí, asistí\n2. No asistí\n3. Necesito reprogramar'
  const run = { ...current, clock: event.at, messages: [...current.messages, outgoing(event.kind, event.at, text, record)] }
  return { ...record, whatsappRuns: updateRun(record, run) }
}

export function canReply(record) {
  const run = currentConversation(record)
  return Boolean(run && !run.reply && record.attendance === 'Pendiente' && !record.needsReschedule &&
    run.messages.some((message) => message.kind === 'followup'))
}

export function receiveReply(record, replyId) {
  const option = replyOptions.find(({ id }) => id === replyId)
  if (!option || !canReply(record)) return record
  const current = currentConversation(record)
  const clock = current.clock + 60000
  const run = {
    ...current, clock, reply: option.label,
    messages: [...current.messages, { kind: 'reply', direction: 'incoming', at: clock, text: option.label }],
  }
  return {
    ...record,
    attendance: replyId === 'attended' ? 'Asistió' : replyId === 'absent' ? 'No asistió' : record.attendance,
    needsReschedule: replyId === 'reschedule',
    whatsappRuns: updateRun(record, run),
  }
}
