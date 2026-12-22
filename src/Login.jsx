import { useState } from 'react'
import { accounts, studioName } from './access.js'

export default function Login({ onLogin }) {
  const [selected, setSelected] = useState('valentina')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  function submit(event) {
    event.preventDefault()
    if (password !== 'demo123') {
      setError('La contraseña de demostración es demo123.')
      return
    }
    onLogin(accounts[selected])
  }

  return <main className="login-page">
    <section className="login-brand">
      <div className="login-brand-inner">
        <span className="mark login-mark">P</span>
        <h1>{studioName}</h1>
        <p>Gestión de estudios médicos y pericias</p>
      </div>
    </section>
    <section className="login-content">
      <form className="login-form" onSubmit={submit}>
        <h2>Iniciar sesión</h2>
        <p>Seleccioná tu usuario para acceder al gestor.</p>
        <div className="login-accounts" role="group" aria-label="Usuario">
          {Object.values(accounts).map((account) => <button type="button" className="login-account" key={account.id} aria-pressed={selected === account.id} onClick={() => { setSelected(account.id); setError('') }}>
            <span className="login-avatar">{account.initials}</span>
            <span><strong>{account.name}</strong><small>{account.role}</small></span>
            <span className="login-radio" aria-hidden="true" />
          </button>)}
        </div>
        <label>Contraseña<input type="password" required autoComplete="current-password" value={password} onChange={(event) => { setPassword(event.target.value); setError('') }} placeholder="Ingresá tu contraseña" /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit" className="primary login-submit">Ingresar al sistema →</button>
        <div className="login-demo"><strong>Modo demostración</strong><p>Contraseña de prueba para ambos usuarios: <code>demo123</code></p></div>
      </form>
    </section>
  </main>
}
