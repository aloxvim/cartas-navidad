import type { CSSProperties } from 'react'

// La caja de regalo dibujada solo con CSS (ver index.css, sección REGALO).
// Según el "estado" se le pone una clase distinta y cambia su animación.

export type EstadoRegalo = 'cerrado' | 'comprobando' | 'error' | 'abriendo'

const COLORES = ['#f4c542', '#e74c3c', '#2ecc71', '#ffffff', '#5dade2']

// Confeti: cada chispa sale disparada en una dirección distinta
const CHISPAS = Array.from({ length: 24 }, (_, i) => {
  const angulo = (i / 24) * Math.PI * 2
  const distancia = 110 + (i % 3) * 45
  return {
    id: i,
    color: COLORES[i % COLORES.length],
    x: Math.cos(angulo) * distancia,
    y: Math.sin(angulo) * distancia - 60,
  }
})

type Props = {
  estado: EstadoRegalo
}

function Regalo({ estado }: Props) {
  return (
    <div className={`regalo ${estado}`} aria-hidden="true">
      <div className="regalo-luz" />
      <div className="regalo-carta">💌</div>

      <div className="regalo-caja">
        <div className="cinta-v" />
        <div className="cinta-h" />
      </div>

      <div className="regalo-tapa">
        <div className="cinta-v" />
      </div>

      <div className="regalo-lazo">
        <span className="lazo-izq" />
        <span className="lazo-der" />
        <span className="lazo-nudo" />
      </div>

      {CHISPAS.map((c) => (
        <span
          key={c.id}
          className="chispa"
          style={{ background: c.color, '--x': `${c.x}px`, '--y': `${c.y}px` } as CSSProperties}
        />
      ))}
    </div>
  )
}

export default Regalo
