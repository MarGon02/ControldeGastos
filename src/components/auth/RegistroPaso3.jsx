import { useState } from 'react'
import { a } from './estilosAuth'
import Logo from './Logo'

export default function RegistroPaso3({ email, irALogin }) {
  return (
    <div style={a.contenedor}>
      <div style={a.tarjeta}>
        <div style={a.cabeceraLogo}>
          <span style={{ width: 28 }} />
          <Logo tamano={38} />
          <span style={{ width: 28 }} />
        </div>

        <h1 style={a.titulo}>Listo, solo falta que verifiques tu correo</h1>
        <p style={a.subtitulo}>
          Hace clic en el enlace que te enviamos a{' '}
          <strong>{email}</strong> para activar tu cuenta.
        </p>

        <IlustracionCorreo />

        <button style={{ ...a.boton, width: '100%' }} onClick={irALogin}>Entiendo</button>

        <p style={a.pie}>Revisa tambien la carpeta de spam si no lo ves.</p>
      </div>
    </div>
  )
}

// Muestra /verificar-correo.png si existe; si no, un emoji de respaldo.
// Cuando el diseñador pase la ilustracion, se pone el archivo en public/
// con ese nombre y aparece sola, sin tocar codigo.
function IlustracionCorreo() {
  const [falla, setFalla] = useState(false)

  return (
    <div style={estilos.zona}>
      {falla ? (
        <div style={estilos.emoji}>✉️</div>
      ) : (
        <img
          src="/verificar-correo.png"
          alt="Verifica tu correo"
          style={estilos.img}
          onError={() => setFalla(true)}
        />
      )}
    </div>
  )
}

const estilos = {
  zona: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    margin: '18px 0 26px',
    minHeight: 150,
  },
  img: {
    maxWidth: '75%',
    maxHeight: 180,
    objectFit: 'contain',
  },
  emoji: { fontSize: '3.5rem' },
}