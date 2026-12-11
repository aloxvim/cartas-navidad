// Copos de nieve cayendo de fondo.
// Los valores aleatorios se calculan UNA sola vez (fuera del componente),
// así no cambian cada vez que React vuelve a pintar.

const SIMBOLOS = ['❄', '❅', '❆', '•']

const COPOS = Array.from({ length: 45 }, (_, i) => ({
  id: i,
  simbolo: SIMBOLOS[i % SIMBOLOS.length],
  izquierda: Math.random() * 100, // % del ancho de pantalla
  tamano: 0.5 + Math.random() * 1.2, // rem
  duracion: 8 + Math.random() * 12, // segundos en caer
  retraso: -Math.random() * 20, // negativo = empieza ya "a mitad de caída"
  opacidad: 0.4 + Math.random() * 0.6,
}))

function Nieve() {
  return (
    <div aria-hidden="true" className="print:hidden">
      {COPOS.map((c) => (
        <span
          key={c.id}
          className="copo"
          style={{
            left: `${c.izquierda}%`,
            fontSize: `${c.tamano}rem`,
            opacity: c.opacidad,
            animationDuration: `${c.duracion}s`,
            animationDelay: `${c.retraso}s`,
          }}
        >
          {c.simbolo}
        </span>
      ))}
    </div>
  )
}

export default Nieve
