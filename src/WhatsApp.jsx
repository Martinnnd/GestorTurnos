import { useState } from 'react'
import { ownershipLabels } from './access.js'
import { advanceConversation, appointmentSchedule, canReply, canStartConversation, currentConversation, messageSignature, nextConversationEvent, receiveReply, replyOptions, startConversation } from './whatsapp.js'

const timestamp = new Intl.DateTimeFormat('es-AR', { dateStyle: 'short', timeStyle: 'short' })
const timeOnly = new Intl.DateTimeFormat('es-AR', { hour: '2-digit', minute: '2-digit' })

function Chat({ run }) {
  return <div className="whatsapp-chat">
    {!run?.messages.length ? <p className="whatsapp-empty">Iniciá la simulación para ver el primer aviso.</p> :
      run.messages.map((message, index) => <div key={index} className={'whatsapp-bubble ' + message.direction}>
        <p>{message.text}</p><small>{timeOnly.format(message.at)} {message.direction === 'outgoing' ? '✓✓' : ''}</small>
      </div>)}
  </div>
}

export default function WhatsApp({ records, patientName, onUpdate, onOpen, error }) {
  const [selectedId, setSelectedId] = useState(() => records.find(canStartConversation)?.id || records[0]?.id || '')
  const record = records.find((item) => item.id === selectedId) || records.find(canStartConversation) || records[0]
  const schedule = record && appointmentSchedule(record)
  const run = record && currentConversation(record)
  const next = record && nextConversationEvent(record)
  const past = record ? (record.whatsappRuns || []).filter((item) => item.key !== run?.key) : []
  const sent = (kind) => run?.messages.some((message) => message.kind === kind)
  const date = (at) => at == null ? 'Sin programar' : timestamp.format(at)

  return <div className="whatsapp-page">
    <header className="page-header"><div><h1>WhatsApp de turnos</h1><p>Simulá avisos automáticos, recordatorios y respuestas de los pacientes.</p></div><span className="whatsapp-mode">Modo simulación</span></header>
    <section className="panel whatsapp-selector">
      <label>Seleccionar gestión<select value={record?.id || ''} onChange={(event) => setSelectedId(event.target.value)}>
        {!records.length && <option value="">Sin gestiones disponibles</option>}
        {records.map((item) => <option key={item.id} value={item.id}>{patientName(item.patientId)} · {item.file || 'Sin expediente'} · {item.service}{item.detail ? ' · ' + item.detail : ''}</option>)}
      </select></label>
      {record && <div className="whatsapp-selected"><span className="ownership-tag">{ownershipLabels[record.belongsTo] || record.belongsTo}</span><button className="edit" onClick={() => onOpen(record)}>Ver expediente →</button></div>}
    </section>
    {error && <p className="error" role="alert">{error}</p>}
    {record && <div className="whatsapp-workspace">
      <section className="panel whatsapp-flow">
        <h2>Seguimiento automático</h2>
        <p className="field-help">Remitente: <strong>{messageSignature(record)}</strong></p>
        <div className="whatsapp-current">
          <div><span>Turno</span><strong>{date(schedule?.appointment)}</strong></div>
          <div><span>Asistencia</span><strong>{record.attendance}</strong></div>
          <div><span>Aviso</span><strong>{record.notified ? 'Avisado' : 'Pendiente'}</strong></div>
          <div><span>Reprogramación</span><strong>{record.needsReschedule ? 'Pendiente' : 'Sin solicitud'}</strong></div>
        </div>
        <ol className="whatsapp-timeline">
          {[
            ['notice', 'Aviso inicial', run?.messages.find((message) => message.kind === 'notice')?.at],
            ['reminder', 'Recordatorio · 42 horas antes', schedule?.reminder],
            ['followup', 'Consulta de asistencia · 24 horas después', schedule?.followup],
          ].map(([kind, label, at]) => <li key={kind} className={sent(kind) ? 'whatsapp-step-sent' : ''}>
            <span className="whatsapp-step-dot" aria-hidden="true">{sent(kind) ? '✓' : '◷'}</span>
            <div><strong>{label}</strong><small>{kind === 'notice' && !at ? 'Al activar el seguimiento' : date(at)}</small></div>
            <span className={'tag ' + (sent(kind) ? 'success' : 'neutral')}>{sent(kind) ? 'Enviado' : 'Pendiente'}</span>
          </li>)}
        </ol>
        {run && <p className="whatsapp-clock"><strong>Reloj simulado:</strong> {date(run.clock)}</p>}
        {!run && <button className="primary" disabled={!canStartConversation(record)} onClick={() => onUpdate(startConversation(record, patientName(record.patientId), Date.now()))}>Activar seguimiento y enviar aviso</button>}
        {next && <button className="primary" onClick={() => onUpdate(advanceConversation(record, patientName(record.patientId)))}>{next.kind === 'reminder' ? 'Simular 42 horas antes →' : 'Simular un día después del turno →'}</button>}
        {!schedule && <p className="field-help">Cargá la fecha y hora del turno para calcular los avisos.</p>}
        {schedule && !run && !canStartConversation(record) && <p className="field-help">Seleccioná un turno con asistencia pendiente y sin reprogramación pendiente para iniciar el circuito.</p>}
        {run?.reply && <p className="whatsapp-outcome">✓ Respuesta registrada: {run.reply}. La gestión quedó actualizada.</p>}
        {past.length > 0 && <details className="whatsapp-history"><summary>Conversaciones de turnos anteriores ({past.length})</summary>{past.map((conversation) => <section key={conversation.key}><p>{conversation.signature} · {date(conversation.schedule.appointment)}</p><Chat run={conversation} /></section>)}</details>}
      </section>
      <section className="panel whatsapp-phone">
        <div className="whatsapp-phone-header"><span className="whatsapp-avatar" aria-hidden="true">{patientName(record.patientId).split(' ').slice(0, 2).map((word) => word[0]).join('')}</span><div><strong>{patientName(record.patientId)}</strong><small>Contacto de demostración · WhatsApp</small></div></div>
        <Chat run={run} />
        <div className="whatsapp-reply">
          <h3>Simular respuesta del paciente</h3>
          <p className="field-help">{canReply(record) ? 'Elegí una respuesta. El estado del expediente se actualizará automáticamente.' : run?.reply ? 'La respuesta ya se registró.' : 'Se habilita después de la consulta de asistencia.'}</p>
          <div className="whatsapp-reply-options">{replyOptions.map((option) => <button key={option.id} className="edit" disabled={!canReply(record)} onClick={() => onUpdate(receiveReply(record, option.id))}>{option.label}</button>)}</div>
        </div>
      </section>
    </div>}
  </div>
}
