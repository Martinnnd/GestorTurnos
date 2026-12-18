import { useState } from 'react'
import Statistics from './Statistics.jsx'
import './App.css'

const categories = {
  'Estudio médico': ['Ivaldi', 'Habana', 'Enfermedad profesional'],
  'Pericia': ['Vista médica', 'Vista psicológica', 'Psicodiagnóstico'],
  'SRT': ['SRT'],
}
const attendance = ['Pendiente', 'Asistió', 'No asistió', 'Suspendido']
const results = ['Pendiente', 'A reclamar', 'Recibido', 'Entregado']
const statusStyles = {
  Pendiente: ['neutral', '◷'],
  'Asistió': ['success', '✓'],
  'No asistió': ['danger', '×'],
  Suspendido: ['warning', 'Ⅱ'],
  'A reclamar': ['claim', '!'],
  Recibido: ['info', '↓'],
  Entregado: ['success', '✓'],
  'Sin turno': ['warning', '–'],
}
const navigation = {
  Todas: ['▦', 'Panel general'],
  'Estudio médico': ['✚', 'Estudios médicos'],
  Pericia: ['◇', 'Pericias'],
  SRT: ['▤', 'SRT'],
  Estadísticas: ['▥', 'Estadísticas'],
}
const storageKey = 'petracca-gestiones-demo-v1'
const blank = {
  file: '', caseName: '', category: 'Estudio médico', service: 'Ivaldi',
  detail: '', owner: '', requested: '', date: '', time: '', notified: false,
  attendance: 'Pendiente', result: 'Pendiente', notes: '', history: [],
}
const sample = Array.from({ length: 24 }, (_, index) => {
  const category = index < 15 ? 'Estudio médico' : index < 22 ? 'Pericia' : 'SRT'
  const services = categories[category]
  return {
    ...blank,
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
    result: category === 'Estudio médico' && index % 5 && index % 4 === 1
      ? results[1 + index % 3]
      : 'Pendiente',
  }
})

function loadRecords() {
  try {
    const stored = localStorage.getItem(storageKey)
    return stored ? JSON.parse(stored) : sample
  } catch {
    return sample
  }
}

function dateLabel(date) {
  return date ? date.split('-').reverse().join('/') : 'Sin turno'
}

function StatusBadge({ value }) {
  const [tone, icon] = statusStyles[value]
  return <span className={'tag ' + tone}><span className="tag-icon" aria-hidden="true">{icon}</span>{value}</span>
}

function App() {
  const [records, setRecords] = useState(loadRecords)
  const [section, setSection] = useState('Todas')
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('')
  const [draft, setDraft] = useState(null)
  const [error, setError] = useState('')

  const pending = records.filter((record) => !record.date).length
  const absent = records.filter((record) => record.attendance === 'No asistió').length
  const claims = records.filter((record) => record.result === 'A reclamar').length
  const previous = records.find((record) => record.id === draft?.id)
  const moved = previous?.date && (previous.date !== draft.date || previous.time !== draft.time)
  const filtered = records.filter((record) => {
    const searchable = [record.file, record.caseName, record.service, record.detail, record.owner]
      .join(' ').toLowerCase()
    return (section === 'Todas' || record.category === section)
      && searchable.includes(query.trim().toLowerCase())
      && (filter !== 'pending' || !record.date)
      && (filter !== 'absent' || record.attendance === 'No asistió')
      && (filter !== 'claims' || record.result === 'A reclamar')
  })

  function open(record) {
    setError('')
    setDraft(record)
  }

  function save(event) {
    event.preventDefault()
    if (!draft.file.trim() || !draft.caseName.trim()) {
      setError('Completá el expediente y los autos.')
      return
    }
    const next = {
      ...draft,
      id: draft.id || crypto.randomUUID(),
      file: draft.file.trim(),
      caseName: draft.caseName.trim(),
      time: draft.date ? draft.time : '',
    }
    if (moved) {
      next.history = [...previous.history, {
        date: previous.date, time: previous.time, attendance: previous.attendance, notified: previous.notified,
      }]
    }
    const updated = previous ? records.map((record) => record.id === next.id ? next : record) : [next, ...records]
    try {
      localStorage.setItem(storageKey, JSON.stringify(updated))
      setRecords(updated)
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
      }
      if (name === 'date' || name === 'time') {
        next.notified = false
        next.attendance = 'Pendiente'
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
        <nav aria-label="Gestiones">
          {Object.entries(navigation).map(([item, [icon, label]]) => (
            <button key={item} className={section === item ? 'active' : ''} aria-pressed={section === item}
              aria-label={label} title={sidebarCollapsed ? label : undefined}
              onClick={() => { setSection(item); setFilter('') }}>
              <span className="nav-icon" aria-hidden="true">{icon}</span>
              <span className="nav-label">{label}</span>
            </button>
          ))}
        </nav>
        <p className="demo"><span className="demo-dot" aria-hidden="true" /> Demo local · datos ficticios</p>
      </aside>

      <main>
        {section === 'Estadísticas' ? <Statistics records={records} /> : <>
        <header className="page-header">
          <div><h1>Seguimiento de turnos</h1><p>Pedidos, asistencia y resultados por expediente.</p></div>
          <button className="primary" onClick={() => open(blank)}><span aria-hidden="true">＋</span> Nueva gestión</button>
        </header>

        <div className="summary">
          {[
            ['Gestiones', records.length, '', '▤'],
            ['Sin turno', pending, 'pending', '◷'],
            ['Inasistencias', absent, 'absent', '×'],
            ['Estudios a reclamar', claims, 'claims', '!'],
          ].map(([label, count, key, icon]) => (
            <button key={label} data-filter={key} aria-pressed={section === 'Todas' && filter === key} onClick={() => { setSection('Todas'); setFilter(key) }}>
              <span className="metric-icon" aria-hidden="true">{icon}</span>
              <div><span>{label}</span><strong>{count}</strong></div>
            </button>
          ))}
        </div>

        <section className="panel" aria-labelledby="list-title">
          <div className="toolbar">
            <div><h2>{section === 'Todas' ? 'Gestiones' : section === 'Estudio médico' ? 'Estudios médicos' : section === 'Pericia' ? 'Pericias' : 'SRT'}</h2>
              <span>{filtered.length} registros</span></div>
            <div className="search">
              <input type="search" aria-label="Buscar gestiones" placeholder="Buscar expediente, autos o prestador"
                value={query} onChange={(event) => setQuery(event.target.value)} />
            </div>
          </div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Expediente y autos</th><th>Gestión</th><th>Turno</th><th>Asistencia</th><th>Resultado</th><th>Acción</th></tr></thead>
              <tbody>
                {filtered.map((record) => (
                  <tr key={record.id}>
                    <td><strong>{record.caseName}</strong><small className="file-code">{record.file}</small></td>
                    <td><span className="service-name">{record.service}</span><small>{record.detail || record.category}</small></td>
                    <td>{record.date
                      ? <><span className="appointment">{dateLabel(record.date)}{record.time && <span className="appointment-time">{record.time}</span>}</span>
                        <small className={'notice ' + (record.notified ? 'notified' : '')}>{record.notified ? 'Avisado' : 'Aviso pendiente'}</small></>
                      : <StatusBadge value="Sin turno" />}</td>
                    <td><StatusBadge value={record.attendance} /></td>
                    <td>{record.category === 'Estudio médico'
                      ? <StatusBadge value={record.result} />
                      : <span className="muted" title="No aplica">—</span>}</td>
                    <td><button className="edit" aria-label={'Editar ' + record.caseName + ', ' + record.service} onClick={() => open(record)}>Editar</button></td>
                  </tr>
                ))}
                {!filtered.length && <tr><td colSpan="6" className="empty">No se encontraron gestiones.</td></tr>}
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
              {previous && <p>{previous.file} · {previous.caseName}</p>}
            </div>
            <button type="button" onClick={() => setDraft(null)} aria-label="Cerrar">×</button>
          </div>
          <div className="form-body">
            <fieldset>
              <legend>Expediente y gestión</legend>
              <div className="fields">
                <label><span>N.º de expediente o carpeta <span className="required" aria-hidden="true">*</span></span>
                  <input autoFocus required name="file" placeholder="Ej. 24518" value={draft.file} onChange={change} /></label>
                <label><span>Autos o carátula <span className="required" aria-hidden="true">*</span></span>
                  <input required name="caseName" placeholder="Ej. Pérez c/ ART" value={draft.caseName} onChange={change} /></label>
                <label>Tipo de gestión<select name="category" value={draft.category} onChange={change}>{Object.keys(categories).map((item) => <option key={item}>{item}</option>)}</select></label>
                <label>{draft.category === 'Estudio médico' ? 'Prestador o circuito' : 'Tipo de cita'}<select name="service" value={draft.service} onChange={change}>{categories[draft.category].map((item) => <option key={item}>{item}</option>)}</select></label>
                <label>{draft.category === 'Estudio médico' ? 'Estudio solicitado' : 'Detalle de la cita'}
                  <input name="detail" placeholder={draft.category === 'Estudio médico' ? 'Ej. Resonancia de rodilla' : 'Detalle adicional'} value={draft.detail} onChange={change} /></label>
                <label>{draft.category === 'Pericia' ? 'Perito' : 'Responsable'}
                  <input name="owner" placeholder="Nombre o equipo" value={draft.owner} onChange={change} /></label>
              </div>
            </fieldset>
            <fieldset>
              <legend>Pedido y turno</legend>
              <div className="fields dates">
                <label>Fecha del pedido<input type="date" name="requested" value={draft.requested} onChange={change} /></label>
                <label>Fecha del turno<input type="date" name="date" aria-describedby={!draft.date ? 'turn-help' : undefined} value={draft.date} onChange={change} /></label>
                <label>Hora del turno<input type="time" name="time" disabled={!draft.date} value={draft.time} onChange={change} /></label>
              </div>
              {!draft.date && <p id="turn-help" className="field-help">Podés guardar la gestión sin turno. Al elegir una fecha se habilitan la hora, el aviso y la asistencia.</p>}
              {moved && <p className="field-help schedule-note" role="status">Al guardar, el turno del {dateLabel(previous.date)} {previous.time} quedará en el historial.</p>}
            </fieldset>
            <fieldset>
              <legend>Seguimiento</legend>
              <div className="fields">
                <label className="checkbox wide">
                  <input type="checkbox" name="notified" disabled={!draft.date} checked={draft.notified} onChange={change} />
                  <span>El turno ya fue avisado</span>
                </label>
                <label>Asistencia al turno<select name="attendance" disabled={!draft.date} value={draft.attendance} onChange={change}>{attendance.map((item) => <option key={item}>{item}</option>)}</select></label>
                {draft.category === 'Estudio médico' && <label>Estado del resultado<select name="result" value={draft.result} onChange={change}>{results.map((item) => <option key={item}>{item}</option>)}</select></label>}
                <label className="wide">Observaciones<textarea name="notes" rows="3" placeholder="Ej. Motivo de la reprogramación o próximo paso" value={draft.notes} onChange={change} /></label>
              </div>
            </fieldset>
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
