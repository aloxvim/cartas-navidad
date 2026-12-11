// API SIMULADA solo para desarrollo (pnpm dev). NO se usa en producción.
//
// Imita a api/abrir.php y api/admin.php guardando todo en memoria
// (al reiniciar `pnpm dev` se pierde). Sirve para probar la interfaz
// sin tener PHP ni MySQL instalados.
//
//   Clave de ejemplo:        prueba
//   Contraseña de admin:     admin
//
// Las canciones subidas sí se guardan en disco, en dev/musica-subida/ (está en .gitignore).

import type { Plugin } from 'vite'
import type { IncomingMessage, ServerResponse } from 'node:http'
import fs from 'node:fs'
import path from 'node:path'

const CARPETA_MUSICA = path.resolve(import.meta.dirname, 'musica-subida')

function archivosMusica(): string[] {
  if (!fs.existsSync(CARPETA_MUSICA)) return []
  return fs.readdirSync(CARPETA_MUSICA).filter((f) => /^[a-z0-9_-]+\.(mp3|wav)$/.test(f)).sort()
}

function leerBinario(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve) => {
    const trozos: Buffer[] = []
    req.on('data', (t: Buffer) => trozos.push(t))
    req.on('end', () => resolve(Buffer.concat(trozos)))
  })
}

type Fila = {
  id: number
  clave: string
  para: string
  de: string
  texto: string
  foto: string | null
  musica: string
  creada: string
}

const filas: Fila[] = [
  {
    id: 1,
    clave: 'prueba',
    para: 'Persona de prueba',
    de: 'Yo',
    texto:
      'Esta es una dedicatoria de ejemplo de la API simulada.\n\nQue estas fiestas te traigan mucha calma, buena comida y gente bonita alrededor.\n\n¡Feliz Navidad y próspero año nuevo!',
    foto: null,
    musica: 'noche-de-paz',
    creada: new Date().toISOString(),
  },
]
let siguienteId = 2
let adminConectado = false

function leerJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve) => {
    let cuerpo = ''
    req.on('data', (trozo) => (cuerpo += trozo))
    req.on('end', () => {
      try {
        resolve(JSON.parse(cuerpo || '{}'))
      } catch {
        resolve({})
      }
    })
  })
}

function responder(res: ServerResponse, estado: number, datos: unknown) {
  res.statusCode = estado
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(datos))
}

const publica = (f: Fila) => ({ para: f.para, de: f.de, texto: f.texto, foto: f.foto, musica: f.musica })

export function mockApi(): Plugin {
  return {
    name: 'api-simulada',
    apply: 'serve',
    configureServer(server) {
      // Servir las canciones subidas en /musica/...
      server.middlewares.use('/musica', (req, res, next) => {
        const archivo = decodeURIComponent((req.url ?? '').slice(1).split('?')[0])
        if (!archivosMusica().includes(archivo)) return next()
        res.setHeader('Content-Type', archivo.endsWith('.mp3') ? 'audio/mpeg' : 'audio/wav')
        fs.createReadStream(path.join(CARPETA_MUSICA, archivo)).pipe(res)
      })

      // Subida de canciones (imita a api/musica.php, sin comprobar el formato)
      server.middlewares.use('/api/musica.php', async (req, res) => {
        if (!adminConectado) return responder(res, 401, { error: 'Tienes que iniciar sesión.' })
        const nombre = decodeURIComponent(String(req.headers['x-nombre-archivo'] ?? ''))
        const extension = path.extname(nombre).slice(1).toLowerCase()
        if (!['mp3', 'wav'].includes(extension)) return responder(res, 400, { error: 'Solo se admiten archivos .mp3 o .wav.' })
        const contenido = await leerBinario(req)
        if (contenido.length > 10 * 1024 * 1024) return responder(res, 400, { error: 'El archivo pasa de 10 MB.' })
        const base =
          path
            .basename(nombre, path.extname(nombre))
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '')
            .slice(0, 80) || 'cancion'
        let final = `${base}.${extension}`
        for (let i = 2; archivosMusica().includes(final); i++) final = `${base}-${i}.${extension}`
        fs.mkdirSync(CARPETA_MUSICA, { recursive: true })
        fs.writeFileSync(path.join(CARPETA_MUSICA, final), contenido)
        responder(res, 200, { archivo: final })
      })

      server.middlewares.use('/api/abrir.php', async (req, res) => {
        const { clave } = await leerJson(req)
        // pequeña espera para que se note la animación de "comprobando"
        await new Promise((r) => setTimeout(r, 400))
        const fila = filas.find((f) => f.clave === clave)
        if (!fila) return responder(res, 404, { error: 'Esa clave no abre ningún regalo… ¿la has escrito bien?' })
        responder(res, 200, publica(fila))
      })

      server.middlewares.use('/api/admin.php', async (req, res) => {
        const cuerpo = await leerJson(req)
        const accion = cuerpo.accion

        if (accion === 'sesion') return responder(res, 200, { conectado: adminConectado })
        if (accion === 'login') {
          if (cuerpo.password !== 'admin') return responder(res, 401, { error: 'Contraseña incorrecta.' })
          adminConectado = true
          return responder(res, 200, { conectado: true })
        }
        if (accion === 'logout') {
          adminConectado = false
          return responder(res, 200, { conectado: false })
        }
        if (!adminConectado) return responder(res, 401, { error: 'Tienes que iniciar sesión.' })

        const id = Number(cuerpo.id)
        const datos = cuerpo.datos as (Omit<Fila, 'id' | 'creada'>) | undefined

        switch (accion) {
          case 'listarMusica':
            return responder(res, 200, archivosMusica())
          case 'borrarMusica': {
            const archivo = String(cuerpo.archivo)
            if (!archivosMusica().includes(archivo)) return responder(res, 404, { error: 'No existe ese archivo.' })
            fs.unlinkSync(path.join(CARPETA_MUSICA, archivo))
            filas.forEach((f) => f.musica === archivo && (f.musica = ''))
            return responder(res, 200, { archivo })
          }
          case 'listar':
            return responder(
              res,
              200,
              filas.map((f) => ({
                id: f.id,
                para: f.para,
                de: f.de,
                extracto: f.texto.slice(0, 80),
                tieneFoto: f.foto !== null,
                musica: f.musica,
                creada: f.creada,
              })),
            )
          case 'obtener': {
            const fila = filas.find((f) => f.id === id)
            return fila ? responder(res, 200, publica(fila)) : responder(res, 404, { error: 'No existe.' })
          }
          case 'crear': {
            if (!datos?.clave) return responder(res, 400, { error: 'La clave es obligatoria.' })
            if (filas.some((f) => f.clave === datos.clave))
              return responder(res, 409, { error: 'Esa clave ya la usa otra dedicatoria. Elige otra.' })
            filas.push({ ...datos, id: siguienteId, creada: new Date().toISOString() })
            return responder(res, 200, { id: siguienteId++ })
          }
          case 'editar': {
            const fila = filas.find((f) => f.id === id)
            if (!fila || !datos) return responder(res, 404, { error: 'No existe.' })
            if (datos.clave && filas.some((f) => f.clave === datos.clave && f.id !== id))
              return responder(res, 409, { error: 'Esa clave ya la usa otra dedicatoria. Elige otra.' })
            Object.assign(fila, { ...datos, clave: datos.clave || fila.clave })
            return responder(res, 200, { id })
          }
          case 'borrar': {
            const pos = filas.findIndex((f) => f.id === id)
            if (pos >= 0) filas.splice(pos, 1)
            return responder(res, 200, { id })
          }
        }
        responder(res, 400, { error: 'Acción desconocida.' })
      })
    },
  }
}
