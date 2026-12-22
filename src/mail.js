import { localDateTime } from './notifications.js'

const examples = [
  { patient: 'María Sol Vidal', category: 'Estudio médico', service: 'Ivaldi', detail: 'RMN de rodilla', owner: 'Equipo médico', locality: 'CABA', location: 'Centro médico de demostración', urgent: true },
  { patient: 'Federico Luna', category: 'Pericia', service: 'Vista médica', detail: 'Evaluación médica laboral', expert: 'Dra. Ana Salvatierra', locality: 'San Martín', location: 'Consultorio de demostración', urgent: false },
  { patient: 'Elisa Prado', category: 'Estudio médico', service: 'Habana', detail: 'Espirometría', owner: 'Mesa de entradas', locality: 'CABA', location: 'Sede de demostración', urgent: false },
]

export function simulateMail(belongsTo, sequence) {
  const example = examples[sequence % examples.length]
  const receivedAt = localDateTime(new Date())
  const date = localDateTime(new Date(Date.now() + (3 + sequence % 5) * 86400000)).slice(0, 10)
  const file = 'MAIL-DEMO-' + (sequence + 101)
  const formatDate = (value) => value.split('-').reverse().join('/')
  const body = [
    'Buenos días. Confirmamos el turno solicitado:',
    '', 'Paciente: ' + example.patient, 'Expediente: ' + file,
    'Pertenece a: ' + belongsTo, 'Tipo de gestión: ' + example.category,
    'Prestador o cita: ' + example.service, 'Estudio o detalle: ' + example.detail,
    'Fuero: Laboral', 'Fecha del pedido: ' + formatDate(receivedAt.slice(0, 10)),
    'Fecha del turno: ' + formatDate(date), 'Hora: 10:30',
    'Localidad: ' + example.locality, 'Modalidad: Presencial', 'Lugar: ' + example.location,
    'Urgente: ' + (example.urgent ? 'Sí' : 'No'),
    example.expert ? 'Perito: ' + example.expert : 'Responsable: ' + example.owner,
    '', 'Por favor, confirmar la recepción.', 'Gracias.',
  ].join('\n')
  return {
    id: crypto.randomUUID(), belongsTo, receivedAt,
    sender: example.category === 'Pericia' ? 'Agenda de pericias' : example.service + ' · Turnos',
    from: example.category === 'Pericia' ? 'pericias@demo.invalid' : 'turnos@demo.invalid',
    subject: 'Turno confirmado · ' + example.patient + ' · ' + file,
    body,
  }
}

export function demoInbox() {
  return [
    { ...simulateMail('WG', 0), id: 'mail-demo-wg' },
    { ...simulateMail('ESTUDIO', 1), id: 'mail-demo-estudio' },
  ]
}

function parseDate(value) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value || '')
  if (!match) return ''
  const [, day, month, year] = match
  const date = year + '-' + month + '-' + day
  const parsed = new Date(date + 'T00:00:00Z')
  return Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date ? '' : date
}

export function extractMail(mail) {
  const values = new Map()
  for (const line of mail.body.split(/\r?\n/)) {
    const separator = line.indexOf(':')
    if (separator >= 0) values.set(line.slice(0, separator).trim(), line.slice(separator + 1).trim())
  }
  const get = (label) => values.get(label) || ''
  return {
    patient: get('Paciente'),
    file: get('Expediente'),
    belongsTo: mail.belongsTo,
    category: get('Tipo de gestión'),
    service: get('Prestador o cita'),
    detail: get('Estudio o detalle'),
    jurisdiction: get('Fuero'),
    requested: parseDate(get('Fecha del pedido')),
    date: parseDate(get('Fecha del turno')),
    time: /^([01]\d|2[0-3]):[0-5]\d$/.test(get('Hora')) ? get('Hora') : '',
    locality: get('Localidad'),
    modality: get('Modalidad'),
    location: get('Lugar'),
    urgent: get('Urgente').toLowerCase() === 'sí',
    owner: get('Responsable'),
    expert: get('Perito'),
    receivedAppointment: mail.receivedAt.slice(0, 10),
  }
}
