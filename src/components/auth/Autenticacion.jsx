import { useState } from 'react'
import Login from './Login'
import Registro from './Registro'

export default function Autenticacion() {
  const [vista, setVista] = useState('login') // 'login' | 'registro'

  if (vista === 'registro') {
    return <Registro irALogin={() => setVista('login')} />
  }
  return <Login irARegistro={() => setVista('registro')} />
}
