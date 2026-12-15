import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { admin, normalizarClave, type DedicatoriaResumen } from '../api'
import FormDedicatoria from './FormDedicatoria'

// Panel de administración (#/admin): iniciar sesión, ver, crear, editar y borrar dedicatorias.
//
// Cada pantalla tiene su propia dirección, así "atrás" y recargar funcionan sin perderte:
//   #/admin                          -> lista
//   #/admin/nueva                    -> crear
//   #/admin/editar/5                 -> editar la dedicatoria 5
//   #/admin/editar/5/vista-previa    -> vista previa (también vale tras #/admin/nueva)

type Pantalla = { tipo: 'lista' } | { tipo: 'formulario'; id: number | null; vistaPrevia: boolean }

function leerPantalla(hash: string): Pantalla {
  const m = hash.match(/^#\/admin\/(nueva|editar\/(\d+))(\/vista-previa)?$/)
  if (!m) return { tipo: 'lista' }
  return { tipo: 'formulario', id: m[2] ? Number(m[2]) : null, vistaPrevia: Boolean(m[3]) }
}

// Cambia de pantalla (queda en el historial, así el botón "atrás" vuelve a la anterior)
function irA(ruta: string) {
  window.location.hash = ruta
}

// Cada cuánto se le recuerda al servidor que el panel sigue abierto (para que no caduque la sesión)
const AVISO_SESION_MS = 4 * 60 * 1000

const AVISO_CAMBIOS = 'Tienes cambios sin guardar. ¿Salir sin guardarlos?'

function Admin() {
  // null = todavía no sabemos si hay sesión abierta
  const [conectado, setConectado] = useState<boolean | null>(null)
  // La sesión caducó con el panel abierto: se pide la contraseña encima, sin perder nada
  const [caducada, setCaducada] = useState(false)
  // Cuenta las veces que se ha vuelto a entrar tras caducar: sirve para recargar la lista
  const [reentradas, setReentradas] = useState(0)
  // useCallback: la misma función en cada dibujado (la lista la usa dentro de un useEffect)
  const avisarCaducada = useCallback(() => setCaducada(true), [])
  const [pantalla, setPantalla] = useState(() => leerPantalla(window.location.hash))
  // El formulario nos avisa aquí de si tiene cambios sin guardar
  // (useRef: es un dato que consultamos, no hace falta volver a dibujar nada cuando cambia)
  const hayCambios = useRef(false)

  useEffect(() => {
    admin.sesion().then((r) => setConectado(r.ok && r.datos.conectado))
  }, [])

  // Mientras el panel está abierto, cada pocos minutos se "saluda" al servidor:
  // así la sesión no caduca aunque tardes mucho en escribir una carta.
  useEffect(() => {
    if (!conectado) return
    const temporizador = setInterval(() => {
      admin.sesion().then((r) => {
        if (r.ok && !r.datos.conectado) setCaducada(true)
      })
    }, AVISO_SESION_MS)
    return () => clearInterval(temporizador)
  }, [conectado])

  // Escuchar los cambios del # (botones del panel, "atrás" del navegador...).
  // Si salimos del formulario con cambios sin guardar, se pregunta antes.
  useEffect(() => {
    let anterior = window.location.hash
    const alCambiar = () => {
      const nuevo = window.location.hash
      if (!nuevo.startsWith('#/admin')) return // nos vamos del panel: eso lo gestiona App
      const antes = leerPantalla(anterior)
      const despues = leerPantalla(nuevo)
      // Pasar entre el formulario y su vista previa no es "salir"
      const mismoFormulario = antes.tipo === 'formulario' && despues.tipo === 'formulario' && antes.id === despues.id
      if (antes.tipo === 'formulario' && !mismoFormulario && hayCambios.current && !confirm(AVISO_CAMBIOS)) {
        window.location.hash = anterior // nos quedamos donde estábamos
        return
      }
      anterior = nuevo
      if (!mismoFormulario) hayCambios.current = false // pantalla nueva: aún no hay cambios
      setPantalla(despues)
    }
    window.addEventListener('hashchange', alCambiar)
    return () => window.removeEventListener('hashchange', alCambiar)
  }, [])

  // Salir del panel (ir a la web o cerrar sesión): preguntar si hay cambios sin guardar
  function puedoSalir() {
    return !hayCambios.current || confirm(AVISO_CAMBIOS)
  }

  if (conectado === null) {
    return <p className="p-10 text-center font-patrick text-xl">Cargando…</p>
  }

  return (
    <div className="mx-auto max-w-3xl px-4 pb-28 pt-8 font-patrick text-lg print:max-w-none print:p-0">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4 print:hidden">
        <h1 className="font-navidad text-4xl font-bold text-dorado">
          <a href="#/admin">Panel de dedicatorias</a>
        </h1>
        <div className="flex gap-2">
          <button
            onClick={() => puedoSalir() && irA('#/')}
            className="rounded-full bg-white/15 px-4 py-1.5 hover:bg-white/25"
          >
            ← Ir a la web
          </button>
          {conectado && (
            <button
              onClick={() => {
                if (!puedoSalir()) return
                hayCambios.current = false
                admin.logout().then(() => {
                  setConectado(false)
                  irA('#/admin')
                })
              }}
              className="rounded-full bg-white/15 px-4 py-1.5 hover:bg-white/25"
            >
              Cerrar sesión
            </button>
          )}
        </div>
      </header>

      {!conectado ? (
        <Login onEntrar={() => setConectado(true)} />
      ) : pantalla.tipo === 'lista' ? (
        <Lista key={reentradas} onSesionCaducada={avisarCaducada} />
      ) : (
        <FormDedicatoria
          id={pantalla.id}
          vistaPrevia={pantalla.vistaPrevia}
          onCambios={(hay) => (hayCambios.current = hay)}
          onSesionCaducada={avisarCaducada}
        />
      )}

      {/* Sesión caducada: se pide la contraseña encima de todo, sin cerrar el formulario */}
      {caducada && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 print:hidden">
          <div className="w-full max-w-sm">
            <p className="mb-3 rounded-lg bg-noche p-3 text-center">
              Tu sesión ha caducado. Vuelve a entrar: no se ha perdido nada de lo que estabas escribiendo.
            </p>
            <Login
              onEntrar={() => {
                setCaducada(false)
                setReentradas((n) => n + 1)
              }}
            />
          </div>
        </div>
      )}
    </div>
  )
}

// ---------- Formulario de inicio de sesión ----------

function Login({ onEntrar }: { onEntrar: () => void }) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [verPassword, setVerPassword] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const r = await admin.login(password)
    if (r.ok) onEntrar()
    else setError(r.error)
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto flex max-w-sm flex-col gap-3 rounded-2xl bg-white/10 p-6 backdrop-blur">
      <label htmlFor="password">Contraseña de administrador</label>
      <div className="relative">
        <input
          id="password"
          type={verPassword ? 'text' : 'password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          autoFocus
          className="w-full rounded-lg bg-white py-2 pl-3 pr-12 text-tinta outline-none focus:ring-4 focus:ring-dorado/50"
        />
        {/* Botón para ver u ocultar lo escrito (type="button" para que no envíe el formulario) */}
        <button
          type="button"
          onClick={() => setVerPassword(!verPassword)}
          aria-label={verPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          aria-pressed={verPassword}
          title={verPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-xl text-tinta/70 hover:bg-tinta/10"
        >
          {verPassword ? '🙈' : '👁️'}
        </button>
      </div>
      <button className="rounded-full bg-rojo px-5 py-2 hover:bg-rojo-claro">Entrar</button>
      <p aria-live="polite" className="text-red-200">{error}</p>
    </form>
  )
}

// ---------- Lista de dedicatorias ----------

function Lista({ onSesionCaducada }: { onSesionCaducada: () => void }) {
  const [dedicatorias, setDedicatorias] = useState<DedicatoriaResumen[]>([])
  const [error, setError] = useState('')
  const [busqueda, setBusqueda] = useState('')
  // cada vez que cambia este número se vuelve a cargar la lista
  const [recargar, setRecargar] = useState(0)

  useEffect(() => {
    admin.listar().then((r) => {
      if (r.ok) return setDedicatorias(r.datos)
      if (r.estado === 401) onSesionCaducada()
      setError(r.error)
    })
  }, [recargar, onSesionCaducada])

  async function borrar(d: DedicatoriaResumen) {
    if (!confirm(`¿Borrar la dedicatoria para "${d.para || 'sin nombre'}"? No se puede deshacer.`)) return
    const r = await admin.borrar(d.id)
    if (r.ok) return setRecargar((n) => n + 1)
    if (r.estado === 401) onSesionCaducada()
    setError(r.error)
  }

  // Buscador: sin importar mayúsculas ni tildes (reutilizamos la misma función que las claves)
  const buscado = normalizarClave(busqueda)
  const visibles = dedicatorias.filter((d) => normalizarClave(`${d.para} ${d.de} ${d.extracto}`).includes(buscado))

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <input
          type="search"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="🔍 Buscar por nombre o texto…"
          aria-label="Buscar dedicatorias"
          className="min-w-0 flex-1 rounded-full bg-white px-4 py-2 text-tinta outline-none focus:ring-4 focus:ring-dorado/50"
        />
        <button onClick={() => irA('#/admin/nueva')} className="rounded-full bg-pino px-5 py-2 hover:brightness-125">
          ＋ Nueva dedicatoria
        </button>
      </div>

      <p className="mb-3 text-white/70">
        {busqueda ? `${visibles.length} de ${dedicatorias.length} dedicatoria(s)` : `${dedicatorias.length} dedicatoria(s)`}
      </p>

      {error && <p className="mb-4 rounded-lg bg-red-900/60 p-3">{error}</p>}

      <ul className="flex flex-col gap-3">
        {visibles.map((d) => (
          <li key={d.id} className="rounded-xl bg-papel p-4 text-tinta shadow wrap-anywhere">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-navidad text-2xl font-bold text-rojo">
                  Para {d.para || '(sin nombre)'}
                  <span className="ml-2 text-base">
                    {d.tieneFoto && '📷'} {d.musica && '🎵'}
                  </span>
                </p>
                <p className="text-sm text-tinta/60">
                  De {d.de || '—'} · {new Date(d.creada.replace(' ', 'T')).toLocaleDateString('es-ES')}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => irA(`#/admin/editar/${d.id}/vista-previa`)}
                  className="rounded-full bg-tinta/10 px-4 py-1 hover:bg-tinta/20"
                >
                  Ver
                </button>
                <button onClick={() => irA(`#/admin/editar/${d.id}`)} className="rounded-full bg-tinta/10 px-4 py-1 hover:bg-tinta/20">
                  Editar
                </button>
                <button onClick={() => borrar(d)} className="rounded-full bg-rojo/15 px-4 py-1 text-rojo hover:bg-rojo/25">
                  Borrar
                </button>
              </div>
            </div>
            <p className="mt-2 truncate text-tinta/80">{d.extracto}…</p>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default Admin
