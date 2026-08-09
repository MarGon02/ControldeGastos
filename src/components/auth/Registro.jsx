import { useState } from 'react'
import { supabase } from '../../lib/supabase'
import { subirAvatar } from '../../lib/avatar'
import RegistroPaso1 from './RegistroPaso1'
import RegistroPaso2 from './RegistroPaso2'
import RegistroPaso3 from './RegistroPaso3'

export default function Registro({ irALogin }) {
  const [paso, setPaso] = useState(1)
  const [datos, setDatos] = useState({ email: '', password: '', nombreUsuario: '', avatarDataURL: null })
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState(null)

  async function registrar(nombreUsuario) {
    setCargando(true)
    setError(null)

    // 1. Crear el usuario en Auth. El nombre viaja con el registro
    //    (queda del lado del servidor), asi no dependemos del navegador.
    const { data, error: errorSignup } = await supabase.auth.signUp({
      email: datos.email,
      password: datos.password,
      options: {
        data: { nombre_usuario: nombreUsuario },
      },
    })

    if (errorSignup) {
      setError(errorSignup.message)
      setCargando(false)
      return
    }

    // 2. Crear el perfil. Si hay confirmacion de correo activada, puede que
    //    todavia no haya sesion; en ese caso el perfil se crea igual porque
    //    tenemos el id del usuario y la politica permite id = auth.uid()...
    //    pero sin sesion no hay auth.uid(). Por eso: si hay sesion, creamos
    //    ahora; si no, se creara al primer ingreso (lo maneja App).
    const usuario = data.user
    const haySesion = !!data.session

    if (usuario && haySesion) {
      const { error: errorPerfil } = await supabase
        .from('perfil')
        .insert({ id: usuario.id, nombre_usuario: nombreUsuario })

      if (errorPerfil) {
        setError('Cuenta creada, pero hubo un problema al guardar el perfil: ' + errorPerfil.message)
        setCargando(false)
        return
      }

      // Con sesion ya podemos subir el avatar (si eligio uno).
      if (datos.avatarDataURL) {
        try {
          const ruta = await subirAvatar(usuario.id, datos.avatarDataURL)
          await supabase.from('perfil').update({ avatar_url: ruta }).eq('id', usuario.id)
        } catch (e) {
          // La foto no es critica: si falla, la cuenta igual queda creada.
          console.warn('No se pudo subir el avatar:', e.message)
        }
      }
    } else if (datos.avatarDataURL) {
      // Sin sesion (confirmacion pendiente): guardamos la foto para subirla
      // al primer ingreso. Es lo unico que dejamos en el navegador.
      try {
        localStorage.setItem('avatar_pendiente', datos.avatarDataURL)
      } catch (e) {
        // Si la imagen es muy grande para localStorage, se ignora sin romper.
      }
    }
    // El nombre viaja en los datos del registro (options.data), asi que el
    // perfil se crea igual en el primer ingreso aunque se abra en otro lado.

    setCargando(false)

    // 3. Si no hay sesion, hay confirmacion pendiente -> paso 3.
    //    Si hay sesion, App ya va a mostrar la app directamente.
    if (!haySesion) setPaso(3)
  }

  if (paso === 1) {
    return (
      <RegistroPaso1
        datos={datos}
        setDatos={setDatos}
        siguiente={() => setPaso(2)}
        irALogin={irALogin}
      />
    )
  }

  if (paso === 2) {
    return (
      <RegistroPaso2
        datos={datos}
        setDatos={setDatos}
        registrar={registrar}
        volver={() => setPaso(1)}
        cargando={cargando}
        error={error}
      />
    )
  }

  return <RegistroPaso3 email={datos.email} irALogin={irALogin} />
}