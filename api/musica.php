<?php
// Subida de música (solo administrador).
// El navegador envía el archivo tal cual en el cuerpo de la petición, con su nombre
// en la cabecera "X-Nombre-Archivo". Esa cabecera propia hace además que otra web
// no pueda enviar esta petición en nombre del admin.
declare(strict_types=1);
require __DIR__ . '/comun.php';

const TAMANO_MAXIMO = 10 * 1024 * 1024; // 10 MB (límite de InfinityFree por archivo)

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    responder(405, ['error' => 'Método no permitido.']);
}
if (!sesionAdmin()) {
    responder(401, ['error' => 'Tienes que iniciar sesión.']);
}

$nombreOriginal = rawurldecode((string) ($_SERVER['HTTP_X_NOMBRE_ARCHIVO'] ?? ''));
if ($nombreOriginal === '') {
    responder(400, ['error' => 'Falta el nombre del archivo.']);
}

// Extensión permitida
$extension = strtolower(pathinfo($nombreOriginal, PATHINFO_EXTENSION));
if (!in_array($extension, ['mp3', 'wav'], true)) {
    responder(400, ['error' => 'Solo se admiten archivos .mp3 o .wav.']);
}

// Leer el contenido (como mucho TAMANO_MAXIMO + 1 bytes, para detectar si se pasa)
$contenido = (string) file_get_contents('php://input', false, null, 0, TAMANO_MAXIMO + 1);
if ($contenido === '') {
    responder(400, ['error' => 'El archivo está vacío o es demasiado grande para el servidor.']);
}
if (strlen($contenido) > TAMANO_MAXIMO) {
    responder(400, ['error' => 'El archivo pasa de 10 MB. Prueba con un mp3 (ocupa mucho menos que un wav).']);
}

// Comprobar que de verdad es audio mirando los primeros bytes ("firma" del formato)
$esMp3 = str_starts_with($contenido, 'ID3') || (ord($contenido[0]) === 0xFF && (ord($contenido[1] ?? "\0") & 0xE0) === 0xE0);
$esWav = substr($contenido, 0, 4) === 'RIFF' && substr($contenido, 8, 4) === 'WAVE';
if (($extension === 'mp3' && !$esMp3) || ($extension === 'wav' && !$esWav)) {
    responder(400, ['error' => 'El archivo no parece un ' . $extension . ' válido.']);
}

// Nombre seguro: solo letras sin tildes, números, guiones. "Campana Sobre Campana!.MP3" -> "campana-sobre-campana.mp3"
$base = normalizarClave(pathinfo($nombreOriginal, PATHINFO_FILENAME));
$base = trim((string) preg_replace('/[^a-z0-9]+/', '-', $base), '-');
$base = substr($base !== '' ? $base : 'cancion', 0, 80);

if (!is_dir(CARPETA_MUSICA) && !mkdir(CARPETA_MUSICA, 0755, true)) {
    throw new RuntimeException('No se pudo crear la carpeta de música');
}

// Si ya existe un archivo con ese nombre, añadimos -2, -3...
$nombre = "$base.$extension";
for ($i = 2; file_exists(CARPETA_MUSICA . '/' . $nombre); $i++) {
    $nombre = "$base-$i.$extension";
}

if (file_put_contents(CARPETA_MUSICA . '/' . $nombre, $contenido) === false) {
    throw new RuntimeException('No se pudo guardar el archivo de música');
}

responder(200, ['archivo' => $nombre]);
