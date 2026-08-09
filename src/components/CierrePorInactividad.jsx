import { useState, useEffect, useRef, useCallback } from 'react'
import { supabase } from '../lib/supabase'

const MINUTOS = 10
const INACTIVIDAD_MS = MINUTOS * 60 * 1000
const AVISO_MS = 30 * 1000 // muestra el aviso 30s antes de cerrar

export default function CierrePorInactividad() {
  const [avisando, setAvisando] = useState(false)
  const [restante, setRestante] = useState(30)

  const timerCierre = useRef(null)
  const timerAviso = useRef(null)
  const cuentaRegresiva = useRef(null)

  const cerrarSesion = useCallback(async () => {
    limpiar()
    await supabase.auth.signOut()
  }, [])

  function limpiar() {
    clearTimeout(timerCierre.current)
    clearTimeout(timerAviso.current)
    clearInterval(cuentaRegresiva.current)
  }

  const reiniciar = useCallback(() => {
    limpiar()
    setAvisando(false)

    // Aviso 30s antes del cierre
    timerAviso.current = setTimeout(() => {
      setAvisando(true)
      setRestante(30)
      cuentaRegresiva.current = setInterval(() => {
        setRestante((r) => (r > 0 ? r - 1 : 0))
      }, 1000)
    }, INACTIVIDAD_MS - AVISO_MS)

    // Cierre definitivo
    timerCierre.current = setTimeout(cerrarSesion, INACTIVIDAD_MS)
  }, [cerrarSesion])

  useEffect(() => {
    const eventos = ['mousedown', 'keydown', 'touchstart', 'scroll', 'mousemove']

    // Mientras el aviso esta activo, NO reiniciamos con el movimiento del mouse:
    // queremos que el usuario decida expresamente "seguir conectado".
    function alHaberActividad() {
      if (!avisando) reiniciar()
    }

    eventos.forEach((ev) => window.addEventListener(ev, alHaberActividad, { passive: true }))
    reiniciar()

    return () => {
      eventos.forEach((ev) => window.removeEventListener(ev, alHaberActividad))
      limpiar()
    }
  }, [reiniciar, avisando])

  if (!avisando) return null

  return (
    <div style={estilos.overlay}>
      <div style={estilos.modal}>
        <h3 style={estilos.titulo}>Tu sesion esta por cerrarse</h3>
        <p style={estilos.texto}>
          Por seguridad, vamos a cerrar tu sesion por inactividad en{' '}
          <strong>{restante}</strong> segundos.
        </p>
        <div style={estilos.botones}>
          <button style={estilos.btnGhost} onClick={cerrarSesion}>Cerrar ahora</button>
          <button style={estilos.btnPrimario} onClick={reiniciar}>Seguir conectado</button>
        </div>
      </div>
    </div>
  )
}

const estilos = {
  overlay: {
    position: 'fixed', inset: 0, background: 'rgba(26,26,23,0.45)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    zIndex: 100, padding: '1rem',
  },
  modal: {
    background: 'var(--surface)', border: '1px solid var(--border)',
    borderRadius: 'var(--radio)', padding: '24px 22px', maxWidth: 360, width: '100%',
  },
  titulo: { margin: '0 0 8px', fontSize: '1.1rem', fontWeight: 600 },
  texto: { margin: '0 0 20px', fontSize: '0.9rem', color: 'var(--text-muted)', lineHeight: 1.5 },
  botones: { display: 'flex', gap: 10, justifyContent: 'flex-end' },
  btnGhost: {
    padding: '9px 14px', fontSize: '0.88rem', border: '1px solid var(--border-strong)',
    borderRadius: 'var(--radio-sm)', background: 'var(--surface)', color: 'var(--text)', cursor: 'pointer',
  },
  btnPrimario: {
    padding: '9px 14px', fontSize: '0.88rem', fontWeight: 500, border: 'none',
    borderRadius: 'var(--radio-sm)', background: 'var(--primary)', color: 'var(--on-primary)', cursor: 'pointer',
  },
}