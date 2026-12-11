<?php
// Parte PÚBLICA: recibe una clave y, si es correcta, devuelve su dedicatoria.
declare(strict_types=1);
require __DIR__ . '/comun.php';

$entrada = leerJson();
$clave = (string) ($entrada['clave'] ?? '');

if (trim($clave) === '' || strlen($clave) > 200) {
    responder(400, ['error' => 'Escribe una clave.']);
}

// Máximo 10 fallos cada 15 minutos por IP
if (demasiadosIntentos('abrir', 10, 15)) {
    responder(429, ['error' => 'Demasiados intentos. Espera unos minutos y vuelve a probar.']);
}

$consulta = bd()->prepare('SELECT para, de, texto, foto, musica FROM dedicatorias WHERE clave_hash = ?');
$consulta->execute([hashClave($clave)]);
$fila = $consulta->fetch();

if (!$fila) {
    apuntarIntentoFallido('abrir');
    usleep(300000); // un pequeño retraso hace más lento probar claves al azar
    responder(404, ['error' => 'Esa clave no abre ningún regalo… ¿la has escrito bien?']);
}

responder(200, [
    'para' => $fila['para'],
    'de' => $fila['de'],
    'texto' => $fila['texto'],
    'foto' => $fila['foto'],
    'musica' => $fila['musica'],
]);
