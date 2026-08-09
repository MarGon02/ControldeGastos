import { useState } from 'react'
import { a } from './estilosAuth'
import Logo from './Logo'
import CampoPassword from './CampoPassword'
import { validarPassword, requisitosPassword } from '../../lib/password'

export default function RegistroPaso1({ datos, setDatos, siguiente, irALogin }) {
  const [repetir, setRepetir] = useState('')
  const [error, setError] = useState(null)
  const [tocado, setTocado] = useState(false)

  function continuar(e) {
    e.preventDefault()
    setError(null)

    const errorPass = validarPassword(datos.password)
    if (errorPass) {
      setError(errorPass)
      return
    }
    if (datos.password !== repetir) {
      setError('Las contrasenas no coinciden.')
      return
    }
    siguiente()
  }

  const requisitos = requisitosPassword(datos.password)

  return (
    <div style={a.contenedor}>
      <div style={a.tarjeta}>
        <div style={a.cabeceraLogo}>
          <span style={{ width: 28 }} />
          <Logo tamano={38} />
          <span style={{ width: 28 }} />
        </div>

        <h1 style={a.titulo}>Hola, que gusto verte por acá</h1>
        <p style={a.subtitulo}>Primero necesitamos algunos datos para crear tu cuenta.</p>

        <form onSubmit={continuar} style={a.form}>
          <label style={a.label}>
            Correo
            <input style={a.input} type="email" placeholder="ejemplo@mail.com"
              value={datos.email}
              onChange={(e) => setDatos({ ...datos, email: e.target.value })} required />
          </label>

          <CampoPassword
            etiqueta="Contraseña"
            placeholder="********"
            valor={datos.password}
            onChange={(e) => {
              setDatos({ ...datos, password: e.target.value })
              setTocado(true)
            }}
          />

          {/* Lista de requisitos: aparece al empezar a escribir */}
          {tocado && datos.password.length > 0 && (
            <ul style={estilos.reqLista}>
              {requisitos.map((r) => (
                <li key={r.texto} style={{ ...estilos.reqItem, color: r.ok ? 'var(--ingreso)' : 'var(--marca-tinta)' }}>
                  <span style={{ opacity: r.ok ? 1 : 0.4 }}>{r.ok ? '✓' : '○'}</span>
                  <span style={{ opacity: r.ok ? 1 : 0.6 }}>{r.texto}</span>
                </li>
              ))}
            </ul>
          )}

          <CampoPassword
            etiqueta="Repetir contraseña"
            placeholder="********"
            valor={repetir}
            onChange={(e) => setRepetir(e.target.value)}
          />

          {error && <p style={a.error}>{error}</p>}

          <button style={a.boton} type="submit">Siguiente</button>
        </form>

        <p style={a.pie}>
          Ya tengo una cuenta,{' '}
          <button style={a.enlace} onClick={irALogin}>quiero iniciar sesión</button>
        </p>
      </div>
    </div>
  )
}

const estilos = {
  reqLista: {
    listStyle: 'none',
    padding: '2px 0 0',
    margin: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  reqItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: '0.78rem',
    fontWeight: 500,
  },
}