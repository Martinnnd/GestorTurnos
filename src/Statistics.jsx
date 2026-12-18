import { useState } from 'react'

const outcomes = [
  ['Asistió', '#16845b'],
  ['No asistió', '#bd3954'],
  ['Suspendido', '#ad6a19'],
  ['Pendiente', '#647993'],
]

const caseKey = (record) => record.file.trim().toLowerCase()
const percentFormat = new Intl.NumberFormat('es-AR', { style: 'percent', maximumFractionDigits: 1 })

function Chart({ title, description, totalLabel, rows }) {
  const total = rows.reduce((sum, row) => sum + row.count, 0)
  let counted = 0
  const segments = []
  for (const { count, color } of rows) {
    if (!count) continue
    const start = (counted / total) * 100
    counted += count
    segments.push(`${color} ${start}% ${(counted / total) * 100}%`)
  }
  return (
    <section className="panel stats-chart">
      <h2>{title}</h2>
      <p>{description}</p>
      <div className="stats-chart-content">
        <div className="stats-donut" style={total ? { backgroundImage: `conic-gradient(${segments.join(', ')})` } : undefined}>
          <div><strong>{total}</strong><span>{totalLabel}</span></div>
        </div>
        <ul className="stats-legend">
          {rows.map(({ label, count, color }) => (
            <li key={label}>
              <span className="stats-swatch" aria-hidden="true" style={{ backgroundColor: color }} />
              <span>{label}</span><strong>{count}</strong>
              <span className="stats-share">{total ? percentFormat.format(count / total) : '—'}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export default function Statistics({ records }) {
  const [selectedCase, setSelectedCase] = useState('')
  const cases = new Map()
  for (const record of records) {
    if (!cases.has(caseKey(record))) cases.set(caseKey(record), record)
  }
  const selected = cases.has(selectedCase) ? selectedCase : ''
  const scope = selected ? records.filter((record) => caseKey(record) === selected) : records
  const appointments = scope.flatMap((record) => record.date ? [...record.history, record] : record.history)
  const attendanceRows = outcomes.map(([label, color]) => ({
    label,
    color,
    count: appointments.filter((turn) => turn.attendance === label).length,
  }))
  const attended = attendanceRows[0].count
  const resolved = attended + attendanceRows[1].count
  const rescheduled = scope.filter((record) => record.history.length > 0).length
  const changes = scope.reduce((total, record) => total + record.history.length, 0)
  const rate = resolved ? percentFormat.format(attended / resolved) : '—'

  return (
    <div className="stats-page">
      <header className="page-header">
        <div><h1>Estadísticas</h1><p>Asistencia y reprogramaciones por expediente.</p></div>
      </header>
      <div className="panel stats-scope">
        <label className="stats-scope-label">Filtrar por expediente o carpeta
          <select value={selected} onChange={(event) => setSelectedCase(event.target.value)}>
            <option value="">Todos los expedientes</option>
            {[...cases.entries()].sort(([a], [b]) => a.localeCompare(b, 'es', { numeric: true })).map(([key, record]) => (
              <option key={key} value={key}>{record.file} · {record.caseName}</option>
            ))}
          </select>
        </label>
        <div className="stats-scope-totals" aria-live="polite">
          <div><strong>{scope.length}</strong><span>Gestiones</span></div>
          <div><strong>{appointments.length}</strong><span>Turnos registrados</span></div>
        </div>
      </div>
      <dl className="stats-metrics">
        <div><dt>Asistencias</dt><dd>{attended}</dd></div>
        <div><dt>Inasistencias</dt><dd>{attendanceRows[1].count}</dd></div>
        <div><dt>Cambios de turno</dt><dd>{changes}</dd></div>
        <div><dt>Tasa de asistencia</dt><dd>{rate}</dd><small>Sobre asistencias e inasistencias</small></div>
      </dl>
      <div className="stats-charts">
        <Chart title="Asistencia a los turnos" totalLabel="turnos" description="Incluye el turno actual y los turnos guardados en el historial." rows={attendanceRows} />
        <Chart title="Reprogramaciones" totalLabel="gestiones" description="Gestiones con al menos un cambio de fecha u hora registrado. También incluye turnos que se quitaron." rows={[
          { label: 'Con cambios', count: rescheduled, color: '#7253b7' },
          { label: 'Sin cambios', count: scope.length - rescheduled, color: '#647993' },
        ]} />
      </div>
    </div>
  )
}
