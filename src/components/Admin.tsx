import { useEffect, useState, type FormEvent } from 'react'
import { admin, type DedicatoriaResumen } from '../api'
import FormDedicatoria from './FormDedicatoria'

// Panel de administración (#/admin): iniciar sesión, ver, crear, editar y borrar dedicatorias.
function Admin() {
  // null = todavía no sabemos si hay sesión abierta
  const [conectado, setConectado] = useState<boolean | null>(null)

  useEffect(() => {
    admin.sesion().then((r) => setConectado(r.ok && r.datos.conectado))
  }, [])

  if (conectado === null) {
    return <p className="p-10 text-center font-patrick text-xl">Cargando…</p>
  }

  return (
    <div className="mx-auto max-w-3xl px-4 pb-28 pt-8 font-patrick text-lg print:max-w-none print:p-0">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4 print:hidden">
        <h1 className="font-navidad text-4xl font-bold text-dorado">Panel de dedicatorias</h1>
        <div className="flex gap-2">
          <a href="#/" className="rounded-full bg-white/15 px-4 py-1.5 hover:bg-white/25">← Ir a la web</a>
          {conectado && (
            <button
              onClick={() => admin.logout().then(() => setConectado(false))}
              className="rounded-full bg-white/15 px-4 py-1.5 hover:bg-white/25"
            >
              Cerrar sesión
            </button>
          )}
        </div>
      </header>

      {conectado ? <Lista /> : <Login onEntrar={() => setConectado(true)} />}
    </div>
  )
}

// ---------- Formulario de inicio de sesión ----------

function Login({ onEntrar }: { onEntrar: () => void }) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const r = await admin.login(password)
    if (r.ok) onEntrar()
    else setError(r.error)
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto flex max-w-sm flex-col gap-3 rounded-2xl bg-white/10 p-6 backdrop-blur">
      <label htmlFor="password">Contraseña de administrador</label>
      <input
        id="password"
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        autoComplete="current-password"
        className="rounded-lg bg-white px-3 py-2 text-tinta outline-none focus:ring-4 focus:ring-dorado/50"
      />
      <button className="rounded-full bg-rojo px-5 py-2 hover:bg-rojo-claro">Entrar</button>
      <p aria-live="polite" className="text-red-200">{error}</p>
    </form>
  )
}

// ---------- Lista de dedicatorias ----------

function Lista() {
  const [dedicatorias, setDedicatorias] = useState<DedicatoriaResumen[]>([])
  const [error, setError] = useState('')
  // null = viendo la lista, 'nueva' = creando, número = editando esa id
  const [editando, setEditando] = useState<null | 'nueva' | number>(null)
  // cada vez que cambia este número se vuelve a cargar la lista
  const [recargar, setRecargar] = useState(0)

  useEffect(() => {
    admin.listar().then((r) => {
      if (r.ok) setDedicatorias(r.datos)
      else setError(r.error)
    })
  }, [recargar])

  async function borrar(d: DedicatoriaResumen) {
    if (!confirm(`¿Borrar la dedicatoria para "${d.para || 'sin nombre'}"? No se puede deshacer.`)) return
    const r = await admin.borrar(d.id)
    if (r.ok) setRecargar((n) => n + 1)
    else setError(r.error)
  }

  if (editando !== null) {
    return (
      <FormDedicatoria
        id={editando === 'nueva' ? null : editando}
        onTerminar={() => {
          setEditando(null)
          setRecargar((n) => n + 1)
        }}
      />
    )
  }

  return (
    <section>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-white/70">{dedicatorias.length} dedicatoria(s)</p>
        <button onClick={() => setEditando('nueva')} className="rounded-full bg-pino px-5 py-2 hover:brightness-125">
          ＋ Nueva dedicatoria
        </button>
      </div>

      {error && <p className="mb-4 rounded-lg bg-red-900/60 p-3">{error}</p>}

      <ul className="flex flex-col gap-3">
        {dedicatorias.map((d) => (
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
                <button onClick={() => setEditando(d.id)} className="rounded-full bg-tinta/10 px-4 py-1 hover:bg-tinta/20">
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
