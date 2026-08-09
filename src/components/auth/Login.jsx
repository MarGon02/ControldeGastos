import { useState } from 'react'
import { supabase } from '../../lib/supabase'
import { a } from './estilosAuth'

export default function Login({ irARegistro }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState(null)

  async function entrar(e) {
    e.preventDefault()
    setCargando(true)
    setError(null)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) setError(error.message)
    setCargando(false)
  }

  return (
    <div style={a.contenedor}>
      <div style={a.tarjeta}>
        <h1 style={a.titulo}>Hola de nuevo</h1>
        <p style={a.subtitulo}>Inicia sesion para continuar</p>

        <form onSubmit={entrar} style={a.form}>
          <label style={a.label}>
            Correo
            <input style={a.input} type="email" placeholder="ejemplo@mail.com"
              value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          <label style={a.label}>
            Contrasena
            <input style={a.input} type="password" placeholder="Tu contrasena"
              value={password} onChange={(e) => setPassword(e.target.value)} required />
          </label>

          {error && <p style={a.error}>{error}</p>}

          <button style={a.boton} type="submit" disabled={cargando}>
            {cargando ? 'Entrando...' : 'Entrar'}
          </button>
        </form>

        <p style={a.pie}>
          No tenes cuenta?{' '}
          <button style={a.enlace} onClick={irARegistro}>Crea una</button>
        </p>
      </div>
    </div>
  )
}
