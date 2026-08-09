import { useState } from 'react'
import { a } from './estilosAuth'

// Campo de contraseña con boton de ojito para mostrar/ocultar.
export default function CampoPassword({ etiqueta, valor, onChange, placeholder }) {
  const [visible, setVisible] = useState(false)

  return (
    <label style={a.label}>
      {etiqueta}
      <div style={{ position: 'relative' }}>
        <input
          style={{ ...a.input, paddingRight: 44 }}
          type={visible ? 'text' : 'password'}
          placeholder={placeholder}
          value={valor}
          onChange={onChange}
          required
        />
        <button
          type="button"
          onClick={() => setVisible(!visible)}
          style={estilos.ojo}
          aria-label={visible ? 'Ocultar contrasena' : 'Mostrar contrasena'}
        >
          {visible ? <OjoTachado /> : <Ojo />}
        </button>
      </div>
    </label>
  )
}

function Ojo() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

function OjoTachado() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9.9 5.1A9.6 9.6 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3 3.8" />
      <path d="M6.1 7.1C3.6 8.7 2 12 2 12s3.5 7 10 7a9.6 9.6 0 0 0 3.6-.7" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
      <path d="M2 2l20 20" />
    </svg>
  )
}

const estilos = {
  ojo: {
    position: 'absolute',
    right: 8,
    top: '50%',
    transform: 'translateY(-50%)',
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    color: 'var(--marca-tinta)',
    opacity: 0.6,
    padding: 6,
    display: 'flex',
    alignItems: 'center',
  },
}