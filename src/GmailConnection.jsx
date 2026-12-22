import { useEffect, useState } from 'react'
import { gmailScope, gmailSubject } from './gmail.js'

export default function GmailConnection({ connected, status, onConnect, onDisconnect, onRefresh }) {
  const [clientId, setClientId] = useState(import.meta.env.VITE_GMAIL_CLIENT_ID || '')
  const [loaded, setLoaded] = useState(Boolean(window.google?.accounts?.oauth2))
  const [error, setError] = useState('')
  useEffect(() => {
    if (window.google?.accounts?.oauth2) return
    let script = document.getElementById('google-identity-services')
    if (!script) {
      script = document.createElement('script')
      script.id = 'google-identity-services'
      script.src = 'https://accounts.google.com/gsi/client'
      script.async = true
      document.head.appendChild(script)
    }
    const ready = () => setLoaded(true)
    const failed = () => setError('No se pudo cargar la conexión con Google.')
    script.addEventListener('load', ready)
    script.addEventListener('error', failed)
    return () => {
      script.removeEventListener('load', ready)
      script.removeEventListener('error', failed)
    }
  }, [])

  function authorize() {
    const id = clientId.trim()
    if (!/^\d+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(id)) {
      setError('Ingresá el ID de cliente OAuth completo de Google Cloud, incluyendo los números y el guion inicial.')
      return
    }
    if (!window.google?.accounts?.oauth2) {
      setError('Esperá a que se cargue la conexión con Google.')
      return
    }
    setError('')
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: id,
      scope: gmailScope,
      callback: (response) => {
        if (response.error || !response.access_token) {
          setError(response.error === 'access_denied'
            ? 'No se autorizó el acceso a Gmail. Comprobá que estés usando el usuario de prueba de Google Cloud.'
            : 'No se pudo autorizar la lectura de Gmail.' + (response.error ? ' Código: ' + response.error : ''))
          return
        }
        if (!window.google.accounts.oauth2.hasGrantedAllScopes(response, gmailScope)) {
          setError('La cuenta no autorizó el permiso de lectura solicitado.')
          return
        }
        onConnect(response.access_token)
      },
      error_callback: ({ type }) => setError({
        popup_failed_to_open: 'El navegador bloqueó la ventana emergente de Google. Permití las ventanas emergentes para este sitio y volvé a intentar.',
        popup_closed: 'La ventana de Google se cerró antes de completar la autorización. Volvé a conectar y completá el consentimiento.',
      }[type] || 'Google no pudo completar la autorización. Verificá el ID de cliente y el origen autorizado: ' + window.location.origin),
    })
    client.requestAccessToken({ prompt: 'select_account' })
  }

  return <section className="panel gmail-connection">
    <div className="gmail-heading">
      <div><h2>Prueba con Gmail real</h2><p>Conectá una cuenta de prueba para recibir correos con el asunto {gmailSubject}.</p></div>
      <span className={'tag ' + (connected ? 'success' : 'neutral')}>{connected ? 'Conectado' : 'Sin conexión'}</span>
    </div>
    {connected ? <div className="gmail-actions"><button className="primary" onClick={onRefresh}>Actualizar bandeja</button><button className="edit" onClick={onDisconnect}>Desconectar Gmail</button></div> :
      <div className="gmail-actions">
        <label>ID de cliente OAuth (Google Cloud)<input value={clientId} onChange={(event) => setClientId(event.target.value)} placeholder="…apps.googleusercontent.com" /></label>
        <button className="primary" disabled={!loaded} onClick={authorize}>Conectar Gmail</button>
      </div>}
    {status && <p className="field-help" role="status">{status}</p>}
    {error && <p className="error" role="alert">{error}</p>}
    {!connected && <p className="field-help">Origen de JavaScript que debe estar autorizado en Google Cloud: {window.location.origin}</p>}
    <details><summary>Formato del correo de prueba</summary><p>Enviá un correo a la cuenta conectada con datos inventados y este formato.</p><pre>{gmailSubject + ' Turno confirmado\n\nPaciente: Natalia Demo\nExpediente: DEMO-GMAIL-01\nPertenece a: WG\nTipo de gestión: Estudio médico\nPrestador o cita: Ivaldi\nEstudio o detalle: RMN de rodilla\nFecha del turno: 28/12/2026\nHora: 10:30\nLocalidad: CABA\nModalidad: Presencial\nLugar: Centro médico de prueba\nUrgente: Sí'}</pre></details>
  </section>
}
