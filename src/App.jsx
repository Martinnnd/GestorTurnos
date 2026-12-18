import { useEffect, useState } from 'react'
import Statistics from './Statistics.jsx'
import Notifications, { NotificationPreview } from './Notifications.jsx'
import { buildAlerts, demoReminders, isDue, sortNotifications } from './notifications.js'
import { restoreData } from './people.js'
import { extraFields, normalizeManagement, resultOptions, appointmentStages, needsClaim } from './management.js'
import './App.css'

const categories = {
  'Estudio médico': ['Ivaldi', 'Habana', 'Enfermedad profesional'],
  'Pericia': ['Vista médica', 'Vista psicológica', 'Psicodiagnóstico'],
  'SRT': ['SRT'],
}
const attendance = ['Pendiente', 'Asistió', 'No asistió', 'Suspendido']
const statusStyles = {
  Pendiente: ['neutral', '◷'],
  'Asistió': ['success', '✓'],
  'No asistió': ['danger', '×'],
  Suspendido: ['warning', 'Ⅱ'],
  'A reclamar': ['claim', '!'],
  Reclamado: ['info', '↗'],
  'A corregir': ['warning', '!'],
  Recibido: ['info', '↓'],
  Entregado: ['success', '✓'],
  'Sin turno': ['warning', '–'],
}
const navigation = {
  Todas: ['▦', 'Panel general'],
  'Estudio médico': ['✚', 'Estudios médicos'],
  Pericia: ['◇', 'Pericias'],
  SRT: ['▤', 'SRT'],
  Reclamos: ['!', 'Reclamos y correcciones'],
  Notificaciones: ['◷', 'Notificaciones'],
  Pacientes: ['◉', 'Pacientes'],
  Peritos: ['✦', 'Peritos'],
  Estadísticas: ['▥', 'Estadísticas'],
}
const navigationGroups = [
  { label: 'Gestión diaria', items: ['Todas', 'Estudio médico', 'Pericia', 'SRT'] },
  { label: 'Seguimiento', items: ['Reclamos', 'Notificaciones'] },
  { label: 'Directorio', items: ['Pacientes', 'Peritos'] },
  { label: 'Análisis', items: ['Estadísticas'] },
]
const storageKey = 'petracca-gestiones-demo-v1'
const baseManagement = {
  file: '', caseName: '', patientId: '', expertId: '', category: 'Estudio médico', service: 'Ivaldi',
  detail: '', owner: '', requested: '', date: '', time: '', notified: false,
  attendance: 'Pendiente', result: 'Pendiente', notes: '', history: [],
}
const blank = { ...baseManagement, ...extraFields }
const sample = Array.from({ length: 24 }, (_, index) => {
  const category = index < 15 ? 'Estudio médico' : index < 22 ? 'Pericia' : 'SRT'
  const services = categories[category]
  return {
    ...baseManagement,
    id: 'demo-' + index,
    file: 'DEMO-' + String(101 + (index % 12)),
    caseName: 'Caso de prueba ' + String(1 + (index % 12)).padStart(2, '0'),
    category,
    service: services[index % services.length],
    detail: category === 'Estudio médico' ? ['RMN', 'Radiografía', 'Ecografía'][index % 3] : '',
    owner: ['Equipo médico', 'Mesa de entradas', 'Equipo jurídico'][index % 3],
    requested: '2026-12-10',
    date: index % 5 ? '2026-12-' + (12 + index % 17) : '',
    time: index % 5 ? ['09:00', '10:30', '14:00'][index % 3] : '',
    notified: index % 5 !== 0 && index % 3 !== 0,
    attendance: index % 5 ? attendance[index % 4] : 'Pendiente',
    history: index % 7 === 1 ? [{ date: '2026-12-11', time: '09:00', attendance: 'No asistió', notified: true }] : [],
    result: index === 3 ? 'Reclamado' : index === 9 ? 'A corregir'
      : category === 'Estudio médico' && index % 5 && index % 4 === 1
        ? ['A reclamar', 'Recibido', 'Entregado'][index % 3]
        : 'Pendiente',
  }
})

function loadData() {
  try {
    const stored = localStorage.getItem(storageKey)
    const data = restoreData(stored ? JSON.parse(stored) : null, sample)
    return { ...data, records: data.records.map((record) => normalizeManagement(record, true)), reminders: data.reminders ?? demoReminders(data.records), reviewedAlerts: data.reviewedAlerts ?? [] }
  } catch {
    const data = restoreData(null, sample)
    return { ...data, records: data.records.map((record) => normalizeManagement(record, true)), reminders: demoReminders(data.records), reviewedAlerts: [] }
  }
}

function dateLabel(date) {
  return date ? date.split('-').reverse().join('/') : 'Sin turno'
}

function StatusBadge({ value }) {
  const [tone, icon] = statusStyles[value]
  return <span className={'tag ' + tone}><span className="tag-icon" aria-hidden="true">{icon}</span>{value}</span>
}

const currency = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 2 })

function DetailGroup({ title, values }) {
  return <section className="case-detail-group"><h3>{title}</h3>
    <dl>{values.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || 'Sin registrar'}</dd></div>)}</dl>
  </section>
}

function ManagementDetail({ record, expert, onEdit, selected }) {
  const date = (value) => value ? dateLabel(value) : ''
  return <article className={'panel case-management' + (selected ? ' case-management-selected' : '')}>
    <header className="case-management-header">
      <div><small>{record.category}</small><h2>{record.service}{record.detail && ' · ' + record.detail}</h2>
        {record.urgent && <span className="urgent-label">! Urgente</span>}</div>
      <button className="edit" onClick={onEdit}>Editar gestión</button>
    </header>
    <div className="case-management-status">
      <StatusBadge value={record.attendance} />
      {!record.date && <StatusBadge value="Sin turno" />}
      {record.category === 'Estudio médico' && <StatusBadge value={record.result} />}
    </div>
    <div className="case-detail-grid">
      <DetailGroup title="Expediente y gestión" values={[
        ['Carátula', record.caseName],
        ['Fuero', record.jurisdiction],
        ['Urgencia', record.urgent ? 'Urgente' : 'Normal'],
        [record.category === 'Pericia' ? 'Perito asignado' : 'Responsable', record.category === 'Pericia' ? expert : record.owner],
        ...(record.service === 'Enfermedad profesional' ? [['Patología', record.pathology]] : []),
      ]} />
      <DetailGroup title="Pedido y turno" values={[
        ['Fecha de pedido', date(record.requested)],
        ['Estado del turno', record.appointmentStage],
        ['Recepción del turno', date(record.receivedAppointment)],
        ['Fecha del turno', record.date ? dateLabel(record.date) : 'Sin turno'],
        ['Hora', record.time],
        ['Localidad', record.locality],
        ['Modalidad', record.modality],
        ['Lugar o enlace', record.location],
      ]} />
      <DetailGroup title="Aviso y asistencia" values={[
        ['Aviso', record.notified ? 'Avisado' : 'Pendiente'],
        ['Confirmación', record.confirmed ? 'Confirmado' : 'Pendiente'],
        ['Asistencia', <StatusBadge key="attendance" value={record.attendance} />],
        ...(record.category === 'Estudio médico' ? [['Estudio realizado', record.completed]] : []),
      ]} />
      {record.category === 'Estudio médico' && <DetailGroup title="Resultados, reclamos y correcciones" values={[
        ['Estado del informe', <StatusBadge key="result" value={record.result} />],
        ['Informe recibido', date(record.receivedDate)],
        ['Informe entregado', date(record.deliveredDate)],
        ['Fecha de reclamo', date(record.claimDate)],
        ['Responsable del reclamo', record.claimOwner],
        ['Pedido de datos', record.dataRequest],
        ['Correcciones', record.correction],
      ]} />}
      {record.service === 'Habana' && <DetailGroup title="Costos y pagos · Habana" values={[
        ['Costo del estudio', record.cost !== '' ? currency.format(Number(record.cost)) : ''],
        ['Fecha de pago', date(record.paymentDate)],
        ['Costo de reprogramación', record.rescheduleCost !== '' ? currency.format(Number(record.rescheduleCost)) : ''],
      ]} />}
      <section className="case-detail-group"><h3>Observaciones</h3><p className="case-notes">{record.notes || 'Sin observaciones'}</p></section>
    </div>
    <section className="case-history"><h3>Historial de turnos</h3>
      {record.history.length ? <div className="table-wrap"><table><thead><tr><th>Fecha anterior</th><th>Hora</th><th>Asistencia</th><th>Aviso</th></tr></thead>
        <tbody>{record.history.map((turn, index) => <tr key={index}><td>{dateLabel(turn.date)}</td><td>{turn.time || '—'}</td><td><StatusBadge value={turn.attendance} /></td><td>{turn.notified ? 'Avisado' : 'Aviso pendiente'}</td></tr>)}</tbody>
      </table></div> : <p className="muted">Sin turnos anteriores registrados.</p>}
    </section>
  </article>
}

function App() {
  const [data, setData] = useState(loadData)
  const { records, patients, experts } = data
  const [section, setSection] = useState('Todas')
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('')
  const [providerFilter, setProviderFilter] = useState('')
  const [stageFilter, setStageFilter] = useState('')
  const [draft, setDraft] = useState(null)
  const [error, setError] = useState('')
  const [personId, setPersonId] = useState('')
  const [personName, setPersonName] = useState('')
  const [personQuery, setPersonQuery] = useState('')
  const [personError, setPersonError] = useState('')
  const [detailId, setDetailId] = useState('')
  const [now, setNow] = useState(Date.now)
  const [notificationError, setNotificationError] = useState('')
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15000)
    return () => window.clearInterval(timer)
  }, [])
  const notifications = sortNotifications([...data.reminders, ...buildAlerts(records, data.reviewedAlerts, now)], now)
  const activeNotifications = notifications.filter((item) => !item.completed)
  const highNotifications = activeNotifications.filter((item) => item.priority === 'Alta' || isDue(item, now)).length
  const patientName = (id) => patients.find((person) => person.id === id)?.name || 'Sin paciente'
  const expertName = (id) => experts.find((person) => person.id === id)?.name || 'Sin asignar'
  const directory = section === 'Pacientes' || section === 'Peritos'
  const people = section === 'Pacientes' ? patients : experts
  const person = people.find((item) => item.id === personId)
  const personRecords = records.filter((record) => section === 'Pacientes' ? record.patientId === personId : record.expertId === personId)
  const selectedManagement = records.find((record) => record.id === detailId)
  const relatedManagements = selectedManagement ? records.filter((record) => record.id === detailId ||
    (selectedManagement.file.trim() && record.file.trim().toLowerCase() === selectedManagement.file.trim().toLowerCase() &&
      record.patientId === selectedManagement.patientId)) : []
  const caseRecords = selectedManagement ? [selectedManagement, ...relatedManagements.filter((record) => record.id !== detailId)] : []

  const pending = records.filter((record) => !record.date).length
  const absent = records.filter((record) => record.attendance === 'No asistió').length
  const claims = records.filter(needsClaim).length
  const previous = records.find((record) => record.id === draft?.id)
  const moved = previous?.date && (previous.date !== draft.date || previous.time !== draft.time)
  const filtered = records.filter((record) => {
    const searchable = [record.file, record.caseName, patientName(record.patientId), expertName(record.expertId), record.service, record.detail, record.owner, record.jurisdiction, record.pathology, record.locality, record.location, record.claimOwner]
      .join(' ').toLowerCase()
    return (section === 'Todas' || record.category === section || (section === 'Reclamos' && needsClaim(record)))
      && searchable.includes(query.trim().toLowerCase())
      && (filter !== 'pending' || !record.date)
      && (filter !== 'absent' || record.attendance === 'No asistió')
      && (filter !== 'claims' || needsClaim(record))
      && (filter !== 'urgent' || record.urgent)
      && (!providerFilter || record.service === providerFilter)
      && (!stageFilter || record.appointmentStage === stageFilter)
  })

  function open(record) {
    setError('')
    setDraft(normalizeManagement(record))
  }

  function showDetails(record) {
    setDetailId(record.id)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  function openNotifications() {
    setDetailId('')
    setSection('Notificaciones')
    setNotificationError('')
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  function saveReminder(item) {
    try {
      const reminders = data.reminders.some((entry) => entry.id === item.id)
        ? data.reminders.map((entry) => entry.id === item.id ? item : entry)
        : [...data.reminders, item]
      saveData({ ...data, reminders })
      setNotificationError('')
      return true
    } catch {
      setNotificationError('No se pudo guardar el recordatorio.')
      return false
    }
  }

  function toggleNotification(item) {
    if (item.source === 'manual') {
      saveReminder({ ...item, completed: !item.completed })
      return
    }
    try {
      const reviewedAlerts = item.completed
        ? data.reviewedAlerts.filter((id) => id !== item.id)
        : [...data.reviewedAlerts, item.id]
      saveData({ ...data, reviewedAlerts })
      setNotificationError('')
    } catch {
      setNotificationError('No se pudo actualizar la notificación.')
    }
  }

  function saveData(updated) {
    if (updated.records !== records) {
      const activeIds = new Set(buildAlerts(updated.records, [], Date.now()).map((item) => item.id))
      updated = { ...updated, reviewedAlerts: updated.reviewedAlerts.filter((id) => activeIds.has(id)) }
    }
    localStorage.setItem(storageKey, JSON.stringify(updated))
    setData(updated)
  }

  function addPerson(event) {
    event.preventDefault()
    const name = personName.trim()
    if (!name) return
    const key = section === 'Pacientes' ? 'patients' : 'experts'
    const next = { id: crypto.randomUUID(), name }
    try {
      saveData({ ...data, [key]: [...people, next] })
      setPersonId(next.id)
      setPersonName('')
      setPersonError('')
    } catch {
      setPersonError('No se pudo guardar en el navegador.')
    }
  }

  function save(event) {
    event.preventDefault()
    if ((!draft.file.trim() && draft.service !== 'Habana') || !patients.some((patient) => patient.id === draft.patientId)) {
      setError('Seleccioná un paciente y completá el expediente cuando corresponda.')
      return
    }
    if (draft.appointmentStage === 'Asignado' && !draft.date) {
      setError('Ingresá la fecha para guardar un turno asignado.')
      return
    }
    const next = {
      ...draft,
      id: draft.id || crypto.randomUUID(),
      file: draft.file.trim(),
      caseName: draft.caseName.trim(),
      expertId: draft.category === 'Pericia' ? draft.expertId : '',
      time: draft.date ? draft.time : '',
    }
    if (moved) {
      next.history = [...previous.history, {
        date: previous.date, time: previous.time, attendance: previous.attendance, notified: previous.notified,
      }]
    }
    const updated = previous ? records.map((record) => record.id === next.id ? next : record) : [next, ...records]
    try {
      saveData({ ...data, records: updated })
      setDraft(null)
    } catch {
      setError('No se pudo guardar en el navegador.')
    }
  }

  function change(event) {
    const { name, type, value, checked } = event.target
    setDraft((current) => {
      const next = { ...current, [name]: type === 'checkbox' ? checked : value }
      if (name === 'category') {
        next.service = categories[value][0]
        next.result = 'Pendiente'
        next.expertId = ''
        next.owner = ''
        Object.assign(next, extraFields, { appointmentStage: current.date ? 'Asignado' : 'Solicitado' })
      }
      if (name === 'date' || name === 'time') {
        next.notified = false
        next.confirmed = false
        next.attendance = 'Pendiente'
        if (name === 'date') next.appointmentStage = value ? 'Asignado' : 'Solicitado'
      }
      return next
    })
  }

  return (
    <div className={sidebarCollapsed ? 'layout sidebar-collapsed' : 'layout'}>
      <aside className="sidebar">
        <div className="sidebar-header">
          <div className="brand">
            <span className="mark" aria-hidden="true">P</span>
            <div className="brand-copy"><strong>Estudio Petracca</strong><small>Gestión de turnos</small></div>
          </div>
          <button type="button" className="sidebar-toggle"
            aria-label={sidebarCollapsed ? 'Desplegar menú lateral' : 'Contraer menú lateral'}
            title={sidebarCollapsed ? 'Desplegar menú lateral' : 'Contraer menú lateral'}
            onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}>
            <span className="sidebar-toggle-icon" aria-hidden="true" />
            <span className="sidebar-toggle-label">{sidebarCollapsed ? 'Desplegar menú' : 'Contraer menú'}</span>
          </button>
        </div>
        <nav aria-label="Menú principal">
          {navigationGroups.map((group) => (
            <div className="nav-group" role="group" aria-label={group.label} key={group.label}>
              <h2 className="nav-group-label">{group.label}</h2>
              {group.items.map((item) => {
                const [icon, label] = navigation[item]
                return <button key={item} className={section === item ? 'active' : ''} aria-pressed={section === item}
                  aria-label={label} title={sidebarCollapsed ? label : undefined}
                  onClick={() => { setDetailId(''); setSection(item); setFilter(''); setProviderFilter(''); setStageFilter(''); setPersonId(''); setPersonName(''); setPersonQuery(''); setPersonError('') }}>
                  <span className="nav-icon" aria-hidden="true">{icon}</span>
                  <span className="nav-label">{label}</span>
                  {item === 'Notificaciones' && activeNotifications.length > 0 && <span className="nav-notification-count" aria-hidden="true">{activeNotifications.length}</span>}
                </button>
              })}
            </div>
          ))}
        </nav>
        <p className="demo"><span className="demo-dot" aria-hidden="true" /> Demo local · datos ficticios</p>
      </aside>

      <main>
        <div className="notification-topbar">
          <button className="notification-bell" onClick={openNotifications} aria-label={activeNotifications.length + ' notificaciones pendientes. Abrir notificaciones'}>
            <span className="bell-icon" aria-hidden="true" />
            <span>Notificaciones</span><strong>{activeNotifications.length}</strong>
          </button>
          {highNotifications > 0 && <span className="notification-attention">! {highNotifications} requieren atención prioritaria</span>}
        </div>
        {selectedManagement ? <div className="case-page">
          <button className="case-back" onClick={() => setDetailId('')}>← Volver al listado</button>
          <header className="page-header case-header">
            <div><p className="case-reference">{selectedManagement.file ? 'Expediente ' + selectedManagement.file : 'Gestión sin expediente'}</p>
              <h1>{patientName(selectedManagement.patientId)}</h1><p>{caseRecords.length} {caseRecords.length === 1 ? 'gestión vinculada' : 'gestiones vinculadas'}</p></div>
            <button className="primary" onClick={() => open({ ...blank, patientId: selectedManagement.patientId, file: selectedManagement.file, caseName: selectedManagement.caseName })}>＋ Nueva gestión</button>
          </header>
          {caseRecords.map((record) => <ManagementDetail key={record.id} record={record} expert={expertName(record.expertId)} selected={record.id === detailId} onEdit={() => open(record)} />)}
        </div> : section === 'Notificaciones' ? <Notifications items={notifications} records={records} patientName={patientName} now={now} onSave={saveReminder} onToggle={toggleNotification} onOpen={showDetails} error={notificationError} onClearError={() => setNotificationError('')} /> : section === 'Estadísticas' ? <Statistics records={records} patients={patients} /> : directory ? <>
          <header className="page-header"><div><h1>{section}</h1><p>{section === 'Pacientes' ? 'Consultá las gestiones e historial de cada persona.' : 'Consultá los profesionales y las pericias asignadas.'}</p></div></header>
          <section className="panel directory-panel">
            <form className="directory-add" onSubmit={addPerson}>
              <label>Nombre y apellido<input required value={personName} onChange={(event) => setPersonName(event.target.value)} placeholder="Nombre completo" /></label>
              <button className="primary" type="submit">+ {section === 'Pacientes' ? 'Nuevo paciente' : 'Nuevo perito'}</button>
            </form>
            {personError && <p role="alert" className="error">{personError}</p>}
            <div className="search directory-search"><input type="search" aria-label="Buscar por nombre" placeholder="Buscar por nombre" value={personQuery} onChange={(event) => setPersonQuery(event.target.value)} /></div>
            <div className="directory-grid">
              {people.filter((item) => item.name.toLowerCase().includes(personQuery.trim().toLowerCase())).map((item) => <button key={item.id} className="directory-person" aria-pressed={personId === item.id} onClick={() => setPersonId(item.id)}>
                <span className="person-avatar" aria-hidden="true">{item.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('')}</span>
                <strong>{item.name}</strong><span>Ver ficha →</span>
              </button>)}
            </div>
          </section>
          {person && <section className="panel directory-ficha">
            <div className="toolbar"><div><h2>{person.name}</h2><span>{personRecords.length} gestiones</span></div>
              <button className="primary" onClick={() => open(section === 'Pacientes' ? { ...blank, patientId: person.id } : { ...blank, category: 'Pericia', service: categories.Pericia[0], expertId: person.id })}>+ Nueva gestión</button>
            </div>
            {!personRecords.length && <p className="empty">Todavía no tiene gestiones asignadas.</p>}
            {personRecords.map((record) => <article className="ficha-record" key={record.id}>
              <div className="ficha-record-heading"><div><strong>{record.service}{record.detail && ' · ' + record.detail}</strong><small>{record.file || 'Sin expediente'} · {patientName(record.patientId)}{record.category === 'Pericia' && ' · ' + expertName(record.expertId)}</small></div><button className="edit" onClick={() => open(record)}>Editar</button></div>
              <div className="ficha-status"><span>{dateLabel(record.date)} {record.time}</span><StatusBadge value={record.attendance} />{record.category === 'Estudio médico' && <StatusBadge value={record.result} />}</div>
              <button className="case-link" onClick={() => showDetails(record)}>Ver detalles →</button>
              {record.notes && <p>{record.notes}</p>}
              {record.history.length > 0 && <details><summary>{record.history.length} turnos anteriores</summary><ul>{record.history.map((turn, index) => <li key={index}>{dateLabel(turn.date)} {turn.time} · {turn.attendance} · {turn.notified ? 'Avisado' : 'Aviso pendiente'}</li>)}</ul></details>}
            </article>)}
          </section>}
        </> : <>
        <header className="page-header">
          <div><h1>Seguimiento de turnos</h1><p>Pedidos, asistencia y resultados por expediente.</p></div>
          <button className="primary" onClick={() => open(categories[section] ? { ...blank, category: section, service: categories[section][0] } : blank)}><span aria-hidden="true">＋</span> Nueva gestión</button>
        </header>

        <div className="summary">
          {[
            ['Gestiones', records.length, '', '▤'],
            ['Sin turno', pending, 'pending', '◷'],
            ['Inasistencias', absent, 'absent', '×'],
            ['Reclamos y correcciones', claims, 'claims', '!'],
          ].map(([label, count, key, icon]) => (
            <button key={label} data-filter={key} aria-pressed={section === 'Todas' && filter === key} onClick={() => { setSection('Todas'); setFilter(key); setProviderFilter(''); setStageFilter('') }}>
              <span className="metric-icon" aria-hidden="true">{icon}</span>
              <div><span>{label}</span><strong>{count}</strong></div>
            </button>
          ))}
        </div>
        {section === 'Todas' && <NotificationPreview items={notifications} now={now} records={records} patientName={patientName} onOpen={showDetails} onCenter={openNotifications} />}

        <section className="panel" aria-labelledby="list-title">
          <div className="toolbar">
            <div><h2>{section === 'Todas' ? 'Gestiones' : navigation[section][1]}</h2>
              <span>{filtered.length} registros</span></div>
            <div className="search">
              <input type="search" aria-label="Buscar gestiones" placeholder="Buscar expediente, autos o prestador"
                value={query} onChange={(event) => setQuery(event.target.value)} />
            </div>
          </div>
          {(section === 'Todas' || section === 'Estudio médico' || section === 'Reclamos') && <div className="management-filters">
            <label>Prestador<select value={providerFilter} onChange={(event) => setProviderFilter(event.target.value)}><option value="">Todos</option>{categories['Estudio médico'].map((provider) => <option key={provider}>{provider}</option>)}</select></label>
            <label>Estado del turno<select value={stageFilter} onChange={(event) => setStageFilter(event.target.value)}><option value="">Todos</option>{appointmentStages.map((stage) => <option key={stage}>{stage}</option>)}</select></label>
            <label className="checkbox"><input type="checkbox" checked={filter === 'urgent'} onChange={(event) => setFilter(event.target.checked ? 'urgent' : '')} /> Solo urgentes</label>
          </div>}
          <div className="table-wrap">
            <table>
              <thead><tr><th>Paciente y expediente</th><th>Gestión</th><th>Perito / responsable</th><th>Turno</th><th>Asistencia</th><th>Resultado</th><th>Acción</th></tr></thead>
              <tbody>
                {filtered.map((record) => (
                  <tr key={record.id}>
                    <td><button className="patient-link" onClick={() => { setSection('Pacientes'); setPersonId(record.patientId); setPersonName(''); setPersonQuery(''); setPersonError('') }}>{patientName(record.patientId)}</button><small className="file-code">{record.file || 'Sin expediente'}</small>{record.caseName && <small>{record.caseName}</small>}</td>
                    <td><span className="service-name">{record.service}</span><small>{record.detail || record.category}</small>{record.urgent && <span className="urgent-label">! Urgente</span>}{record.jurisdiction && <small>{record.jurisdiction}</small>}</td>
                    <td>{record.category === 'Pericia' ? expertName(record.expertId) : record.owner || '—'}</td>
                    <td>{record.date
                      ? <><span className="appointment">{dateLabel(record.date)}{record.time && <span className="appointment-time">{record.time}</span>}</span>
                        <small className={'notice ' + (record.notified ? 'notified' : '')}>{record.notified ? 'Avisado' : 'Aviso pendiente'}</small></>
                      : <><StatusBadge value="Sin turno" /><small>{record.appointmentStage}</small></>}</td>
                    <td><StatusBadge value={record.attendance} /></td>
                    <td>{record.category === 'Estudio médico'
                      ? <><StatusBadge value={record.result} />{record.deliveredDate && <small>Entregado {dateLabel(record.deliveredDate)}</small>}{record.claimDate && <small>Reclamo {dateLabel(record.claimDate)}</small>}</>
                      : <span className="muted" title="No aplica">—</span>}</td>
                    <td><div className="case-actions"><button className="case-link" onClick={() => showDetails(record)}>Ver detalles <span aria-hidden="true">→</span></button><button className="edit" aria-label={'Editar ' + patientName(record.patientId) + ', ' + record.service} onClick={() => open(record)}>Editar</button></div></td>
                  </tr>
                ))}
                {!filtered.length && <tr><td colSpan="7" className="empty">No se encontraron gestiones.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
        </>}
      </main>

      {draft && <dialog className="management-dialog" ref={(element) => { if (element && !element.open) element.showModal() }} aria-labelledby="form-title" onCancel={() => setDraft(null)}>
        <form onSubmit={save}>
          <div className="form-header">
            <div>
              <h2 id="form-title">{draft.id ? 'Editar gestión' : 'Nueva gestión'}</h2>
              {previous && <p>{previous.file} · {patientName(previous.patientId)}</p>}
            </div>
            <button type="button" onClick={() => setDraft(null)} aria-label="Cerrar">×</button>
          </div>
          <nav className="form-navigation" aria-label="Secciones del formulario">
            {[
              ['management-info', 'Expediente'],
              ['management-turn', 'Turno'],
              ['management-attendance', 'Asistencia'],
              ...(draft.category === 'Estudio médico' ? [['management-results', 'Informe']] : []),
              ...(draft.service === 'Habana' ? [['management-finance', 'Pagos']] : []),
              ['management-notes', 'Notas'],
            ].map(([id, label]) => <button key={id} type="button" onClick={() => document.getElementById(id)?.scrollIntoView({ block: 'start', behavior: 'instant' })}>{label}</button>)}
          </nav>
          <div className="form-body">
            <fieldset id="management-info">
              <legend>Expediente y gestión</legend>
              <div className="fields">
                <label><span>N.º de expediente o carpeta {draft.service !== 'Habana' && <span className="required" aria-hidden="true">*</span>}</span>
                  <input autoFocus required={draft.service !== 'Habana'} name="file" placeholder={draft.service === 'Habana' ? 'Opcional si aún no se conoce' : 'Ej. 24518'} value={draft.file} onChange={change} /></label>
                <label><span>Paciente (AUTOS) <span className="required" aria-hidden="true">*</span></span>
                  <select required name="patientId" value={draft.patientId} onChange={change}><option value="">Seleccioná un paciente</option>{patients.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
                <label className="wide">Carátula adicional (opcional)<input name="caseName" placeholder="Ej. Pérez c/ ART" value={draft.caseName} onChange={change} /></label>
                <label>Tipo de gestión<select name="category" value={draft.category} onChange={change}>{Object.keys(categories).map((item) => <option key={item}>{item}</option>)}</select></label>
                <label>{draft.category === 'Estudio médico' ? 'Prestador o circuito' : 'Tipo de cita'}<select name="service" value={draft.service} onChange={change}>{categories[draft.category].map((item) => <option key={item}>{item}</option>)}</select></label>
                <label>{draft.category === 'Estudio médico' ? 'Estudio solicitado' : 'Detalle de la cita'}
                  <input name="detail" placeholder={draft.category === 'Estudio médico' ? 'Ej. Resonancia de rodilla' : 'Detalle adicional'} value={draft.detail} onChange={change} /></label>
                {draft.category === 'Pericia'
                  ? <label>Perito asignado<select name="expertId" value={draft.expertId} onChange={change}><option value="">Sin asignar</option>{experts.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
                  : <label>Responsable<input name="owner" placeholder="Nombre o equipo" value={draft.owner} onChange={change} /></label>}
                <label>Fuero<input name="jurisdiction" placeholder="Ej. Laboral" value={draft.jurisdiction} onChange={change} /></label>
                <label className="checkbox"><input type="checkbox" name="urgent" checked={draft.urgent} onChange={change} /> Marcar como urgente</label>
                {draft.service === 'Enfermedad profesional' && <label className="wide">Patología<input name="pathology" placeholder="Patología indicada en el pedido" value={draft.pathology} onChange={change} /></label>}
              </div>
            </fieldset>
            <fieldset id="management-turn">
              <legend>Pedido y turno</legend>
              <div className="fields dates">
                <label>Fecha del pedido<input type="date" name="requested" value={draft.requested} onChange={change} /></label>
                <label>Fecha del turno<input type="date" name="date" aria-describedby={!draft.date ? 'turn-help' : undefined} value={draft.date} onChange={change} /></label>
                <label>Hora del turno<input type="time" name="time" disabled={!draft.date} value={draft.time} onChange={change} /></label>
              </div>
              <div className="fields additional-fields">
                <label>Estado del turno<select name="appointmentStage" value={draft.appointmentStage} onChange={change}>{appointmentStages.map((stage) => <option key={stage}>{stage}</option>)}</select></label>
                <label>Fecha de recepción del turno<input type="date" name="receivedAppointment" value={draft.receivedAppointment} onChange={change} /></label>
                <label>Localidad<input name="locality" placeholder="Ej. CABA" value={draft.locality} onChange={change} /></label>
                <label>Modalidad<select name="modality" value={draft.modality} onChange={change}><option value="">Sin definir</option><option>Presencial</option><option>Virtual</option></select></label>
                <label className="wide">{draft.modality === 'Virtual' ? 'Enlace o medio de contacto' : 'Lugar o dirección'}<input name="location" placeholder={draft.modality === 'Virtual' ? 'Ej. Videollamada por WhatsApp' : 'Consultorio, dirección o centro médico'} value={draft.location} onChange={change} /></label>
              </div>
              {!draft.date && <p id="turn-help" className="field-help">Podés guardar la gestión sin turno. Al elegir una fecha se habilitan la hora, el aviso y la asistencia.</p>}
              {moved && <p className="field-help schedule-note" role="status">Al guardar, el turno del {dateLabel(previous.date)} {previous.time} quedará en el historial.</p>}
            </fieldset>
            <fieldset id="management-attendance">
              <legend>Asistencia y aviso</legend>
              <div className="fields">
                <label className="checkbox">
                  <input type="checkbox" name="notified" disabled={!draft.date} checked={draft.notified} onChange={change} />
                  <span>El turno ya fue avisado</span>
                </label>
                <label className="checkbox"><input type="checkbox" name="confirmed" disabled={!draft.date} checked={draft.confirmed} onChange={change} /> Turno confirmado</label>
                <label>Asistencia al turno<select name="attendance" disabled={!draft.date} value={draft.attendance} onChange={change}>{attendance.map((item) => <option key={item}>{item}</option>)}</select></label>
                {draft.category === 'Estudio médico' && <label>¿Se realizó el estudio?<select name="completed" value={draft.completed} onChange={change}><option>Sin registrar</option><option>Sí</option><option>No</option></select></label>}
              </div>
            </fieldset>
            {draft.category === 'Estudio médico' && <fieldset id="management-results">
              <legend>Resultados, reclamos y correcciones</legend>
              <div className="fields">
                <label>Estado del informe<select name="result" value={draft.result} onChange={change}>{resultOptions.map((item) => <option key={item}>{item}</option>)}</select></label>
                <label>Fecha de recepción del informe<input type="date" name="receivedDate" value={draft.receivedDate} onChange={change} /></label>
                <label>Fecha de entrega<input type="date" name="deliveredDate" value={draft.deliveredDate} onChange={change} /></label>
                <label>Fecha del reclamo<input type="date" name="claimDate" value={draft.claimDate} onChange={change} /></label>
                <label>Responsable del reclamo<input name="claimOwner" placeholder="Persona o equipo" value={draft.claimOwner} onChange={change} /></label>
                <label>Pedido de datos<input name="dataRequest" placeholder="Datos pendientes de solicitar" value={draft.dataRequest} onChange={change} /></label>
                <label className="wide">Correcciones pendientes<textarea name="correction" rows="2" placeholder="Ej. Corregir datos del informe" value={draft.correction} onChange={change} /></label>
              </div>
            </fieldset>}
            {draft.service === 'Habana' && <fieldset id="management-finance" className="finance-fields">
              <legend>Costos y pagos · Habana</legend>
              <div className="fields dates">
                <label>Costo del estudio (ARS)<input type="number" min="0" step="0.01" name="cost" placeholder="0,00" value={draft.cost} onChange={change} /></label>
                <label>Fecha de pago<input type="date" name="paymentDate" value={draft.paymentDate} onChange={change} /></label>
                <label>Costo de reprogramación (ARS)<input type="number" min="0" step="0.01" name="rescheduleCost" placeholder="0,00" value={draft.rescheduleCost} onChange={change} /></label>
              </div>
              <p className="field-help">Indicá 0 si no tuvo costo. Dejá el campo vacío si aún se desconoce el importe.</p>
            </fieldset>}
            <fieldset id="management-notes"><legend>Observaciones</legend><div className="fields"><label className="wide">Notas de seguimiento<textarea name="notes" rows="3" placeholder="Ej. Motivo de la reprogramación o próximo paso" value={draft.notes} onChange={change} /></label></div></fieldset>
            {draft.history.length > 0 && <section className="history"><h3>Turnos anteriores</h3><ul>{draft.history.map((item, index) => <li key={index}>{dateLabel(item.date)} {item.time} · {item.attendance} · {item.notified ? 'Avisado' : 'Aviso pendiente'}</li>)}</ul></section>}
            {error && <p role="alert" className="error">{error}</p>}
          </div>
          <footer className="form-footer">
            <small><span className="required">*</span> Campos obligatorios</small>
            <div><button type="button" onClick={() => setDraft(null)}>Cancelar</button><button className="primary" type="submit">Guardar gestión</button></div>
          </footer>
        </form>
      </dialog>}
    </div>
  )
}

export default App
