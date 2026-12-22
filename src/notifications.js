import { needsClaim } from './management.js'

export function localDateTime(date) {
  const offset = date.getTimezoneOffset() * 60000
  return new Date(date.getTime() - offset).toISOString().slice(0, 16)
}

export function demoReminders(records) {
  const now = Date.now()
  return [
    {
      id: 'reminder-demo-1', title: 'Confirmar próximos turnos',
      description: 'Revisar los turnos pendientes de aviso con el equipo.',
      priority: 'Alta', due: localDateTime(new Date(now - 3600000)),
      recordId: records.find((record) => record.id === 'demo-1')?.id || '',
      completed: false, source: 'manual',
    },
    {
      id: 'reminder-demo-2', title: 'Revisar informes de la semana',
      description: 'Verificar si llegaron los resultados y actualizar el seguimiento.',
      priority: 'Normal', due: localDateTime(new Date(now + 86400000)),
      recordId: '', completed: false, source: 'manual',
    },
  ]
}

export function buildAlerts(records, reviewed, now) {
  const upcoming = new Date(now + 2 * 86400000)
  const today = localDateTime(new Date(now)).slice(0, 10)
  const until = localDateTime(upcoming).slice(0, 10)
  const alerts = []
  for (const record of records) {
    if (record.needsReschedule) {
      alerts.push({
        id: 'reschedule-' + record.id + '-' + record.date + '-' + record.time,
        title: 'Turno pendiente de reprogramación',
        description: 'Coordiná una nueva fecha con el paciente.',
        priority: 'Alta', due: '', recordId: record.id,
      })
    }
    if (record.urgent && !record.date) {
      alerts.push({
        id: 'urgent-' + record.id, title: 'Pedido urgente sin turno',
        description: 'Asigná una fecha al estudio prioritario.',
        priority: 'Alta', due: '', recordId: record.id,
      })
    }
    if (record.date && record.date >= today && record.date <= until && !record.notified && record.attendance === 'Pendiente') {
      alerts.push({
        id: 'notice-' + record.id + '-' + record.date + '-' + record.time,
        title: 'Turno próximo sin aviso', description: 'Contactá al paciente para comunicarle el turno.',
        priority: record.urgent || record.date === today ? 'Alta' : 'Normal',
        due: record.date + 'T' + (record.time || '23:59'), recordId: record.id,
      })
    }
    if (needsClaim(record)) {
      alerts.push({
        id: 'claim-' + record.id + '-' + record.result,
        title: record.result === 'A corregir' ? 'Informe pendiente de corrección' : 'Seguimiento de informe',
        description: record.correction || 'Revisá el estado del reclamo y registrá las novedades.',
        priority: record.urgent || record.result === 'A corregir' ? 'Alta' : 'Normal',
        due: '', recordId: record.id,
      })
    }
  }
  return alerts.map((alert) => ({ ...alert, source: 'automatic', completed: reviewed.includes(alert.id) }))
}

export function isDue(item, now) {
  return Boolean(item.due) && new Date(item.due).getTime() <= now
}

export function sortNotifications(items, now) {
  return [...items].sort((a, b) =>
    Number(b.priority === 'Alta') - Number(a.priority === 'Alta')
    || Number(isDue(b, now)) - Number(isDue(a, now))
    || (a.due || '9999').localeCompare(b.due || '9999'))
}
