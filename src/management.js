export const extraFields = {
  urgent: false,
  jurisdiction: '',
  pathology: '',
  appointmentStage: 'Solicitado',
  receivedAppointment: '',
  locality: '',
  modality: '',
  location: '',
  confirmed: false,
  completed: 'Sin registrar',
  cost: '',
  paymentDate: '',
  rescheduleCost: '',
  receivedDate: '',
  deliveredDate: '',
  claimDate: '',
  correction: '',
  claimOwner: '',
  dataRequest: '',
}

export const resultOptions = ['Pendiente', 'A reclamar', 'Reclamado', 'Recibido', 'A corregir', 'Entregado']
export const appointmentStages = ['Solicitado', 'Recibido', 'Asignado']
export const needsClaim = (record) => record.category === 'Estudio médico' && ['A reclamar', 'Reclamado', 'A corregir'].includes(record.result)

export function normalizeManagement(record, demo = false) {
  const fields = {
    ...extraFields,
    appointmentStage: record.date ? 'Asignado' : 'Solicitado',
  }
  if (demo && /^demo-\d+$/.test(record.id)) {
    const index = Number(record.id.slice(5))
    if (record.category === 'Estudio médico') {
      fields.urgent = index === 0 || index % 5 === 2
      fields.jurisdiction = index % 2 ? 'Laboral' : 'Civil'
      fields.completed = record.attendance === 'Asistió' ? 'Sí' : record.attendance === 'No asistió' ? 'No' : 'Sin registrar'
      fields.confirmed = record.notified && Boolean(record.date)
      if (record.service === 'Habana') {
        fields.cost = String(85000 + index * 5000)
        fields.paymentDate = index % 2 ? '2026-12-11' : ''
        fields.rescheduleCost = record.history.length ? '15000' : ''
      }
      if (record.service === 'Enfermedad profesional') fields.pathology = 'Dolor lumbar (ejemplo)'
      if (record.result === 'Recibido' || record.result === 'Entregado') fields.receivedDate = record.date
      if (record.result === 'Entregado') fields.deliveredDate = record.date
      if (record.result === 'Reclamado') Object.assign(fields, { claimDate: '2026-12-16', claimOwner: 'Equipo médico' })
      if (record.result === 'A corregir') Object.assign(fields, { correction: 'Verificar datos del informe', claimDate: '2026-12-17', claimOwner: 'Mesa de entradas' })
    }
    if (record.category === 'Pericia' || record.category === 'SRT') {
      fields.locality = index % 2 ? 'CABA' : 'San Martín'
      fields.modality = index % 2 ? 'Presencial' : 'Virtual'
      fields.location = index % 2 ? 'Consultorio de demostración' : ''
    }
  }
  // Existing saved values always take precedence over demonstration defaults.
  return { ...fields, ...record }
}
