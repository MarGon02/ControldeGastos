// Valida la contraseña segun las reglas configuradas en Supabase:
// minimo 8, al menos una minuscula, una mayuscula y un digito.
// OJO: esta regla debe coincidir con la de Supabase (Authentication).
// Si la cambias alla, cambiala aca tambien.
export function validarPassword(pass) {
  if (pass.length < 8) return 'La contraseña debe tener al menos 8 caracteres.'
  if (!/[a-z]/.test(pass)) return 'Debe incluir al menos una letra minúscula.'
  if (!/[A-Z]/.test(pass)) return 'Debe incluir al menos una letra mayúscula.'
  if (!/[0-9]/.test(pass)) return 'Debe incluir al menos un número.'
  return null // null = valida
}

// Devuelve el estado de cada requisito, para mostrar la lista de chequeo.
export function requisitosPassword(pass) {
  return [
    { texto: 'Al menos 8 caracteres', ok: pass.length >= 8 },
    { texto: 'Una letra minúscula', ok: /[a-z]/.test(pass) },
    { texto: 'Una letra mayúscula', ok: /[A-Z]/.test(pass) },
    { texto: 'Un número', ok: /[0-9]/.test(pass) },
  ]
}