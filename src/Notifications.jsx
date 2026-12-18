import { useState } from 'react'
import { isDue, localDateTime } from './notifications.js'

const dateFormat = new Intl.DateTimeFormat('es-AR', { dateStyle: 'short', timeStyle: 'short' })

function deadline(item, now) {
  if (!item.due) return 'Sin vencimiento'
  return (isDue(item, now) && !item.completed ? 'Vencido · ' : '') + dateFormat.format(new Date(item.due))
}

function NotificationItem({ item, record, patientName, now, onOpen, onToggle, onEdit }) {
  return <article className={'notification-item' + (item.completed ? ' notification-done' : '')}>
    <div className={'notification-symbol ' + (item.priority === 'Alta' ? 'notification-high' : '')} aria-hidden="true">{item.completed ? '✓' : item.priority === 'Alta' ? '!' : '◷'}</div>
    <div className="notification-content">
      <div className="notification-heading">
        <h3>{item.title}</h3>
        <span className={'notification-priority ' + (item.priority === 'Alta' ? 'notification-high' : '')}>{item.priority === 'Alta' ? 'Prioridad alta' : 'Prioridad normal'}</span>
      </div>
      <p>{item.description || 'Sin observaciones'}</p>
      <div className="notification-meta">
        <span>{item.source === 'automatic' ? 'Aviso automático' : 'Recordatorio personal'}</span>
        <span className={isDue(item, now) && !item.completed ? 'notification-overdue' : ''}>{deadline(item, now)}</span>
        {record && <span>{patientName(record.patientId)} · {record.file || 'Sin expediente'}</span>}
      </div>
    </div>
    <div className="notification-actions">
      {record && <button className="case-link" onClick={() => onOpen(record)}>Ver gestión →</button>}
      {item.source === 'manual' && <button className="edit" onClick={() => onEdit(item)}>Editar</button>}
      <button className="edit" onClick={() => onToggle(item)}>{item.completed ? 'Reabrir' : item.source === 'automatic' ? 'Marcar revisado' : 'Completar'}</button>
    </div>
  </article>
}

export function NotificationPreview({ items, now, records, patientName, onOpen, onCenter }) {
  const top = items.filter((item) => !item.completed).slice(0, 3)
  return <section className="panel notification-preview">
    <div className="toolbar"><div><h2>Atención prioritaria</h2><span>Recordatorios y avisos pendientes</span></div>
      <button className="case-link" onClick={onCenter}>Ver todos →</button>
    </div>
    {!top.length ? <p className="empty">No hay avisos pendientes.</p> : <div className="notification-preview-grid">
      {top.map((item) => {
        const record = records.find((entry) => entry.id === item.recordId)
        return <button key={item.id} className={'notification-preview-card' + (item.priority === 'Alta' ? ' priority-card' : '')}
          onClick={() => record ? onOpen(record) : onCenter()}>
          <span className={'notification-symbol ' + (item.priority === 'Alta' ? 'notification-high' : '')} aria-hidden="true">{item.priority === 'Alta' ? '!' : '◷'}</span>
          <span className="notification-preview-text"><strong>{item.title}</strong><small>{record ? patientName(record.patientId) + ' · ' + (record.file || 'Sin expediente') : deadline(item, now)}</small></span>
          <span aria-hidden="true">→</span>
        </button>
      })}
    </div>}
  </section>
}

export default function Notifications({ items, records, patientName, now, onSave, onToggle, onOpen, error, onClearError }) {
  const [filter, setFilter] = useState('pending')
  const [draft, setDraft] = useState(null)
  const pending = items.filter((item) => !item.completed)
  const visible = items.filter((item) => filter === 'done' ? item.completed : filter === 'urgent' ? !item.completed && item.priority === 'Alta' : filter === 'due' ? !item.completed && isDue(item, now) : !item.completed)

  function start(item) {
    onClearError()
    setDraft(item || {
      title: '', description: '', priority: 'Normal', due: localDateTime(new Date(now + 3600000)),
      recordId: '', completed: false, source: 'manual',
    })
  }

  function change(event) {
    const { name, value } = event.target
    setDraft((current) => ({ ...current, [name]: value }))
  }

  function submit(event) {
    event.preventDefault()
    const title = draft.title.trim()
    if (!title) return
    if (onSave({ ...draft, title, description: draft.description.trim(), id: draft.id || crypto.randomUUID() })) setDraft(null)
  }

  return <div className="notifications-page">
    <header className="page-header"><div><h1>Notificaciones</h1><p>Organizá tus pendientes y atendé primero las gestiones urgentes.</p></div>
      <button className="primary" onClick={() => start()}>＋ Nuevo recordatorio</button>
    </header>
    <div className="notification-metrics">
      {[
        ['pending', 'Pendientes', pending.length],
        ['urgent', 'Prioridad alta', pending.filter((item) => item.priority === 'Alta').length],
        ['due', 'Vencidos', pending.filter((item) => isDue(item, now)).length],
        ['done', 'Resueltos / revisados', items.filter((item) => item.completed).length],
      ].map(([key, label, count]) => <button key={key} className="panel notification-metric" data-kind={key} aria-pressed={filter === key} onClick={() => setFilter(key)}><span>{label}</span><strong>{count}</strong></button>)}
    </div>
    {error && <p className="error" role="alert">{error}</p>}
    <section className="panel notification-list">
      <div className="toolbar"><div><h2>{{ pending: 'Pendientes', urgent: 'Prioridad alta', due: 'Vencidos', done: 'Resueltos y revisados' }[filter]}</h2><span>{visible.length} avisos</span></div></div>
      {visible.length ? visible.map((item) => <NotificationItem key={item.id} item={item} now={now}
        record={records.find((record) => record.id === item.recordId)} patientName={patientName} onOpen={onOpen} onToggle={onToggle} onEdit={start} />)
        : <p className="empty">No hay avisos en esta categoría.</p>}
    </section>
    {draft && <dialog className="management-dialog reminder-dialog" ref={(element) => { if (element && !element.open) element.showModal() }} aria-labelledby="reminder-title" onCancel={() => setDraft(null)}>
      <form onSubmit={submit}>
        <div className="form-header"><div><h2 id="reminder-title">{draft.id ? 'Editar recordatorio' : 'Nuevo recordatorio'}</h2><p>Definí la tarea, el vencimiento y la prioridad.</p></div><button type="button" onClick={() => setDraft(null)} aria-label="Cerrar">×</button></div>
        <div className="form-body"><fieldset><legend>Datos del recordatorio</legend><div className="fields">
          <label className="wide">Título<input autoFocus required name="title" value={draft.title} onChange={change} placeholder="Ej. Reclamar resultado de resonancia" /></label>
          <label>Fecha y hora<input name="due" type="datetime-local" required value={draft.due} onChange={change} /></label>
          <label>Prioridad<select name="priority" value={draft.priority} onChange={change}><option>Normal</option><option>Alta</option></select></label>
          <label className="wide">Vincular gestión (opcional)<select name="recordId" value={draft.recordId} onChange={change}><option value="">Sin gestión vinculada</option>{records.map((record) => <option key={record.id} value={record.id}>{patientName(record.patientId)} · {record.file || 'Sin expediente'} · {record.service}{record.detail ? ' · ' + record.detail : ''}</option>)}</select></label>
          <label className="wide">Descripción<textarea name="description" rows="3" value={draft.description} onChange={change} placeholder="Qué hay que hacer o recordar" /></label>
        </div></fieldset>{error && <p className="error" role="alert">{error}</p>}</div>
        <footer className="form-footer"><small>Se guarda en este navegador.</small><div><button type="button" onClick={() => setDraft(null)}>Cancelar</button><button className="primary" type="submit">Guardar recordatorio</button></div></footer>
      </form>
    </dialog>}
  </div>
}
