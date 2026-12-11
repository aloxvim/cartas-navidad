import { useState, type FormEvent } from 'react'
import Regalo, { type EstadoRegalo } from './Regalo'
import Carta from './Carta'
import { abrirDedicatoria, type Dedicatoria } from '../api'
import { empezarMusica, pararMusica } from '../musica'

// Duración total de la animación de abrir el regalo (debe coincidir con index.css:
// la carta termina de subir a los 1.8s + 1.1s ≈ 2.9s)
const DURACION_APERTURA = 3200

// Página pública: el regalo cerrado + el campo para escribir la clave.
function Inicio() {
  const [clave, setClave] = useState('')
  const [estado, setEstado] = useState<EstadoRegalo | 'abierto'>('cerrado')
  const [error, setError] = useState('')
  const [dedicatoria, setDedicatoria] = useState<Dedicatoria | null>(null)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!clave.trim() || estado === 'comprobando' || estado === 'abriendo') return

    setError('')
    setEstado('comprobando')
    const resultado = await abrirDedicatoria(clave)

    if (!resultado.ok) {
      setError(resultado.error)
      setEstado('error')
      setTimeout(() => setEstado('cerrado'), 700) // al acabar la sacudida vuelve a esperar
      return
    }

    setDedicatoria(resultado.datos)
    setEstado('abriendo')
    empezarMusica(resultado.datos.musica)
    setTimeout(() => setEstado('abierto'), DURACION_APERTURA)
  }

  function handleVolver() {
    pararMusica()
    setDedicatoria(null)
    setClave('')
    setEstado('cerrado')
  }

  if (estado === 'abierto' && dedicatoria) {
    return <Carta dedicatoria={dedicatoria} onVolver={handleVolver} />
  }

  const ocupado = estado === 'comprobando' || estado === 'abriendo'

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-8 px-4 pb-24 pt-10 text-center">
      <header>
        <h1 className="brillo-titulo font-navidad text-5xl font-bold text-dorado sm:text-6xl">
          Dedicatorias navideñas
        </h1>
        <p className="mt-3 font-patrick text-xl text-white/80">
          Hay un regalo esperándote. Escribe tu palabra mágica para abrirlo.
        </p>
      </header>

      <div className="mt-6">
        <Regalo estado={estado === 'abierto' ? 'abriendo' : estado} />
      </div>

      <form
        onSubmit={handleSubmit}
        className={`flex w-full max-w-sm flex-col gap-3 transition-opacity duration-500 ${
          estado === 'abriendo' ? 'pointer-events-none opacity-0' : 'opacity-100'
        }`}
      >
        <label htmlFor="clave" className="sr-only">
          Palabra mágica
        </label>
        <input
          id="clave"
          type="text"
          value={clave}
          onChange={(e) => setClave(e.target.value)}
          placeholder="Tu palabra mágica…"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          disabled={ocupado}
          className="rounded-full border-2 border-dorado/60 bg-white/10 px-5 py-3 text-center font-patrick text-xl text-white placeholder:text-white/50 outline-none backdrop-blur focus:border-dorado focus:bg-white/15"
        />
        <button
          type="submit"
          disabled={ocupado || !clave.trim()}
          className="rounded-full bg-rojo px-6 py-3 font-navidad text-2xl font-bold text-white shadow-lg transition hover:scale-105 hover:bg-rojo-claro disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:scale-100"
        >
          {estado === 'comprobando' ? 'Comprobando…' : 'Abrir regalo 🎁'}
        </button>
        <p aria-live="polite" className="min-h-7 font-patrick text-lg text-red-200">
          {error}
        </p>
      </form>
    </div>
  )
}

export default Inicio
