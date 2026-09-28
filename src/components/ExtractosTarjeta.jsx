import { useState, useEffect, useMemo } from 'react'
import { supabase } from '../lib/supabase'
import { formatoGs, fechaCorta, hoyISO } from '../lib/formato'
import { ui } from '../lib/ui'

// Extractos de una tarjeta de credito.
// Cada extracto guarda las fechas REALES que da el banco (cierre y vencimiento).
// Los dias fijos de la cuenta (dia_cierre / dia_vencimiento) solo se usan
// para ESTIMAR el proximo cierre mientras el banco no lo publique.
//
// Reglas:
//  - Compras del extracto: gastos con fecha > cierre anterior y <= este cierre.
//  - Pagos del extracto: entradas (transferencias/ingresos) con fecha > este cierre
//    y <= cierre siguiente (o hasta hoy si es el ultimo).

const entra = (tipo) => tipo === 'ingreso' || tipo === 'transferencia_entrada'

// Fecha ISO con el dia ajustado al ultimo dia del mes si no existe (ej: 31 en febrero)
function fechaConDia(anio, mes0, dia) {
  const ultimo = new Date(anio, mes0 + 1, 0).getDate()
  const d = new Date(anio, mes0, Math.min(dia, ultimo))
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// Primer dia `dia` del mes estrictamente posterior a `despuesDe` (ISO)
function proximaFecha(dia, despuesDe) {
  const [a, m] = despuesDe.split('-').map(Number)
  let candidata = fechaConDia(a, m - 1, dia)
  if (candidata <= despuesDe) candidata = fechaConDia(a, m, dia)
  return candidata
}

function diasEntre(desdeISO, hastaISO) {
  return Math.round((new Date(hastaISO) - new Date(desdeISO)) / 86400000)
}

const vacio = { fechaCierre: '', fechaVencimiento: '', montoTotal: '', pagoMinimo: '' }

export default function ExtractosTarjeta({ cuenta, movs }) {
  const [extractos, setExtractos] = useState([]) // del mas viejo al mas nuevo
  const [error, setError] = useState(null)
  const [mostrarForm, setMostrarForm] = useState(false)
  const [editandoId, setEditandoId] = useState(null)
  const [form, setForm] = useState(vacio)
  const [guardando, setGuardando] = useState(false)
  const [verTodos, setVerTodos] = useState(false)

  async function cargar() {
    const { data, error } = await supabase
      .from('extracto_tarjeta')
      .select('*')
      .eq('cuenta_id', cuenta.id)
      .order('fecha_cierre', { ascending: true })
    if (error) setError(error.message)
    else setExtractos(data || [])
  }

  useEffect(() => {
    setExtractos([])
    setMostrarForm(false)
    cargar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cuenta.id])

  const hoy = hoyISO()

  // Calcula compras, pagos y estado de cada extracto
  const detalle = useMemo(() => {
    return extractos.map((ex, i) => {
      const cierreAnterior = i > 0 ? extractos[i - 1].fecha_cierre : null
      const cierreSiguiente = i < extractos.length - 1 ? extractos[i + 1].fecha_cierre : null

      const compras = movs
        .filter((m) => m.tipo === 'gasto' && m.fecha <= ex.fecha_cierre && (!cierreAnterior || m.fecha > cierreAnterior))
        .reduce((s, m) => s + Number(m.monto), 0)

      const pagado = movs
        .filter((m) => entra(m.tipo) && m.fecha > ex.fecha_cierre && (!cierreSiguiente || m.fecha <= cierreSiguiente))
        .reduce((s, m) => s + Number(m.monto), 0)

      const total = ex.monto_total != null ? Number(ex.monto_total) : null
      const minimo = ex.pago_minimo != null ? Number(ex.pago_minimo) : null

      let estado
      if (total != null && pagado >= total) estado = { texto: 'Pagado total', color: 'var(--ingreso)' }
      else if (minimo != null && pagado >= minimo) estado = { texto: 'Mínimo cubierto: el resto genera intereses', color: 'var(--text-muted)' }
      else if (hoy > ex.fecha_vencimiento) estado = { texto: 'Vencido', color: 'var(--gasto)' }
      else {
        const dias = diasEntre(hoy, ex.fecha_vencimiento)
        estado = {
          texto: dias === 0 ? 'Vence hoy' : `Vence en ${dias} día${dias === 1 ? '' : 's'}`,
          color: dias <= 3 ? 'var(--gasto)' : 'var(--text)',
        }
      }

      const falta = total != null ? Math.max(total - pagado, 0) : null
      return { ...ex, compras, pagado, estado, falta, total, minimo }
    })
  }, [extractos, movs, hoy])

  // Lo que va entrando al proximo extracto
  const ultimo = extractos[extractos.length - 1]
  const desde = ultimo?.fecha_cierre
  const comprasEnCurso = movs
    .filter((m) => m.tipo === 'gasto' && (!desde || m.fecha > desde))
    .reduce((s, m) => s + Number(m.monto), 0)
  // Siguiente cierre despues del ultimo extracto cargado (o despues de hoy si no hay ninguno).
  // Si ya paso, es la señal de que falta cargar ese extracto.
  const proximoCierre = cuenta.dia_cierre ? proximaFecha(cuenta.dia_cierre, desde || hoy) : null
  const cierreAtrasado = proximoCierre && proximoCierre < hoy
  const proximoVenc = proximoCierre && cuenta.dia_vencimiento
    ? proximaFecha(cuenta.dia_vencimiento, proximoCierre)
    : null

  function abrirNuevo() {
    // Propone las fechas estimadas para no tener que escribirlas desde cero
    setEditandoId(null)
    setForm({ ...vacio, fechaCierre: proximoCierre || '', fechaVencimiento: proximoVenc || '' })
    setMostrarForm(true)
  }

  function abrirEdicion(ex) {
    setEditandoId(ex.id)
    setForm({
      fechaCierre: ex.fecha_cierre,
      fechaVencimiento: ex.fecha_vencimiento,
      montoTotal: ex.monto_total != null ? String(ex.monto_total) : '',
      pagoMinimo: ex.pago_minimo != null ? String(ex.pago_minimo) : '',
    })
    setMostrarForm(true)
  }

  async function guardar(e) {
    e.preventDefault()
    setError(null)
    if (form.fechaVencimiento <= form.fechaCierre) {
      setError('El vencimiento tiene que ser posterior al cierre.')
      return
    }
    setGuardando(true)
    const datos = {
      cuenta_id: cuenta.id,
      fecha_cierre: form.fechaCierre,
      fecha_vencimiento: form.fechaVencimiento,
      monto_total: form.montoTotal === '' ? null : Number(form.montoTotal),
      pago_minimo: form.pagoMinimo === '' ? null : Number(form.pagoMinimo),
    }
    const { error } = editandoId
      ? await supabase.from('extracto_tarjeta').update(datos).eq('id', editandoId)
      : await supabase.from('extracto_tarjeta').insert(datos)
    setGuardando(false)
    if (error) {
      setError(error.code === '23505' ? 'Ya existe un extracto con esa fecha de cierre.' : error.message)
      return
    }
    setMostrarForm(false)
    setEditandoId(null)
    cargar()
  }

  async function eliminar(id) {
    const { error } = await supabase.from('extracto_tarjeta').delete().eq('id', id)
    if (error) setError(error.message)
    else cargar()
  }

  const set = (campo) => (e) => setForm({ ...form, [campo]: e.target.value })
  const lista = [...detalle].reverse() // lo mas nuevo arriba
  const visibles = verTodos ? lista : lista.slice(0, 3)

  return (
    <div style={{ marginBottom: 20 }}>
      <div style={ui.cabecera}>
        <h3 style={ui.tituloSeccion}>Extractos de la tarjeta</h3>
        {!mostrarForm && (
          <button style={ui.btn} onClick={abrirNuevo}>+ Cargar extracto</button>
        )}
      </div>

      {/* ---------- PERIODO EN CURSO ---------- */}
      <div style={{ ...ui.tarjeta, ...estilos.enCurso }}>
        <div>
          <div style={ui.muted}>Compras desde {desde ? `el cierre del ${fechaCorta(desde)}` : 'el inicio'}</div>
          <div className="monto" style={estilos.grande}>{formatoGs(comprasEnCurso)}</div>
        </div>
        {proximoCierre && (
          <div style={{ textAlign: 'right' }}>
            <div style={ui.faint}>{cierreAtrasado ? 'Cierre estimado (ya pasó)' : 'Próximo cierre (estimado)'}</div>
            <div style={{ fontWeight: 500 }}>{fechaCorta(proximoCierre)}</div>
            {cierreAtrasado
              ? <div style={{ ...ui.faint, color: 'var(--gasto)' }}>Cargá ese extracto</div>
              : proximoVenc && <div style={ui.faint}>Vence aprox. {fechaCorta(proximoVenc)}</div>}
          </div>
        )}
      </div>

      {/* ---------- FORMULARIO ---------- */}
      {mostrarForm && (
        <form onSubmit={guardar} style={ui.form}>
          <div style={ui.faint}>
            {editandoId ? 'Editando extracto' : 'Copiá los datos del extracto de tu banco'}
          </div>
          <div style={{ ...ui.fila, flexWrap: 'wrap' }}>
            <label style={{ ...ui.label, flex: '1 1 140px' }}>
              Fecha de cierre
              <input type="date" style={ui.input} value={form.fechaCierre} onChange={set('fechaCierre')} required />
            </label>
            <label style={{ ...ui.label, flex: '1 1 140px' }}>
              Vencimiento
              <input type="date" style={ui.input} value={form.fechaVencimiento} onChange={set('fechaVencimiento')} required />
            </label>
          </div>
          <div style={{ ...ui.fila, flexWrap: 'wrap' }}>
            <label style={{ ...ui.label, flex: '1 1 140px' }}>
              Total a pagar (Gs)
              <input type="number" style={ui.input} value={form.montoTotal} onChange={set('montoTotal')}
                min="0" step="1" placeholder="Opcional" />
            </label>
            <label style={{ ...ui.label, flex: '1 1 140px' }}>
              Pago mínimo (Gs)
              <input type="number" style={ui.input} value={form.pagoMinimo} onChange={set('pagoMinimo')}
                min="0" step="1" placeholder="Opcional" />
            </label>
          </div>
          <div style={ui.fila}>
            <button type="button" style={{ ...ui.btnGhost, flex: 1 }}
              onClick={() => { setMostrarForm(false); setEditandoId(null) }}>
              Cancelar
            </button>
            <button type="submit" style={{ ...ui.btn, flex: 2 }} disabled={guardando}>
              {guardando ? 'Guardando...' : editandoId ? 'Guardar cambios' : 'Guardar extracto'}
            </button>
          </div>
        </form>
      )}

      {error && <p style={ui.error}>{error}</p>}

      {/* ---------- LISTA DE EXTRACTOS ---------- */}
      {lista.length === 0 ? (
        <p style={ui.vacio}>
          Todavía no cargaste extractos. Cuando el banco cierre el período, cargá las fechas y montos.
        </p>
      ) : (
        <>
          <ul style={ui.lista}>
            {visibles.map((ex) => (
              <li key={ex.id} style={{ ...ui.item, alignItems: 'flex-start' }}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 500 }}>
                    Cierre {fechaCorta(ex.fecha_cierre)} · Vence {fechaCorta(ex.fecha_vencimiento)}
                  </div>
                  <div style={{ ...ui.itemDetalle, color: ex.estado.color }}>{ex.estado.texto}</div>
                  <div style={ui.itemDetalle}>
                    Compras en la app: {formatoGs(ex.compras)}
                    {ex.total != null && ex.total !== ex.compras && (
                      <span title="Puede ser un gasto sin cargar, intereses o saldo del mes anterior">
                        {' '}· diferencia con el banco: {formatoGs(ex.total - ex.compras)}
                      </span>
                    )}
                  </div>
                  <div style={ui.itemDetalle}>
                    Pagado: {formatoGs(ex.pagado)}
                    {ex.falta > 0 && <> · Falta: {formatoGs(ex.falta)}</>}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  {ex.total != null && <div className="monto" style={ui.monto}>{formatoGs(ex.total)}</div>}
                  {ex.minimo != null && <div className="monto" style={ui.faint}>Mín. {formatoGs(ex.minimo)}</div>}
                  <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end', marginTop: 6 }}>
                    <button style={ui.btnIcono} onClick={() => abrirEdicion(ex)} title="Editar">✎</button>
                    <button style={ui.btnIcono} onClick={() => eliminar(ex.id)} title="Eliminar">✕</button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          {lista.length > 3 && (
            <div style={{ textAlign: 'center', marginTop: 10 }}>
              <button style={ui.btnGhost} onClick={() => setVerTodos(!verTodos)}>
                {verTodos ? 'Ver menos' : `Ver todos (${lista.length})`}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}

const estilos = {
  enCurso: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    flexWrap: 'wrap',
    marginBottom: 14,
    padding: '14px 16px',
  },
  grande: { fontSize: '1.1rem', fontWeight: 600 },
}
