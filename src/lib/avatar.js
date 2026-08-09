import { supabase } from './supabase'

// Convierte un archivo a texto (dataURL) para poder guardarlo temporalmente
// mientras el usuario todavia no tiene sesion (registro con confirmacion).
export function archivoADataURL(file) {
  return new Promise((resolve, reject) => {
    const lector = new FileReader()
    lector.onload = () => resolve(lector.result)
    lector.onerror = reject
    lector.readAsDataURL(file)
  })
}

// Convierte el dataURL guardado de vuelta a un Blob para subirlo.
function dataURLaBlob(dataURL) {
  const [encabezado, base64] = dataURL.split(',')
  const tipo = encabezado.match(/:(.*?);/)[1]
  const binario = atob(base64)
  const bytes = new Uint8Array(binario.length)
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i)
  return new Blob([bytes], { type: tipo })
}

// Sube el avatar al bucket privado, en la carpeta del propio usuario.
// Devuelve la RUTA guardada (no una URL, porque el bucket es privado).
export async function subirAvatar(usuarioId, dataURL) {
  const blob = dataURLaBlob(dataURL)
  const extension = blob.type.split('/')[1] || 'jpg'
  const ruta = `${usuarioId}/avatar.${extension}`

  const { error } = await supabase.storage
    .from('avatars')
    .upload(ruta, blob, { upsert: true, contentType: blob.type })

  if (error) throw error
  return ruta
}

// Genera un link temporal firmado para mostrar un avatar privado.
// Dura 1 hora; se vuelve a pedir cada vez que hace falta mostrarlo.
export async function urlFirmadaAvatar(ruta) {
  if (!ruta) return null
  const { data, error } = await supabase.storage
    .from('avatars')
    .createSignedUrl(ruta, 3600)

  if (error) return null
  return data.signedUrl
}