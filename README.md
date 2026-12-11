# 🎁 Dedicatorias navideñas

Pequeña aplicación web para escribir dedicatorias navideñas personalizadas. Cada dedicatoria
tiene una **palabra mágica** (clave) y solo se abre cuando alguien la escribe: entonces el
regalo se desenvuelve y aparece la carta (con foto, firma, música opcional y opción de PDF).

**Software libre y de código abierto** bajo licencia [MIT](LICENSE): puedes usarlo, estudiarlo,
modificarlo y compartirlo libremente.

> 🤖 **El código de este proyecto lo ha escrito Claude** (el asistente de IA de Anthropic, con
> Claude Code), a partir de las ideas, peticiones y pruebas de [aloxvim](https://github.com/aloxvim),
> como proyecto de aprendizaje de React (ver también
> [cartas-dedicatoria](https://github.com/aloxvim/cartas-dedicatoria)).

## 🔒 ¿Dónde están las dedicatorias?

**No están en este repositorio.** Aquí solo está el código. Los textos, nombres, fotos y claves
viven en una base de datos MySQL del servidor (InfinityFree), y el navegador solo recibe una
dedicatoria cuando envía su clave correcta.

- Las claves no se guardan tal cual: se guarda su HMAC-SHA256 con una "pimienta" secreta.
- Hay límite de intentos fallidos por IP (10 cada 15 min para abrir, 5 para el admin).
- Los secretos (contraseña de MySQL, contraseña de admin, pimienta) están en `api/config.php`,
  que está en `.gitignore`. En el repo solo va la plantilla `api/config.example.php`.

## 🧱 Estructura

```
src/                 → la web en React (Vite + Tailwind)
  components/
    Inicio.tsx       → regalo cerrado + campo de la clave
    Regalo.tsx       → caja de regalo en CSS y su animación
    Carta.tsx        → la carta abierta (también es lo que se imprime)
    Admin.tsx        → panel #/admin (login + lista)
    FormDedicatoria.tsx → crear / editar
  api.ts             → llamadas a la API
  musica.ts          → reproduce los mp3/wav subidos o "Noche de paz" generada con Web Audio
api/                 → la API en PHP (se sube al servidor junto con dist/)
  musica.php         → subida de canciones desde el panel
public/musica/.htaccess → protege la carpeta musica/ del servidor (solo sirve .mp3/.wav)
sql/schema.sql       → tablas de la base de datos (sin datos)
dev/mock-api.ts      → API falsa en memoria, solo para `pnpm dev`
```

## 💻 Desarrollo en local

```bash
pnpm install
pnpm dev
```

Sin PHP ni MySQL: `pnpm dev` usa una **API simulada** en memoria.

- Clave de ejemplo: `prueba`
- Panel: http://localhost:5173/#/admin → contraseña `admin`

Las canciones que subas en local se guardan en `dev/musica-subida/` (no va a GitHub).

(Si tienes PHP en local, `API_PHP=http://localhost:8000 pnpm dev` usa la API PHP real.)

## 🚀 Publicar en InfinityFree

**Necesitas:** Node.js + pnpm en tu ordenador, una cuenta gratuita de
[InfinityFree](https://www.infinityfree.com/) y (opcional) un cliente FTP como FileZilla.

1. **Crear la cuenta y el hosting** en InfinityFree. Los subdominios gratuitos
   (`*.infinityfreeapp.com`, etc.) ya tienen HTTPS automático; entra siempre por `https://`.
   ⏳ Una cuenta nueva puede tardar desde minutos hasta 72 h en funcionar: mientras tanto es normal
   ver errores (p. ej. **502 Bad Gateway** en todas las páginas).
2. **Base de datos:** en el panel → *MySQL Databases* crea una BD. Abre *phpMyAdmin*,
   pestaña *SQL*, pega el contenido de `sql/schema.sql` y ejecútalo.
3. **Configuración:** copia `api/config.example.php` como `api/config.php` y rellénalo con los datos
   de MySQL (los muestra el panel), tu contraseña de admin y una pimienta aleatoria larga.
   ⚠️ No cambies la pimienta después de crear dedicatorias.
4. **Compilar:** `pnpm build` → genera la carpeta `dist/`.
5. **Subir** (con FileZilla por FTP o con el *File Manager*) a la carpeta `htdocs/`:
   - todo el **contenido** de `dist/` (index.html, assets/, favicon.svg, robots.txt, musica/)
   - la carpeta **`api/` completa**, incluido `config.php` y el `.htaccess`
     (`config.example.php` no hace falta)

   ⚠️ El `index.html` bueno es el de **`dist/`**, no el de la raíz del proyecto (ese es el de
   desarrollo y deja la página en blanco). Y comprueba que los `.htaccess` (ficheros ocultos) se
   han subido: en FileZilla, *Servidor → Forzar mostrar archivos ocultos*.

   (El contenido de `dist/` incluye `musica/.htaccess`; las canciones se suben luego desde el panel
   y se quedan en `htdocs/musica/` aunque vuelvas a subir la web.)

   Queda así:
   ```
   htdocs/
     index.html
     assets/...
     musica/
       .htaccess  (+ las canciones que subas desde el panel)
     api/
       .htaccess  abrir.php  admin.php  comun.php  config.php  musica.php
   ```
6. **Comprobar:**
   - `https://tu-dominio/api/config.php` debe dar **403 Forbidden** (si no, falta `api/.htaccess`).
   - `https://tu-dominio/api/` no debe listar los ficheros.
7. Entra en `https://tu-dominio/#/admin`, inicia sesión, crea una dedicatoria de prueba, ábrela
   con su clave (también desde el móvil), y bórrala. Después, crea las de verdad.

**Actualizar** la web más adelante: repite los pasos 4 y 5 (las dedicatorias siguen en la base de
datos). Sube siempre `index.html` y `assets/` juntos: los nombres de los ficheros de `assets/`
cambian en cada compilación.

> La web y la API tienen que estar **en el mismo dominio de InfinityFree**: su protección
> anti-bots bloquea las peticiones que vienen de otros dominios (por eso no se usa GitHub Pages).

## 🎵 Música

En el panel, cada dedicatoria puede tener: sin música, "Noche de paz" (integrada, sintetizada en el
navegador) o una canción subida por ti (mp3 o wav, máx. 10 MB; mejor mp3). Las canciones están en
`htdocs/musica/` y **no** van a GitHub. Su URL es pública, así que no pongas nombres de personas
en el nombre del archivo.

## 🧑‍💻 Créditos

- Fuente "Patrick Hand" y "Mountains of Christmas" — Google Fonts (SIL Open Font License).
- Melodía "Noche de paz" (Franz X. Gruber, 1818) — dominio público.
- Código: escrito por Claude (Anthropic) con Claude Code, para [aloxvim](https://github.com/aloxvim).

## 📄 Licencia

[MIT](LICENSE) — software libre y de código abierto.
