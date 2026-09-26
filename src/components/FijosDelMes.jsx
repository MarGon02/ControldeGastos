import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { formatoGs, fechaCorta } from '../lib/formato'
import { calcularVencimientos } from '../lib/recurrencia'
import { ui } from '../lib/ui'

// Cuanto hay que pagar de gastos fijos en un mes.
// Usa el mismo calculo de vencimientos que la pantalla de Gastos fijos,
// asi que las reglas con cuotas dejan de aparecer cuando se terminan.

const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
]

const dos = (n) => String(n).padStart(2, '0')

export default function FijosDelMes({ version }) {
  const hoy = new Date()
  const [anio, setAnio] = useState(hoy.getFullYear())
  const [mes, setMes] = useState(hoy.getMonth())
  const [reglas, setReglas] = useState([])
  const [pagos, setPagos] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    cargar()
  }, [version])

  async function cargar() {
    setCargando(true)
    setError(null)
    const [resReglas, resPagos] = await Promise.all([
      supabase.from('gasto_fijo').select('*, cuenta(nombre)').eq('activo', true).order('created_at'),
      supabase
        .from('movimiento')
        .select('gasto_fijo_id, numero_cuota')
        .not('gasto_fijo_id', 'is', null),
    ])
    if (resReglas.error) setError(resReglas.error.message)
    else setReglas(resReglas.data || [])
    setPagos(resPagos.data || [])
    setCargando(false)
  }

  function cambiarMes(delta) {
    let m = mes + delta
    let a = anio
    if (m < 0) { m = 11; a -= 1 }
    if (m > 11) { m = 0; a += 1 }
    setMes(m)
    setAnio(a)
  }

  // calcularVencimientos genera hasta N meses desde hoy: pedimos lo justo
  // para cubrir el mes elegido (minimo 2, como en Gastos fijos).
  const mesesHastaElegido = (anio * 12 + mes) - (hoy.getFullYear() * 12 + hoy.getMonth()) + 1
  const mesesAdelante = Math.max(2, mesesHastaElegido)
  const prefijo = `${anio}-${dos(mes + 1)}`

  const pagado = (reglaId, numero) =>
    pagos.some((p) => p.gasto_fijo_id === reglaId && p.numero_cuota === numero)

  // Un renglon por vencimiento que cae en el mes (quincenal/semanal pueden tener varios)
  const filas = []
  for (const regla of reglas) {
    for (const v of calcularVencimientos(regla, mesesAdelante)) {
      if (!v.fecha.startsWith(prefijo)) continue
      filas.push({
        clave: `${regla.id}-${v.numero}`,
        regla,
        fecha: v.fecha,
        numero: v.numero,
        total: regla.tiene_plazo ? regla.cantidad_cuotas : null,
        monto: Number(regla.monto),
        pagado: pagado(regla.id, v.numero),
      })
    }
  }
  filas.sort((a, b) => a.fecha.localeCompare(b.fecha))

  const total = filas.reduce((s, f) => s + f.monto, 0)
  const totalPagado = filas.filter((f) => f.pagado).reduce((s, f) => s + f.monto, 0)
  const totalPendiente = total - totalPagado

  return (
    <div>
      {/* ---------- SELECTOR DE MES ---------- */}
      <div style={estilos.selector}>
        <button style={ui.btnIcono} onClick={() => cambiarMes(-1)} aria-label="Mes anterior">‹</button>
        <span style={estilos.mes}>{MESES[mes]} {anio}</span>
        <button style={ui.btnIcono} onClick={() => cambiarMes(1)} aria-label="Mes siguiente">›</button>
      </div>

      {/* ---------- TOTALES ---------- */}
      <div style={estilos.totales}>
        <div style={{ ...ui.tarjeta, ...estilos.caja }}>
          <div style={ui.eyebrow}>Total del mes</div>
          <div className="monto" style={estilos.numGrande}>{formatoGs(total)}</div>
          <div style={ui.faint}>{filas.length} {filas.length === 1 ? 'vencimiento' : 'vencimientos'}</div>
        </div>
        <div style={{ ...ui.tarjeta, ...estilos.caja }}>
          <div style={ui.eyebrow}>Pagado</div>
          <div className="monto" style={{ ...estilos.num, color: 'var(--ingreso)' }}>{formatoGs(totalPagado)}</div>
        </div>
        <div style={{ ...ui.tarjeta, ...estilos.caja }}>
          <div style={ui.eyebrow}>Falta pagar</div>
          <div className="monto" style={{ ...estilos.num, color: totalPendiente > 0 ? 'var(--gasto)' : 'var(--text)' }}>
            {formatoGs(totalPendiente)}
          </div>
        </div>
      </div>

      {error && <p style={ui.error}>{error}</p>}

      {/* ---------- DETALLE ---------- */}
      {cargando ? (
        <p style={ui.muted}>Cargando...</p>
      ) : filas.length === 0 ? (
        <p style={ui.vacio}>No hay gastos fijos para {MESES[mes].toLowerCase()} {anio}.</p>
      ) : (
        <ul style={ui.lista}>
          {filas.map((f) => {
            const ultima = f.total && f.numero === f.total
            return (
              <li key={f.clave} style={{ ...ui.item, flexWrap: 'nowrap' }}>
                <div style={{ minWidth: 0 }}>
                  <div style={ui.itemTitulo}>
                    {f.regla.descripcion}
                    {f.total ? ` (${f.numero}/${f.total})` : ''}
                  </div>
                  <div style={ui.itemDetalle}>
                    {fechaCorta(f.fecha)}
                    {f.regla.cuenta?.nombre ? ` · ${f.regla.cuenta.nombre}` : ''}
                    {ultima && <span style={estilos.ultima}> · ultima cuota</span>}
                  </div>
                </div>
                <div style={estilos.der}>
                  <div className="monto" style={ui.monto}>{formatoGs(f.monto)}</div>
                  <div style={{ ...estilos.estado, color: f.pagado ? 'var(--ingreso)' : 'var(--text-muted)' }}>
                    {f.pagado ? 'Pagado' : 'Pendiente'}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

const estilos = {
  selector: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  mes: { fontWeight: 600, fontSize: '1rem', minWidth: 150, textAlign: 'center' },
  totales: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
    gap: 12,
    marginBottom: 20,
  },
  caja: { padding: '14px 16px' },
  numGrande: { fontSize: '1.3rem', fontWeight: 600 },
  num: { fontSize: '1.05rem', fontWeight: 600 },
  der: { textAlign: 'right', whiteSpace: 'nowrap', flexShrink: 0 },
  estado: { fontSize: '0.78rem', marginTop: 2 },
  ultima: { color: 'var(--alerta)', fontWeight: 500 },
}
