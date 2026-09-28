import { useState, useEffect, useMemo } from 'react'
import { supabase } from '../lib/supabase'
import { formatoGs, fechaCorta } from '../lib/formato'
import { ui } from '../lib/ui'
import ExtractosTarjeta from './ExtractosTarjeta'

// Extracto por cuenta: cada movimiento muestra el saldo que quedo despues de el.
// El saldo se calcula igual que en Cuentas: saldo_inicial + movimientos pagados.
// Aca SI entran las transferencias, porque mueven el saldo de la cuenta.

const POR_PAGINA = 50

const entra = (tipo) => tipo === 'ingreso' || tipo === 'transferencia_entrada'

// Trae todos los movimientos pagados de la cuenta, del mas viejo al mas nuevo,
// en bloques de 1000 (limite por defecto de Supabase).
async function traerMovimientos(cuentaId) {
  const todos = []
  for (let desde = 0; ; desde += 1000) {
    const { data, error } = await supabase
      .from('movimiento')
      .select('id, tipo, monto, fecha, descripcion, created_at, grupo_transf, categoria(nombre)')
      .eq('cuenta_id', cuentaId)
      .eq('estado', 'pagado')
      .order('fecha', { ascending: true })
      .order('created_at', { ascending: true })
      .range(desde, desde + 999)
    if (error) throw error
    todos.push(...data)
    if (data.length < 1000) break
  }
  return todos
}

// Para las transferencias: nombre de la cuenta del otro lado.
async function traerContrapartes(movs, cuentaId) {
  const grupos = [...new Set(movs.filter((m) => m.grupo_transf).map((m) => m.grupo_transf))]
  const mapa = {}
  for (let i = 0; i < grupos.length; i += 200) {
    const { data, error } = await supabase
      .from('movimiento')
      .select('grupo_transf, cuenta(nombre)')
      .in('grupo_transf', grupos.slice(i, i + 200))
      .neq('cuenta_id', cuentaId)
    if (error) throw error
    data.forEach((r) => (mapa[r.grupo_transf] = r.cuenta?.nombre))
  }
  return mapa
}

function descripcionDe(m, contrapartes) {
  if (m.tipo === 'transferencia_salida' || m.tipo === 'transferencia_entrada') {
    const otra = contrapartes[m.grupo_transf]
    const base = m.tipo === 'transferencia_salida'
      ? `Transferencia a ${otra || 'otra cuenta'}`
      : `Transferencia de ${otra || 'otra cuenta'}`
    return m.descripcion ? `${base}: ${m.descripcion}` : base
  }
  return m.descripcion || m.categoria?.nombre || (m.tipo === 'ingreso' ? 'Ingreso' : 'Gasto')
}

export default function ExtractoCuenta({ cuentas, version }) {
  const [cuentaId, setCuentaId] = useState('')
  const [movs, setMovs] = useState([]) // orden cronologico, con saldo
  const [fDesde, setFDesde] = useState('')
  const [fHasta, setFHasta] = useState('')
  const [visibles, setVisibles] = useState(POR_PAGINA)
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState(null)

  const cuenta = cuentas.find((c) => c.id === cuentaId)

  // Por defecto, la primera cuenta tipo banco (o la primera que haya)
  useEffect(() => {
    if (!cuentaId && cuentas.length) {
      const banco = cuentas.find((c) => c.tipo === 'banco')
      setCuentaId((banco || cuentas[0]).id)
    }
  }, [cuentas, cuentaId])

  useEffect(() => {
    if (!cuenta) return
    let cancelado = false
    setCargando(true)
    setError(null)
    setVisibles(POR_PAGINA)
    ;(async () => {
      try {
        const lista = await traerMovimientos(cuenta.id)
        const contrapartes = await traerContrapartes(lista, cuenta.id)
        let saldo = Number(cuenta.saldo_inicial) || 0
        const conSaldo = lista.map((m) => {
          const importe = entra(m.tipo) ? Number(m.monto) : -Number(m.monto)
          saldo += importe
          return { ...m, importe, saldo, texto: descripcionDe(m, contrapartes) }
        })
        if (!cancelado) setMovs(conSaldo)
      } catch (e) {
        if (!cancelado) setError(e.message)
      } finally {
        if (!cancelado) setCargando(false)
      }
    })()
    return () => { cancelado = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cuentaId, version])

  // El saldo sale de TODO el historial; las fechas solo filtran lo que se ve.
  const { filas, saldoAnterior, saldoActual } = useMemo(() => {
    const inicial = Number(cuenta?.saldo_inicial) || 0
    const previos = fDesde ? movs.filter((m) => m.fecha < fDesde) : []
    const enRango = movs.filter((m) => (!fDesde || m.fecha >= fDesde) && (!fHasta || m.fecha <= fHasta))
    return {
      filas: [...enRango].reverse(), // lo mas nuevo arriba
      saldoAnterior: previos.length ? previos[previos.length - 1].saldo : inicial,
      saldoActual: movs.length ? movs[movs.length - 1].saldo : inicial,
    }
  }, [movs, fDesde, fHasta, cuenta])

  if (!cuentas.length) {
    return <p style={ui.vacio}>Todavia no tenes cuentas cargadas.</p>
  }

  return (
    <div>
      {/* ---------- FILTROS ---------- */}
      <div style={estilos.filtros}>
        <label style={{ ...ui.label, flex: '2 1 200px' }}>
          Cuenta
          <select style={ui.input} value={cuentaId} onChange={(e) => setCuentaId(e.target.value)}>
            {cuentas.map((c) => (
              <option key={c.id} value={c.id}>{c.nombre}</option>
            ))}
          </select>
        </label>
        <label style={{ ...ui.label, flex: '1 1 140px' }}>
          Desde
          <input type="date" style={ui.input} value={fDesde}
            onChange={(e) => { setFDesde(e.target.value); setVisibles(POR_PAGINA) }} />
        </label>
        <label style={{ ...ui.label, flex: '1 1 140px' }}>
          Hasta
          <input type="date" style={ui.input} value={fHasta}
            onChange={(e) => { setFHasta(e.target.value); setVisibles(POR_PAGINA) }} />
        </label>
        {(fDesde || fHasta) && (
          <button style={{ ...ui.btnGhost, alignSelf: 'flex-end' }}
            onClick={() => { setFDesde(''); setFHasta('') }}>
            Limpiar
          </button>
        )}
      </div>

      {/* ---------- SALDO ACTUAL ---------- */}
      <div style={{ ...ui.tarjeta, ...estilos.resumen }}>
        <span style={ui.muted}>{cuenta?.tipo === 'tarjeta' ? 'Deuda actual' : 'Saldo actual'}</span>
        <span className="monto" style={{ ...estilos.saldoGrande, color: saldoActual < 0 ? 'var(--gasto)' : 'var(--text)' }}>
          {formatoGs(saldoActual)}
        </span>
      </div>

      {cuenta?.tipo === 'tarjeta' && !cargando && (
        <ExtractosTarjeta cuenta={cuenta} movs={movs} />
      )}

      {error && <p style={ui.error}>{error}</p>}

      {cargando ? (
        <p style={ui.muted}>Cargando...</p>
      ) : filas.length === 0 ? (
        <p style={ui.vacio}>No hay movimientos en este periodo.</p>
      ) : (
        <>
          <ul style={ui.lista}>
            {filas.slice(0, visibles).map((m) => (
              <li key={m.id} style={{ ...ui.item, flexWrap: 'nowrap', alignItems: 'flex-start' }}>
                <div style={{ minWidth: 0 }}>
                  <div style={estilos.desc}>{m.texto}</div>
                  <div style={ui.itemDetalle}>{fechaCorta(m.fecha)}</div>
                </div>
                <div style={estilos.der}>
                  <div className="monto" style={{ ...ui.monto, color: m.importe >= 0 ? 'var(--ingreso)' : 'var(--gasto)' }}>
                    {formatoGs(m.importe)}
                  </div>
                  <div className="monto" style={estilos.saldo}>{formatoGs(m.saldo)}</div>
                </div>
              </li>
            ))}
            {visibles >= filas.length && (
              <li style={{ ...ui.item, ...estilos.pie }}>
                <span>{fDesde ? `Saldo anterior al ${fechaCorta(fDesde)}` : 'Saldo inicial'}</span>
                <span className="monto">{formatoGs(saldoAnterior)}</span>
              </li>
            )}
          </ul>

          {visibles < filas.length && (
            <div style={{ textAlign: 'center', marginTop: 14 }}>
              <button style={ui.btnGhost} onClick={() => setVisibles((v) => v + POR_PAGINA)}>
                Ver mas
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}

const estilos = {
  filtros: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 16,
  },
  resumen: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 16,
    padding: '14px 16px',
  },
  saldoGrande: { fontSize: '1.15rem', fontWeight: 600 },
  desc: {
    fontWeight: 500,
    fontSize: '0.94rem',
    lineHeight: 1.3,
    wordBreak: 'break-word',
  },
  der: {
    textAlign: 'right',
    whiteSpace: 'nowrap',
    flexShrink: 0,
  },
  saldo: {
    fontSize: '0.78rem',
    color: 'var(--text-muted)',
    marginTop: 2,
  },
  pie: {
    background: 'var(--surface-2)',
    fontSize: '0.82rem',
    color: 'var(--text-muted)',
  },
}
