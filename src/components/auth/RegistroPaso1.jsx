import { useState } from 'react'
import { a } from './estilosAuth'
import Logo from './Logo'

export default function RegistroPaso1({ datos, setDatos, siguiente, irALogin }) {
  const [repetir, setRepetir] = useState('')
  const [error, setError] = useState(null)

  function continuar(e) {
    e.preventDefault()
    setError(null)

    if (datos.password.length < 6) {
      setError('La contrasena debe tener al menos 6 caracteres.')
      return
    }
    if (datos.password !== repetir) {
      setError('Las contrasenas no coinciden.')
      return
    }
    siguiente()
  }

  return (
    <div style={a.contenedor}>
      <div style={a.tarjeta}>
        <div style={a.cabeceraLogo}>
          <span style={{ width: 28 }} />
          <Logo tamano={38} />
          <span style={{ width: 28 }} />
        </div>

        <h1 style={a.titulo}>Hola, que gusto verte por aca</h1>
        <p style={a.subtitulo}>Primero necesitamos algunos datos para crear tu cuenta.</p>

        <form onSubmit={continuar} style={a.form}>
          <label style={a.label}>
            Correo
            <input style={a.input} type="email" placeholder="ejemplo@mail.com"
              value={datos.email}
              onChange={(e) => setDatos({ ...datos, email: e.target.value })} required />
          </label>
          <label style={a.label}>
            Contrasena
            <input style={a.input} type="password" placeholder="Minimo 6 caracteres"
              value={datos.password}
              onChange={(e) => setDatos({ ...datos, password: e.target.value })} required />
          </label>
          <label style={a.label}>
            Repetir contrasena
            <input style={a.input} type="password" placeholder="Repeti la contrasena"
              value={repetir} onChange={(e) => setRepetir(e.target.value)} required />
          </label>

          {error && <p style={a.error}>{error}</p>}

          <button style={a.boton} type="submit">Siguiente</button>
        </form>

        <p style={a.pie}>
          Ya tengo una cuenta,{' '}
          <button style={a.enlace} onClick={irALogin}>quiero iniciar sesion</button>
        </p>
      </div>
    </div>
  )
}