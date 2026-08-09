import { useState } from 'react'

// Muestra /logo.png si existe; si no, un hexagono dibujado como respaldo.
export default function Logo({ tamano = 40 }) {
  const [falla, setFalla] = useState(false)

  if (falla) {
    return (
      <svg width={tamano} height={tamano} viewBox="0 0 40 40" aria-label="Logo">
        <path
          d="M20 3 L34 11 L34 29 L20 37 L6 29 L6 11 Z"
          fill="var(--marca-tinta)"
        />
        <path
          d="M20 13 L27 17 L27 25 L20 29 L13 25 L13 17 Z"
          fill="var(--marca-bg)"
        />
      </svg>
    )
  }

  return (
    <img
      src="/logo.png"
      alt="Logo"
      width={tamano}
      height={tamano}
      style={{ objectFit: 'contain' }}
      onError={() => setFalla(true)}
    />
  )
}