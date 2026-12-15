import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { admin, normalizarClave, MUSICA_INTEGRADA, type DatosDedicatoria } from '../api'
import { pararMusica } from '../musica'
import Carta from './Carta'

type Props = {
  id: number | null // null = dedicatoria nueva
  vistaPrevia: boolean // true = se ve la carta en lugar del formulario
  onCambios: (hayCambios: boolean) => void // para que el panel avise antes de salir sin guardar
  onSesionCaducada: () => void
}

const VACIA: DatosDedicatoria = { para: '', de: '', texto: '', foto: null, musica: '', clave: '' }

// Reduce la foto en el navegador (máx. 1000 px de lado, JPEG) antes de guardarla,
// para que la base de datos no se llene de imágenes enormes.
function reducirFoto(archivo: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const escala = Math.min(1, 1000 / Math.max(img.width, img.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(img.width * escala)
      canvas.height = Math.round(img.height * escala)
      canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(img.src)
      resolve(canvas.toDataURL('image/jpeg', 0.82))
    }
    img.onerror = () => reject(new Error('No se pudo leer la imagen'))
    img.src = URL.createObjectURL(archivo)
  })
}

function FormDedicatoria({ id, vistaPrevia, onCambios, onSesionCaducada }: Props) {
  const [datos, setDatos] = useState<DatosDedicatoria>(VACIA)
  // Copia (en texto) de los datos tal como están guardados en el servidor:
  // si "datos" es distinto, hay cambios sin guardar.
  const [guardado, setGuardado] = useState(() => JSON.stringify(VACIA))
  const [cargando, setCargando] = useState(id !== null)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('') // p. ej. "✓ Guardado"
  const [canciones, setCanciones] = useState<string[]>([])
  const [subiendo, setSubiendo] = useState(false)
  // Id de la dedicatoria que acabamos de crear (para no volver a cargarla del servidor)
  const idRecienCreado = useRef<number | null>(null)
  // ¿Llegamos a la vista previa desde el formulario? (entonces "Volver a editar" = "atrás")
  const vinoDelFormulario = useRef(false)

  const hayCambios = JSON.stringify(datos) !== guardado
  // Dirección del formulario (sin la vista previa)
  const rutaFormulario = id === null ? '#/admin/nueva' : `#/admin/editar/${id}`

  // Avisar al panel de si hay cambios sin guardar
  useEffect(() => {
    onCambios(hayCambios)
  }, [hayCambios, onCambios])

  // Si hay cambios sin guardar, el navegador pregunta antes de recargar o cerrar la pestaña
  useEffect(() => {
    if (!hayCambios) return
    const alSalir = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', alSalir)
    return () => window.removeEventListener('beforeunload', alSalir)
  }, [hayCambios])

  // El aviso de "Guardado" se borra solo al cabo de unos segundos
  useEffect(() => {
    if (!aviso) return
    const temporizador = setTimeout(() => setAviso(''), 8000)
    return () => clearTimeout(temporizador)
  }, [aviso])

  // Al salir de la vista previa (con el botón o con "atrás"), que se calle la música
  useEffect(() => {
    if (vistaPrevia) return () => pararMusica()
  }, [vistaPrevia])

  // Lista de mp3/wav subidos al servidor
  useEffect(() => {
    admin.listarMusica().then((r) => r.ok && setCanciones(r.datos))
  }, [])

  // Si estamos editando, cargamos la dedicatoria existente
  useEffect(() => {
    if (id === null || id === idRecienCreado.current) return
    let vigente = true // por si cambiamos de dedicatoria antes de que llegue la respuesta
    admin.obtener(id).then((r) => {
      if (!vigente) return
      if (r.ok) {
        const cargados = { ...r.datos, clave: '' }
        setDatos(cargados)
        setGuardado(JSON.stringify(cargados))
      } else {
        if (r.estado === 401) onSesionCaducada()
        setError(r.error)
      }
      setCargando(false)
    })
    return () => {
      vigente = false
    }
  }, [id, onSesionCaducada])

  // Actualiza un solo campo del formulario
  function cambiar<K extends keyof DatosDedicatoria>(campo: K, valor: DatosDedicatoria[K]) {
    setDatos((anteriores) => ({ ...anteriores, [campo]: valor }))
  }

  async function elegirFoto(e: ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0]
    if (!archivo) return
    try {
      cambiar('foto', await reducirFoto(archivo))
    } catch {
      setError('No se pudo leer la imagen.')
    }
  }

  async function subirCancion(e: ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0]
    e.target.value = '' // para poder volver a elegir el mismo archivo
    if (!archivo) return
    setError('')
    setSubiendo(true)
    const r = await admin.subirMusica(archivo)
    setSubiendo(false)
    if (!r.ok) {
      if (r.estado === 401) onSesionCaducada()
      return setError(r.error)
    }
    setCanciones((anteriores) => [...anteriores, r.datos.archivo].sort())
    cambiar('musica', r.datos.archivo) // la recién subida queda elegida
  }

  async function borrarCancion() {
    const archivo = datos.musica
    if (!confirm(`¿Borrar "${archivo}" del servidor? Las dedicatorias que la usen se quedarán sin música.`)) return
    const r = await admin.borrarMusica(archivo)
    if (!r.ok) {
      if (r.estado === 401) onSesionCaducada()
      return setError(r.error)
    }
    setCanciones((anteriores) => anteriores.filter((c) => c !== archivo))
    cambiar('musica', '')
  }

  // Guarda y se queda en la misma pantalla (formulario o vista previa)
  async function guardar() {
    setError('')
    setAviso('')
    setGuardando(true)
    const r = id === null ? await admin.crear(datos) : await admin.editar(id, datos)
    setGuardando(false)
    if (!r.ok) {
      if (r.estado === 401) onSesionCaducada() // se pide la contraseña y luego puedes volver a guardar
      return setError(r.error)
    }

    // La clave no se puede volver a consultar: la vaciamos (vacía = "mantener la actual")
    const sinClave = { ...datos, clave: '' }
    setDatos(sinClave)
    setGuardado(JSON.stringify(sinClave))
    setAviso(datos.clave ? `✓ Guardado. Apunta la clave: «${normalizarClave(datos.clave)}»` : '✓ Guardado')

    // Si era nueva, a partir de ahora la estamos editando (y al recargar no se duplica)
    if (id === null) {
      idRecienCreado.current = r.datos.id
      onCambios(false)
      window.location.replace(`#/admin/editar/${r.datos.id}${vistaPrevia ? '/vista-previa' : ''}`)
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    guardar()
  }

  function abrirVistaPrevia() {
    vinoDelFormulario.current = true
    window.location.hash = `${rutaFormulario}/vista-previa`
  }

  function volverAEditar() {
    if (vinoDelFormulario.current) window.history.back()
    else window.location.replace(rutaFormulario) // p. ej. si entraste con "Ver" desde la lista
  }

  // Texto de estado que se ve junto a los botones
  const estado = guardando ? 'Guardando…' : aviso || (hayCambios ? '● Cambios sin guardar' : '')

  if (cargando) return <p>Cargando…</p>

  if (vistaPrevia) {
    // En la vista previa la música no arranca sola: se prueba con el botón flotante 🔇
    return (
      <>
        <div className="sticky top-0 z-40 -mx-4 mb-2 flex flex-wrap items-center gap-3 bg-noche/90 px-4 py-3 shadow-lg backdrop-blur print:hidden">
          <button onClick={volverAEditar} className="rounded-full bg-white/15 px-5 py-1.5 hover:bg-white/25">
            ← Volver a editar
          </button>
          <button
            onClick={guardar}
            disabled={guardando || !hayCambios}
            className="rounded-full bg-pino px-5 py-1.5 hover:brightness-125 disabled:opacity-40"
          >
            Guardar
          </button>
          <span aria-live="polite" className="text-white/80 wrap-anywhere">{estado || 'Vista previa'}</span>
        </div>
        {error && <p className="rounded-lg bg-red-900/60 p-3 print:hidden">{error}</p>}
        <Carta dedicatoria={datos} enVistaPrevia />
      </>
    )
  }

  const estiloCampo = 'rounded-lg bg-white px-3 py-2 text-tinta outline-none focus:ring-4 focus:ring-dorado/50'

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4 rounded-2xl bg-white/10 p-6 backdrop-blur">
      <h2 className="font-navidad text-3xl font-bold">{id === null ? 'Nueva dedicatoria' : 'Editar dedicatoria'}</h2>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          Para (destinatario)
          <input value={datos.para} onChange={(e) => cambiar('para', e.target.value)} maxLength={100} className={estiloCampo} />
        </label>
        <label className="flex flex-col gap-1">
          De (firma)
          <input value={datos.de} onChange={(e) => cambiar('de', e.target.value)} maxLength={100} className={estiloCampo} />
        </label>
      </div>

      <label className="flex flex-col gap-1">
        Palabra mágica (clave)
        <input
          value={datos.clave}
          onChange={(e) => cambiar('clave', e.target.value)}
          required={id === null}
          maxLength={100}
          autoComplete="off"
          placeholder={id === null ? 'p. ej. maria-turron24' : 'Déjala vacía para mantener la clave actual'}
          className={estiloCampo}
        />
        <span className="text-sm text-white/60 wrap-anywhere">
          No importan mayúsculas ni tildes
          {datos.clave && <> (se guardará como «{normalizarClave(datos.clave)}»)</>}. Se guarda cifrada: apúntala, porque
          luego no se puede consultar. Un nombre solo es fácil de adivinar; mejor añade algo más.
        </span>
      </label>

      <label className="flex flex-col gap-1">
        Dedicatoria
        <textarea
          value={datos.texto}
          onChange={(e) => cambiar('texto', e.target.value)}
          required
          rows={10}
          maxLength={10000}
          placeholder="Deja una línea en blanco entre párrafos."
          className={`${estiloCampo} font-patrick text-xl leading-8`}
        />
      </label>

      <div className="flex flex-wrap items-center gap-4">
        <label className="flex flex-col gap-1">
          Foto (opcional)
          <input type="file" accept="image/*" onChange={elegirFoto} className="text-sm" />
        </label>
        {datos.foto && (
          <div className="flex items-center gap-3">
            <img src={datos.foto} alt="Foto elegida" className="h-20 rounded-lg object-cover" />
            <button type="button" onClick={() => cambiar('foto', null)} className="rounded-full bg-white/15 px-3 py-1 hover:bg-white/25">
              Quitar foto
            </button>
          </div>
        )}
      </div>

      <fieldset className="flex flex-col gap-2 rounded-xl border border-white/20 p-4">
        <legend className="px-1">Música de fondo</legend>
        <div className="flex flex-wrap items-center gap-3">
          <select value={datos.musica} onChange={(e) => cambiar('musica', e.target.value)} className={estiloCampo}>
            <option value="">Sin música</option>
            <option value={MUSICA_INTEGRADA}>Noche de paz (caja de música integrada)</option>
            {canciones.map((c) => (
              <option key={c} value={c}>🎵 {c}</option>
            ))}
          </select>
          <label className="cursor-pointer rounded-full bg-white/15 px-4 py-1.5 hover:bg-white/25">
            {subiendo ? 'Subiendo…' : '⬆ Subir mp3 / wav'}
            <input type="file" accept=".mp3,.wav,audio/mpeg,audio/wav" onChange={subirCancion} disabled={subiendo} className="sr-only" />
          </label>
          {canciones.includes(datos.musica) && (
            <button type="button" onClick={borrarCancion} className="rounded-full bg-rojo/30 px-4 py-1.5 hover:bg-rojo/50">
              Borrar archivo
            </button>
          )}
        </div>
        {canciones.includes(datos.musica) && (
          <audio controls src={`musica/${encodeURIComponent(datos.musica)}`} className="w-full max-w-md" />
        )}
        <span className="text-sm text-white/60">
          Máximo 10 MB por archivo (mejor mp3: un wav ocupa unas 10 veces más). Las canciones subidas se pueden usar en
          varias dedicatorias. Ojo: su nombre de archivo es público, no pongas nombres de personas.
        </span>
      </fieldset>

      {error && <p className="rounded-lg bg-red-900/60 p-3">{error}</p>}

      {/* Botones siempre visibles abajo, aunque la carta sea muy larga */}
      <div className="sticky bottom-0 -mx-6 -mb-6 flex flex-wrap items-center gap-3 rounded-b-2xl bg-noche/90 px-6 py-3 backdrop-blur">
        <button
          type="submit"
          disabled={guardando || (id !== null && !hayCambios)}
          className="rounded-full bg-pino px-6 py-2 hover:brightness-125 disabled:opacity-40"
        >
          Guardar
        </button>
        <button type="button" onClick={abrirVistaPrevia} className="rounded-full bg-white/15 px-6 py-2 hover:bg-white/25">
          Vista previa
        </button>
        <button type="button" onClick={() => (window.location.hash = '#/admin')} className="rounded-full bg-white/15 px-6 py-2 hover:bg-white/25">
          ← Volver a la lista
        </button>
        <span aria-live="polite" className="text-white/80 wrap-anywhere">{estado}</span>
      </div>
    </form>
  )
}

export default FormDedicatoria
