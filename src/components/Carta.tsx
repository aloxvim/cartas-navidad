import { useState } from 'react'
import type { Dedicatoria } from '../api'
import { empezarMusica, estaSonando, pararMusica } from '../musica'

type Props = {
  dedicatoria: Dedicatoria
  onVolver: () => void
}

// La carta ya abierta. Lo mismo que se ve en pantalla es lo que sale al imprimir/PDF
// (los botones y la nieve se ocultan con "print:hidden").
function Carta({ dedicatoria, onVolver }: Props) {
  const { para, de, texto, foto, musica } = dedicatoria
  // La música la arranca Inicio al abrir el regalo; aquí solo preguntamos si de verdad suena
  const [sonando, setSonando] = useState(estaSonando)

  // Separamos el texto en párrafos (por líneas en blanco) para que aparezcan uno a uno
  const parrafos = texto.split(/\n\s*\n/)

  function alternarMusica() {
    if (sonando) pararMusica()
    else empezarMusica(musica)
    setSonando(!sonando)
  }

  return (
    <div className="flex min-h-screen flex-col items-center px-4 pb-28 pt-10 print:block print:min-h-0 print:p-0">
      <article className="marco-baston carta-entra mx-auto w-full max-w-2xl">
        <div className="papel relative px-7 py-8 font-patrick text-xl leading-8 wrap-anywhere sm:px-12">
          {/* Decoración de las esquinas */}
          <span className="absolute left-3 top-2 text-3xl" aria-hidden="true">🎄</span>
          <span className="absolute right-3 top-2 text-3xl" aria-hidden="true">⭐</span>

          {para && (
            <h1 className="aparece mb-6 text-center font-navidad text-4xl font-bold text-rojo" style={{ animationDelay: '0.4s' }}>
              Para {para}
            </h1>
          )}

          {parrafos.map((p, i) => (
            <p
              key={i}
              className="aparece mb-8 whitespace-pre-line"
              style={{ animationDelay: `${0.7 + i * 0.35}s` }}
            >
              {p}
            </p>
          ))}

          {foto && (
            <figure
              className="aparece mx-auto my-6 w-fit rotate-2 bg-white p-3 pb-8 shadow-lg print:shadow-none"
              style={{ animationDelay: `${0.7 + parrafos.length * 0.35}s` }}
            >
              <img src={foto} alt="Foto de la dedicatoria" className="max-h-80 max-w-full object-contain" />
            </figure>
          )}

          {de && (
            <p
              className="aparece mt-4 text-right font-navidad text-3xl font-bold text-pino"
              style={{ animationDelay: `${1 + parrafos.length * 0.35}s` }}
            >
              Con cariño, {de}
            </p>
          )}

          <p className="mt-6 text-center text-2xl" aria-hidden="true">❄️ 🎁 ❄️</p>
        </div>
      </article>

      <div className="mt-8 flex flex-wrap justify-center gap-3 font-patrick text-lg print:hidden">
        {musica && (
          <button onClick={alternarMusica} className="rounded-full bg-white/15 px-5 py-2 backdrop-blur transition hover:bg-white/25">
            {sonando ? '🔇 Silenciar música' : '🔊 Poner música'}
          </button>
        )}
        <button onClick={() => window.print()} className="rounded-full bg-pino px-5 py-2 transition hover:brightness-125">
          🖨️ Descargar PDF
        </button>
        <button onClick={onVolver} className="rounded-full bg-rojo px-5 py-2 transition hover:bg-rojo-claro">
          🎁 Abrir otro regalo
        </button>
      </div>
    </div>
  )
}

export default Carta
