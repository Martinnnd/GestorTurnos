export const patientNames = [
  'Lucía Medina', 'Tomás Aguirre', 'Valentina Rojas', 'Mateo Benítez',
  'Camila Duarte', 'Julián Navarro', 'Martina Silva', 'Nicolás Herrera',
  'Sofía Mendez', 'Bruno Acosta', 'Elena Vargas', 'Gabriel Molina',
]
export const expertNames = ['Dra. Ana Salvatierra', 'Dr. Diego Ferrer', 'Lic. Paula Ríos', 'Lic. Laura Montalvo']

function addPerson(list, name) {
  const person = { id: crypto.randomUUID(), name }
  list.push(person)
  return person.id
}

export function restoreData(saved, sample) {
  if (saved && !Array.isArray(saved)) return saved
  const patients = patientNames.map((name, index) => ({ id: 'patient-' + index, name }))
  const experts = expertNames.map((name, index) => ({ id: 'expert-' + index, name }))
  const previousPatients = new Map()
  const previousExperts = new Map()
  const records = (saved || sample).map((record) => {
    const demoIndex = Number(record.id?.replace('demo-', '')) 
    const demo = /^demo-\d+$/.test(record.id) && demoIndex < 24
    const expectedName = 'Caso de prueba ' + String(1 + demoIndex % 12).padStart(2, '0')
    const originalName = record.caseName.trim()
    let patientId
    if (demo && originalName === expectedName) {
      patientId = 'patient-' + demoIndex % 12
    } else {
      const key = JSON.stringify([record.file.trim().toLowerCase(), originalName.toLowerCase()])
      if (!previousPatients.has(key)) previousPatients.set(key, addPerson(patients, originalName))
      patientId = previousPatients.get(key)
    }
    let expertId = ''
    if (record.category === 'Pericia' && record.owner.trim()) {
      if (demo && ['Equipo médico', 'Mesa de entradas', 'Equipo jurídico'].includes(record.owner)) {
        expertId = 'expert-' + demoIndex % expertNames.length
      } else {
        const name = record.owner.trim()
        if (!previousExperts.has(name)) previousExperts.set(name, addPerson(experts, name))
        expertId = previousExperts.get(name)
      }
    }
    return {
      ...record,
      patientId,
      expertId,
      caseName: demo && originalName === expectedName ? '' : record.caseName,
      owner: record.category === 'Pericia' ? '' : record.owner,
    }
  })
  return { records, patients, experts }
}
