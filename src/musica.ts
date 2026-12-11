// Música de fondo. Dos posibilidades:
//  - Un archivo mp3/wav subido desde el panel (carpeta musica/ del servidor).
//  - La melodía integrada: "Noche de paz" (Franz Gruber, 1818 — dominio público)
//    generada con la Web Audio API, con sonido de "caja de música".

import { MUSICA_INTEGRADA } from './api'

// Frecuencias de las notas (en Hz)
const N = {
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46,
}

// Melodía: [nota, duración en corcheas]. El compás es 6/8.
const MELODIA: [number, number][] = [
  [N.G4, 3], [N.A4, 1], [N.G4, 2], [N.E4, 6],
  [N.G4, 3], [N.A4, 1], [N.G4, 2], [N.E4, 6],
  [N.D5, 4], [N.D5, 2], [N.B4, 6],
  [N.C5, 4], [N.C5, 2], [N.G4, 6],
  [N.A4, 4], [N.A4, 2], [N.C5, 3], [N.B4, 1], [N.A4, 2],
  [N.G4, 3], [N.A4, 1], [N.G4, 2], [N.E4, 6],
  [N.A4, 4], [N.A4, 2], [N.C5, 3], [N.B4, 1], [N.A4, 2],
  [N.G4, 3], [N.A4, 1], [N.G4, 2], [N.E4, 6],
  [N.D5, 4], [N.D5, 2], [N.F5, 3], [N.D5, 1], [N.B4, 2],
  [N.C5, 6], [N.E5, 6],
  [N.C5, 3], [N.G4, 1], [N.E4, 2], [N.G4, 3], [N.F4, 1], [N.D4, 2],
  [N.C4, 12],
]

const CORCHEA = 0.32 // segundos que dura una corchea
const PAUSA_ENTRE_VUELTAS = 2 // segundos de silencio antes de repetir

let contexto: AudioContext | null = null
let volumenGeneral: GainNode | null = null
let temporizador: number | undefined

// Una nota con sonido de campanita: onda senoidal + un armónico, que se apaga poco a poco
function tocarNota(frecuencia: number, inicio: number, duracion: number) {
  if (!contexto || !volumenGeneral) return

  for (const [multiplicador, volumen] of [[1, 0.5], [2, 0.12], [3, 0.05]]) {
    const oscilador = contexto.createOscillator()
    const envolvente = contexto.createGain()
    oscilador.type = 'sine'
    oscilador.frequency.value = frecuencia * multiplicador

    const final = inicio + Math.max(duracion, 0.6) + 0.8
    envolvente.gain.setValueAtTime(0, inicio)
    envolvente.gain.linearRampToValueAtTime(volumen, inicio + 0.01) // ataque rápido
    envolvente.gain.exponentialRampToValueAtTime(0.0001, final) // se apaga despacio

    oscilador.connect(envolvente).connect(volumenGeneral)
    oscilador.start(inicio)
    oscilador.stop(final)
  }
}

// Programa la canción entera y, al acabar, vuelve a empezar
function programarVuelta() {
  if (!contexto) return
  let momento = contexto.currentTime + 0.1
  for (const [frecuencia, corcheas] of MELODIA) {
    tocarNota(frecuencia, momento, corcheas * CORCHEA)
    momento += corcheas * CORCHEA
  }
  const duracionTotal = momento - contexto.currentTime + PAUSA_ENTRE_VUELTAS
  temporizador = window.setTimeout(programarVuelta, duracionTotal * 1000)
}

// ---------- Control general ----------

let audio: HTMLAudioElement | null = null // si suena un archivo
let sonando = false

// "musica" es lo que trae la dedicatoria: '' (nada), MUSICA_INTEGRADA o un nombre de archivo.
// Debe llamarse después de un clic del usuario (los navegadores no dejan sonar audio antes).
export function empezarMusica(musica: string) {
  pararMusica()
  if (!musica) return

  sonando = true
  if (musica === MUSICA_INTEGRADA) {
    empezarMelodiaIntegrada()
    return
  }

  audio = new Audio(`musica/${encodeURIComponent(musica)}`)
  audio.loop = true
  audio.volume = 0
  // Si el navegador bloquea el sonido, lo apuntamos para que el botón muestre "Poner música"
  audio.play().catch(() => (sonando = false))
  subirVolumen(audio)
}

export function pararMusica() {
  sonando = false
  pararMelodiaIntegrada()
  if (audio) {
    const a = audio
    audio = null
    bajarVolumenYParar(a)
  }
}

export function estaSonando() {
  return sonando
}

// Entrada y salida suaves del volumen de los archivos
function subirVolumen(a: HTMLAudioElement) {
  const intervalo = window.setInterval(() => {
    if (a !== audio) return window.clearInterval(intervalo)
    a.volume = Math.min(0.7, a.volume + 0.05)
    if (a.volume >= 0.7) window.clearInterval(intervalo)
  }, 100)
}

// Se para por número de pasos (no por volumen), porque en iPhone/iPad
// el volumen no se puede cambiar desde código y nunca llegaría a 0.
function bajarVolumenYParar(a: HTMLAudioElement) {
  let pasos = 0
  const intervalo = window.setInterval(() => {
    a.volume = Math.max(0, a.volume - 0.07)
    if (++pasos >= 10) {
      a.pause()
      window.clearInterval(intervalo)
    }
  }, 50)
}

// ---------- Melodía integrada ----------

function empezarMelodiaIntegrada() {
  contexto = new AudioContext()
  volumenGeneral = contexto.createGain()
  volumenGeneral.gain.value = 0.25
  volumenGeneral.connect(contexto.destination)
  programarVuelta()
}

function pararMelodiaIntegrada() {
  window.clearTimeout(temporizador)
  if (contexto) {
    // bajamos el volumen suavemente antes de cerrar
    const ctx = contexto
    volumenGeneral?.gain.setTargetAtTime(0, ctx.currentTime, 0.2)
    window.setTimeout(() => ctx.close(), 600)
  }
  contexto = null
  volumenGeneral = null
}
