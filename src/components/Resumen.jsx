import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { formatoGs, fechaCorta } from '../lib/formato'

const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
]

// Primer y ultimo dia del mes, en formato YYYY-MM-DD
function rangoDelMes(anio, mes) {
  const dosDigitos = (n) => String(n).padStart(2, '0')
  const ultimoDia = new Date(anio, mes + 1, 0).getDate()
  return {
    desde: `${anio}-${dosDigitos(mes + 1)}-01`,
    hasta: `${anio}-${dosDigitos(mes + 1)}-${dosDigitos(ultimoDia)}`,
  }
}

export default function Resumen({ version }) {
  const hoy = new Date()
  const [anio, setAnio] = useState(hoy.getFullYear())
  const [mes, setMes] = useState(hoy.getMonth())
  const [movs, setMovs] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    cargar()
  }, [anio, mes, version])

  async function cargar() {
    setCargando(true)
    setError(null)

    const { desde, hasta } = rangoDelMes(anio, mes)

    // Solo gastos e ingresos pagados. Las transferencias se excluyen a
    // proposito: mover plata entre cuentas propias no es ganar ni gastar.
    const { data, error } = await supabase
      .from('movimiento')
      .select('id, tipo, monto, fecha, descripcion, cuenta(nombre), categoria(nombre)')
      .eq('estado', 'pagado')
      .in('tipo', ['gasto', 'ingreso'])
      .gte('fecha', desde)
      .lte('fecha', hasta)
      .order('fecha', { ascending: false })

    if (error) setError(error.message)
    else setMovs(data || [])

    setCargando(false)
  }

  function cambiarMes(delta) {
    let nuevoMes = mes + delta
    let nuevoAnio = anio

    if (nuevoMes < 0) {
      nuevoMes = 11
      nuevoAnio -= 1
    } else if (nuevoMes > 11) {
      nuevoMes = 0
      nuevoAnio += 1
    }

    setMes(nuevoMes)
    setAnio(nuevoAnio)
  }

  const totalIngresos = movs
    .filter((m) => m.tipo === 'ingreso')
    .reduce((s, m) => s + Number(m.monto), 0)

  const totalGastos = movs
    .filter((m) => m.tipo === 'gasto')
    .reduce((s, m) => s + Number(m.monto), 0)

  const balance = totalIngresos - totalGastos

  // Agrupamos gastos e ingresos por categoria (con sus movimientos, para el detalle)
  const gastosPorCategoria = agruparPorCategoria(movs, 'gasto')
  const ingresosPorCategoria = agruparPorCategoria(movs, 'ingreso')

  const esMesActual = anio === hoy.getFullYear() && mes === hoy.getMonth()

  return (
    <section style={estilos.seccion}>
      <div style={estilos.cabecera}>
        <button style={estilos.flecha} onClick={() => cambiarMes(-1)} title="Mes anterior">
          {'<'}
        </button>
        <h2 style={estilos.titulo}>
          {MESES[mes]} {anio}
          {esMesActual && <span style={estilos.badge}>actual</span>}
        </h2>
        <button style={estilos.flecha} onClick={() => cambiarMes(1)} title="Mes siguiente">
          {'>'}
        </button>
      </div>

      {error && <p style={estilos.error}>{error}</p>}

      {cargando ? (
        <p style={estilos.gris}>Cargando resumen...</p>
      ) : (
        <>
          <div style={estilos.tarjetas}>
            <div style={estilos.tarjeta}>
              <div style={estilos.etiqueta}>Ingresos</div>
              <div className="monto" style={{ ...estilos.numero, color: 'var(--ingreso)' }}>{formatoGs(totalIngresos)}</div>
            </div>
            <div style={estilos.tarjeta}>
              <div style={estilos.etiqueta}>Gastos</div>
              <div className="monto" style={{ ...estilos.numero, color: 'var(--gasto)' }}>{formatoGs(totalGastos)}</div>
            </div>
            <div style={estilos.tarjeta}>
              <div style={estilos.etiqueta}>Balance</div>
              <div
                style={{
                  ...estilos.numero,
                  color: balance >= 0 ? 'var(--ingreso)' : 'var(--gasto)',
                }}
              >
                {balance >= 0 ? '+' : '-'} {formatoGs(Math.abs(balance))}
              </div>
            </div>
          </div>

          {/* key: al cambiar de mes se cierran los detalles abiertos */}
          <CategoriasConDetalle
            key={`g-${anio}-${mes}`}
            titulo="Gastos por categoria"
            grupos={gastosPorCategoria}
            total={totalGastos}
            colorBarra="var(--primary)"
            colorMonto="var(--gasto)"
            vacio="No hay gastos registrados en este mes."
          />

          <CategoriasConDetalle
            key={`i-${anio}-${mes}`}
            titulo="Ingresos por categoria"
            grupos={ingresosPorCategoria}
            total={totalIngresos}
            colorBarra="var(--ingreso)"
            colorMonto="var(--ingreso)"
            vacio="No hay ingresos registrados en este mes."
          />
        </>
      )}
    </section>
  )
}

// Agrupa los movimientos de un tipo por categoria, de mayor a menor monto
function agruparPorCategoria(movs, tipo) {
  const grupos = {}
  for (const m of movs) {
    if (m.tipo !== tipo) continue
    const nombre = m.categoria?.nombre || 'Sin categoria'
    if (!grupos[nombre]) grupos[nombre] = { nombre, monto: 0, movs: [] }
    grupos[nombre].monto += Number(m.monto)
    grupos[nombre].movs.push(m)
  }
  return Object.values(grupos).sort((a, b) => b.monto - a.monto)
}

// Lista de categorias con barra; al tocar una se despliegan sus movimientos
function CategoriasConDetalle({ titulo, grupos, total, colorBarra, colorMonto, vacio }) {
  const [abierta, setAbierta] = useState(null)

  return (
    <>
      <h3 style={estilos.subtitulo}>{titulo}</h3>

      {grupos.length === 0 ? (
        <p style={estilos.gris}>{vacio}</p>
      ) : (
        <ul style={estilos.lista}>
          {grupos.map((g) => {
            const porcentaje = total > 0 ? (g.monto / total) * 100 : 0
            const estaAbierta = abierta === g.nombre
            return (
              <li key={g.nombre} style={estilos.itemCategoria}>
                <button
                  type="button"
                  style={estilosDetalle.boton}
                  onClick={() => setAbierta(estaAbierta ? null : g.nombre)}
                  aria-expanded={estaAbierta}
                  title={estaAbierta ? 'Ocultar detalle' : 'Ver detalle'}
                >
                  <div style={estilos.filaCategoria}>
                    <span style={estilos.nombreCategoria}>
                      <span
                        style={{
                          ...estilosDetalle.flecha,
                          transform: estaAbierta ? 'rotate(90deg)' : 'none',
                        }}
                      >
                        ›
                      </span>
                      {g.nombre}{' '}
                      <span style={estilos.porcentaje}>({g.movs.length})</span>
                    </span>
                    <span className="monto" style={estilos.montoCategoria}>
                      {formatoGs(g.monto)}{' '}
                      <span style={estilos.porcentaje}>{porcentaje.toFixed(0)}%</span>
                    </span>
                  </div>
                  <div style={estilos.barraFondo}>
                    <div style={{ ...estilos.barra, width: `${porcentaje}%`, background: colorBarra }} />
                  </div>
                </button>

                {estaAbierta && (
                  <ul style={estilosDetalle.detalle}>
                    {g.movs.map((m) => (
                      <li key={m.id} style={estilosDetalle.mov}>
                        <div style={{ minWidth: 0 }}>
                          <div style={estilosDetalle.movDesc}>{m.descripcion || g.nombre}</div>
                          <div style={estilosDetalle.movInfo}>
                            {fechaCorta(m.fecha)}
                            {m.cuenta?.nombre ? ` · ${m.cuenta.nombre}` : ''}
                          </div>
                        </div>
                        <span className="monto" style={{ ...estilosDetalle.movMonto, color: colorMonto }}>
                          {formatoGs(m.monto)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}

const estilosDetalle = {
  boton: {
    display: 'block',
    width: '100%',
    padding: 0,
    border: 'none',
    background: 'transparent',
    color: 'inherit',
    font: 'inherit',
    textAlign: 'left',
    cursor: 'pointer',
  },
  flecha: {
    display: 'inline-block',
    width: 14,
    marginRight: 4,
    color: 'var(--text-muted)',
    transition: 'transform 0.15s ease',
  },
  detalle: {
    listStyle: 'none',
    margin: '10px 0 4px',
    padding: 0,
    border: '1px solid var(--border)',
    borderRadius: 'var(--radio-sm)',
    overflow: 'hidden',
  },
  mov: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    padding: '9px 12px',
    background: 'var(--surface)',
    borderBottom: '1px solid var(--border)',
  },
  movDesc: {
    fontSize: '0.88rem',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  movInfo: { fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 1 },
  movMonto: { fontSize: '0.88rem', fontWeight: 500, whiteSpace: 'nowrap' },
}

const estilos = {
  seccion: { marginBottom: 40 },
  cabecera: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 16,
  },
  titulo: { margin: 0, fontSize: '1.25rem', display: 'flex', alignItems: 'center', gap: 8 },
  badge: {
    fontSize: '0.65rem',
    textTransform: 'uppercase',
    opacity: 0.5,
    border: '1px solid var(--border-strong)',
    borderRadius: 999,
    padding: '2px 8px',
    fontWeight: 400,
  },
  flecha: {
    width: 34,
    height: 34,
    borderRadius: 8,
    border: '1px solid var(--border-strong)',
    background: 'var(--surface)',
    color: 'var(--text)',
    cursor: 'pointer',
    fontSize: '1rem',
  },
  tarjetas: { display: 'flex', gap: 10, flexWrap: 'wrap' },
  tarjeta: {
    flex: '1 1 130px',
    padding: '14px 16px',
    border: '1px solid var(--border)',
    borderRadius: 10,
  },
  etiqueta: { fontSize: '0.75rem', opacity: 0.6, textTransform: 'uppercase', marginBottom: 6 },
  numero: { fontSize: '1.05rem', fontWeight: 700 },
  subtitulo: { margin: '28px 0 12px', fontSize: '0.85rem', opacity: 0.6, textTransform: 'uppercase' },
  lista: { listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 14 },
  itemCategoria: {},
  filaCategoria: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 6,
    fontSize: '0.9rem',
  },
  nombreCategoria: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  montoCategoria: { whiteSpace: 'nowrap', fontWeight: 600 },
  porcentaje: { opacity: 0.5, fontWeight: 400, fontSize: '0.8rem' },
  barraFondo: {
    height: 6,
    borderRadius: 999,
    background: 'var(--surface-2)',
    overflow: 'hidden',
  },
  barra: {
    height: '100%',
    borderRadius: 999,
    background: 'var(--primary)',
  },
  gris: { opacity: 0.6 },
  error: { color: 'var(--gasto)', fontSize: '0.9rem' },
}