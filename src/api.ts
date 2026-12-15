// Funciones para hablar con la API (los ficheros PHP de la carpeta /api).
// Toda la información privada (textos, nombres, claves) vive en la base de datos:
// el navegador solo recibe una dedicatoria cuando manda la clave correcta.

// Lo que recibe quien abre su regalo
export type Dedicatoria = {
  para: string
  de: string
  texto: string
  foto: string | null // imagen en formato "data URL" (base64), o null si no hay
  musica: string // '' = sin música, MUSICA_INTEGRADA, o nombre de un archivo de la carpeta musica/
}

// Valor especial de "musica" para la melodía sintetizada en el navegador (src/musica.ts)
export const MUSICA_INTEGRADA = 'noche-de-paz'

// Lo que ve el administrador en la lista
export type DedicatoriaResumen = {
  id: number
  para: string
  de: string
  extracto: string
  tieneFoto: boolean
  musica: string
  creada: string
}

// Lo que manda el formulario de administración al crear/editar.
// Si "clave" va vacía al editar, se mantiene la clave anterior.
export type DatosDedicatoria = Dedicatoria & { clave: string }

// Respuesta genérica: o todo fue bien (con datos) o hay un mensaje de error.
// "estado" es el código HTTP del error (401 = la sesión del admin ha caducado).
export type Resultado<T> = { ok: true; datos: T } | { ok: false; error: string; estado?: number }

// Convierte la clave a una forma "estándar" para que no importen
// mayúsculas, tildes ni espacios de más:  "  María  José " -> "maria jose"
// (El PHP hace lo mismo por su lado, por si acaso.)
export function normalizarClave(clave: string): string {
  return clave
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // quita tildes y diéresis
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ')
}

// Petición POST con JSON. Siempre devuelve un Resultado, nunca lanza error.
async function postJson<T>(url: string, cuerpo: unknown): Promise<Resultado<T>> {
  try {
    const respuesta = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin', // envía la cookie de sesión del admin
      body: JSON.stringify(cuerpo),
    })

    // Si el servidor no devuelve JSON (p. ej. una página de error del hosting)
    const tipo = respuesta.headers.get('Content-Type') ?? ''
    if (!tipo.includes('application/json')) {
      return { ok: false, error: 'El servidor no ha respondido bien. Inténtalo de nuevo en un rato.' }
    }

    const json = await respuesta.json()
    if (!respuesta.ok) {
      return { ok: false, error: json.error ?? 'Ha ocurrido un error.', estado: respuesta.status }
    }
    return { ok: true, datos: json as T }
  } catch {
    return { ok: false, error: 'No hay conexión con el servidor.' }
  }
}

// ---------- Parte pública ----------

export function abrirDedicatoria(clave: string) {
  return postJson<Dedicatoria>('api/abrir.php', { clave: normalizarClave(clave) })
}

// ---------- Parte de administración ----------

export const admin = {
  sesion: () => postJson<{ conectado: boolean }>('api/admin.php', { accion: 'sesion' }),
  login: (password: string) => postJson<{ conectado: boolean }>('api/admin.php', { accion: 'login', password }),
  logout: () => postJson<{ conectado: boolean }>('api/admin.php', { accion: 'logout' }),
  listar: () => postJson<DedicatoriaResumen[]>('api/admin.php', { accion: 'listar' }),
  obtener: (id: number) => postJson<Dedicatoria>('api/admin.php', { accion: 'obtener', id }),
  crear: (datos: DatosDedicatoria) =>
    postJson<{ id: number }>('api/admin.php', { accion: 'crear', datos: { ...datos, clave: normalizarClave(datos.clave) } }),
  editar: (id: number, datos: DatosDedicatoria) =>
    postJson<{ id: number }>('api/admin.php', { accion: 'editar', id, datos: { ...datos, clave: normalizarClave(datos.clave) } }),
  borrar: (id: number) => postJson<{ id: number }>('api/admin.php', { accion: 'borrar', id }),

  listarMusica: () => postJson<string[]>('api/admin.php', { accion: 'listarMusica' }),
  borrarMusica: (archivo: string) => postJson<{ archivo: string }>('api/admin.php', { accion: 'borrarMusica', archivo }),

  // El archivo se envía tal cual (sin formulario), con su nombre en una cabecera
  subirMusica: async (archivo: File): Promise<Resultado<{ archivo: string }>> => {
    try {
      const respuesta = await fetch('api/musica.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream', 'X-Nombre-Archivo': encodeURIComponent(archivo.name) },
        credentials: 'same-origin',
        body: archivo,
      })
      const json = await respuesta.json()
      return respuesta.ok
        ? { ok: true, datos: json }
        : { ok: false, error: json.error ?? 'No se pudo subir.', estado: respuesta.status }
    } catch {
      return { ok: false, error: 'No se pudo subir el archivo (¿es demasiado grande?).' }
    }
  },
}
