export const accounts = {
  valentina: { id: 'valentina', name: 'Victoria Petracca', initials: 'VP', role: 'Acceso general', scope: 'ALL' },
  walter: { id: 'walter', name: 'Walter Gómez', initials: 'WG', role: 'Acceso a sus gestiones', scope: 'WG' },
}

export const studioName = 'Estudio Petracca y Barbato'
export const ownershipLabels = { ESTUDIO: studioName, WG: 'Walter Gómez (WG)', HD: 'HD', ARI: 'ARI', WILLY: 'WILLY' }

export function normalizeOwnership(record) {
  if (record.belongsTo) return record
  const owner = record.owner?.trim().toUpperCase()
  if (Object.hasOwn(ownershipLabels, owner)) return { ...record, belongsTo: owner }
  const demoIndex = /^demo-\d+$/.test(record.id) ? Number(record.id.slice(5)) : -1
  const isWalter = ['WG', 'WALTER GÓMEZ', 'WALTER GOMEZ'].includes(owner)
  const demoWalter = owner !== 'ESTUDIO' && demoIndex >= 0 && [0, 2, 3, 7, 9].includes(demoIndex % 12)
  const demoOwners = { 4: 'HD', 5: 'ARI', 8: 'WILLY' }
  const belongsTo = isWalter || demoWalter ? 'WG' : demoOwners[demoIndex % 12] || 'ESTUDIO'
  return { ...record, belongsTo }
}

export function visibleData(data, account) {
  if (account.scope === 'ALL') return data
  const records = data.records.filter((record) => record.belongsTo === account.scope)
  const ids = new Set(records.map((record) => record.id))
  const patientIds = new Set(records.map((record) => record.patientId))
  const expertIds = new Set(records.map((record) => record.expertId))
  const assignedPatients = new Set(data.records.map((record) => record.patientId))
  const assignedExperts = new Set(data.records.map((record) => record.expertId))
  return {
    records,
    patients: data.patients.filter((patient) => patientIds.has(patient.id) || (patient.registeredBy === account.id && !assignedPatients.has(patient.id))),
    experts: data.experts.filter((expert) => expertIds.has(expert.id) || (expert.registeredBy === account.id && !assignedExperts.has(expert.id))),
    reminders: data.reminders.filter((item) => item.recordId ? ids.has(item.recordId) : item.createdBy === account.id),
    reviewedAlerts: data.reviewedAlerts,
  }
}
