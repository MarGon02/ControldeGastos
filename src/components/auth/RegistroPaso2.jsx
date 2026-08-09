import { useState, useRef } from 'react'
import { a } from './estilosAuth'
import { archivoADataURL } from '../../lib/avatar'
import Logo from './Logo'

export default function RegistroPaso2({ datos, setDatos, registrar, volver, cargando, error }) {
  const [local, setLocal] = useState(datos.nombreUsuario || '')
  const [preview, setPreview] = useState(datos.avatarDataURL || null)
  const [avisoFoto, setAvisoFoto] = useState(null)
  const inputRef = useRef(null)

  async function elegirFoto(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setAvisoFoto(null)

    if (!file.type.startsWith('image/')) {
      setAvisoFoto('El archivo tiene que ser una imagen.')
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      setAvisoFoto('La imagen no puede pesar mas de 2 MB.')
      return
    }

    const dataURL = await archivoADataURL(file)
    setPreview(dataURL)
    setDatos({ ...datos, avatarDataURL: dataURL })
  }

  function enviar(e) {
    e.preventDefault()
    setDatos({ ...datos, nombreUsuario: local })
    registrar(local)
  }

  return (
    <div style={a.contenedor}>
      <div style={a.tarjeta}>
        <div style={a.cabeceraLogo}>
          <button style={a.volver} onClick={volver} aria-label="Volver">{'‹'}</button>
          <Logo tamano={38} />
          <span style={{ width: 28 }} />
        </div>

        <h1 style={a.titulo}>Personalizá tu experiencia</h1>
        <p style={a.subtitulo}>
          Elegí una foto para tu perfil y decinos como te gustaría que te llamemos.
        </p>

        <div style={a.avatarZona}>
          <button
            type="button"
            style={{ ...a.avatar, padding: 0, overflow: 'hidden' }}
            onClick={() => inputRef.current?.click()}
            title="Elegir foto"
          >
            {preview ? (
              <img
                src={preview}
                alt="Vista previa"
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            ) : (
              <IconoCamara />
            )}
          </button>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            onChange={elegirFoto}
            style={{ display: 'none' }}
          />
          <span style={a.avatarNota}>
            {preview ? 'Tocá para cambiarla' : 'Tocá para elegir una foto (opcional)'}
          </span>
          {avisoFoto && <span style={{ ...a.avatarNota, color: 'var(--gasto)' }}>{avisoFoto}</span>}
        </div>

        <form onSubmit={enviar} style={a.form}>
          <label style={a.label}>
            Tu nombre de usuario
            <input
              style={a.input}
              type="text"
              placeholder="Tu nombre"
              value={local}
              onChange={(e) => setLocal(e.target.value)}
              required
            />
          </label>

          {error && <p style={a.error}>{error}</p>}

          <button style={a.boton} type="submit" disabled={cargando}>
            {cargando ? 'Creando cuenta...' : 'Registrarme'}
          </button>
        </form>
      </div>
    </div>
  )
}

function IconoCamara() {
  return (
    <svg width="30" height="30" viewBox="0 0 24 24" fill="none"
      stroke="var(--marca-tinta)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" />
      <circle cx="12" cy="13" r="3.2" />
    </svg>
  )
}