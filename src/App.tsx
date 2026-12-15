import { useEffect, useState } from 'react'
import Nieve from './components/Nieve'
import Inicio from './components/Inicio'
import Admin from './components/Admin'

// "Rutas" muy sencillas con el # de la URL, para no necesitar configurar el servidor:
//   https://tuweb/            -> página para abrir un regalo
//   https://tuweb/#/admin...  -> panel de administración (Admin.tsx reparte el resto de la ruta)
function leerRuta() {
  return window.location.hash.startsWith('#/admin') ? 'admin' : 'inicio'
}

function App() {
  const [ruta, setRuta] = useState(leerRuta)

  // Escuchar cambios del # (por ejemplo, al pulsar "atrás" en el navegador)
  useEffect(() => {
    const alCambiar = () => setRuta(leerRuta())
    window.addEventListener('hashchange', alCambiar)
    return () => window.removeEventListener('hashchange', alCambiar)
  }, [])

  return (
    <>
      <Nieve />
      {/* El suelo nevado solo en la parte pública (en el panel taparía los formularios) */}
      {ruta !== 'admin' && <div className="suelo-nieve print:hidden" />}
      <main className="relative z-10 min-h-screen print:min-h-0">
        {ruta === 'admin' ? <Admin /> : <Inicio />}
      </main>
    </>
  )
}

export default App
