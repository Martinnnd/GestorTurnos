import { useState } from 'react'
import { ownershipLabels } from './access.js'
import { extractMail } from './mail.js'
import GmailConnection from './GmailConnection.jsx'

export default function MailInbox({ mails, records, account, onReceive, onImport, onOpen, error, gmail }) {
  const [selectedId, setSelectedId] = useState('')
  const [owner, setOwner] = useState(account.scope === 'ALL' ? 'ESTUDIO' : account.scope)
  const sorted = [...mails].sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))
  const selected = sorted.find((mail) => mail.id === selectedId) || sorted[0]
  const extracted = selected ? extractMail(selected) : null
  const imported = selected && records.find((record) => record.sourceMailId === selected.id)
  const dateLabel = (value) => value ? value.split('-').reverse().join('/') : 'Sin detectar'
  const pending = mails.filter((mail) => !mail.importedId && !records.some((record) => record.sourceMailId === mail.id)).length

  function receive() {
    const mail = onReceive(owner)
    if (mail) {
      setSelectedId(mail.id)
      onImport(mail)
    }
  }

  return <div className="mail-page">
    <header className="page-header"><div><h1>Correo de turnos</h1><p>Recibí pedidos y citas, extraé sus datos y revisá la gestión antes de guardarla.</p></div>
      <button className="primary" onClick={receive}>＋ Simular llegada de correo</button>
    </header>
    {account.scope === 'ALL' && <GmailConnection {...gmail} />}
    <div className="panel mail-controls">
      <div><h2>Bandeja de entrada</h2><p>{pending} correos pendientes de gestionar · {mails.length} recibidos</p></div>
      {account.scope === 'ALL' && <label>Destinatario de la simulación<select value={owner} onChange={(event) => setOwner(event.target.value)}>{Object.entries(ownershipLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>}
    </div>
    {error && <p className="error" role="alert">{error}</p>}
    <div className="mail-workspace">
      <section className="panel mail-list" aria-label="Correos recibidos">
        {sorted.length ? sorted.map((mail) => {
          const done = Boolean(mail.importedId || records.some((record) => record.sourceMailId === mail.id))
          return <button className="mail-list-item" key={mail.id} aria-pressed={selected?.id === mail.id} onClick={() => setSelectedId(mail.id)}>
            <div><strong>{mail.sender}</strong><span className={'tag ' + (done ? 'success' : 'info')}>{done ? 'Gestionado' : 'Pendiente'}</span></div>
            <p>{mail.subject}</p><small>{ownershipLabels[mail.belongsTo] || mail.belongsTo} · {dateLabel(mail.receivedAt.slice(0, 10))}</small>
          </button>
        }) : <p className="empty">No hay correos recibidos.</p>}
      </section>
      {selected && <section className="panel mail-message">
        <div className="mail-message-header"><h2>{selected.subject}</h2><p>{selected.from}</p><small>{selected.source === 'gmail' ? 'Gmail · prueba real' : 'Correo simulado'} · Para {ownershipLabels[selected.belongsTo]} · {dateLabel(selected.receivedAt.slice(0, 10))} {selected.receivedAt.slice(11)}</small></div>
        <div className="mail-body">{selected.body}</div>
        <div className="mail-extraction">
          <h3>Datos detectados automáticamente</h3>
          <dl>{[
            ['Paciente', extracted.patient], ['Expediente', extracted.file],
            ['Gestión', extracted.category], ['Prestador / cita', extracted.service],
            ['Estudio o detalle', extracted.detail], ['Fecha', dateLabel(extracted.date)],
            ['Hora', extracted.time], ['Localidad', extracted.locality],
            ['Perito / responsable', extracted.expert || extracted.owner], ['Urgente', extracted.urgent ? 'Sí' : 'No'],
          ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || 'Sin detectar'}</dd></div>)}</dl>
          {imported ? <button className="case-link" onClick={() => onOpen(imported)}>Ver gestión creada →</button> : selected.importedId ? <span className="tag success">Correo gestionado</span> : <button className="primary" onClick={() => onImport(selected)}>Crear gestión desde correo →</button>}
          <p className="field-help">{selected.source === 'gmail' ? 'Mensaje recibido de la cuenta Gmail autorizada. Revisá los datos antes de guardar.' : 'Correo ficticio de demostración.'}</p>
        </div>
      </section>}
    </div>
  </div>
}
