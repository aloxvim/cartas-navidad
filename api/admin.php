<?php
// Parte de ADMINISTRACIÓN: crear, editar, listar y borrar dedicatorias.
// Todas las acciones (salvo login/sesion) requieren haber iniciado sesión.
declare(strict_types=1);
require __DIR__ . '/comun.php';

$conectado = sesionAdmin();
$entrada = leerJson();
$accion = (string) ($entrada['accion'] ?? '');

// ---------- Sesión ----------

if ($accion === 'sesion') {
    responder(200, ['conectado' => $conectado]);
}

if ($accion === 'login') {
    // Máximo 5 fallos cada 15 minutos por IP
    if (demasiadosIntentos('login', 5, 15)) {
        responder(429, ['error' => 'Demasiados intentos. Espera 15 minutos.']);
    }
    $password = (string) ($entrada['password'] ?? '');
    if (!hash_equals(ADMIN_PASSWORD, $password)) {
        apuntarIntentoFallido('login');
        responder(401, ['error' => 'Contraseña incorrecta.']);
    }
    session_regenerate_id(true);
    $_SESSION['admin'] = true;
    responder(200, ['conectado' => true]);
}

if ($accion === 'logout') {
    $_SESSION = [];
    session_destroy();
    responder(200, ['conectado' => false]);
}

if (!$conectado) {
    responder(401, ['error' => 'Tienes que iniciar sesión.']);
}

// ---------- Validación de los datos del formulario ----------

function validarDatos(array $d): array
{
    $para = trim((string) ($d['para'] ?? ''));
    $de = trim((string) ($d['de'] ?? ''));
    $texto = trim((string) ($d['texto'] ?? ''));
    $clave = (string) ($d['clave'] ?? '');
    $foto = $d['foto'] ?? null;
    $musica = (string) ($d['musica'] ?? '');

    // La música tiene que ser: ninguna, la integrada, o un archivo que exista
    if ($musica !== '' && $musica !== MUSICA_INTEGRADA && !in_array($musica, archivosMusica(), true)) {
        responder(400, ['error' => 'Esa música no existe.']);
    }

    if ($texto === '') responder(400, ['error' => 'La dedicatoria no puede estar vacía.']);
    if (mb_strlen($texto) > 10000) responder(400, ['error' => 'La dedicatoria es demasiado larga.']);
    if (mb_strlen($para) > 100 || mb_strlen($de) > 100) responder(400, ['error' => 'Nombre demasiado largo.']);
    if (strlen($clave) > 200) responder(400, ['error' => 'Clave demasiado larga.']);

    if ($foto !== null) {
        $foto = (string) $foto;
        if (!preg_match('#^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$#', $foto)) {
            responder(400, ['error' => 'Formato de foto no válido.']);
        }
        if (strlen($foto) > 2000000) responder(400, ['error' => 'La foto es demasiado grande.']);
    }

    return compact('para', 'de', 'texto', 'clave', 'foto', 'musica');
}

// MySQL devuelve el código 23000 si la clave (su hash) ya existe
function esClaveRepetida(PDOException $e): bool
{
    return (string) $e->getCode() === '23000';
}

$id = (int) ($entrada['id'] ?? 0);

switch ($accion) {
    case 'listar':
        $filas = bd()->query(
            'SELECT id, para, de, LEFT(texto, 80) AS extracto, foto IS NOT NULL AS tieneFoto, musica, creada
             FROM dedicatorias ORDER BY creada DESC'
        )->fetchAll();
        foreach ($filas as &$f) {
            $f['id'] = (int) $f['id'];
            $f['tieneFoto'] = (bool) $f['tieneFoto'];
        }
        responder(200, $filas);

    case 'obtener':
        $consulta = bd()->prepare('SELECT para, de, texto, foto, musica FROM dedicatorias WHERE id = ?');
        $consulta->execute([$id]);
        $fila = $consulta->fetch();
        if (!$fila) responder(404, ['error' => 'No existe esa dedicatoria.']);
        responder(200, $fila);

    case 'crear':
        $d = validarDatos((array) ($entrada['datos'] ?? []));
        if (trim($d['clave']) === '') responder(400, ['error' => 'La clave es obligatoria.']);
        try {
            bd()->prepare(
                'INSERT INTO dedicatorias (clave_hash, para, de, texto, foto, musica) VALUES (?, ?, ?, ?, ?, ?)'
            )->execute([hashClave($d['clave']), $d['para'], $d['de'], $d['texto'], $d['foto'], $d['musica']]);
        } catch (PDOException $e) {
            if (esClaveRepetida($e)) responder(409, ['error' => 'Esa clave ya la usa otra dedicatoria. Elige otra.']);
            throw $e;
        }
        responder(200, ['id' => (int) bd()->lastInsertId()]);

    case 'editar':
        $d = validarDatos((array) ($entrada['datos'] ?? []));
        try {
            if (trim($d['clave']) === '') {
                // Sin clave nueva: se mantiene la que había
                bd()->prepare('UPDATE dedicatorias SET para = ?, de = ?, texto = ?, foto = ?, musica = ? WHERE id = ?')
                    ->execute([$d['para'], $d['de'], $d['texto'], $d['foto'], $d['musica'], $id]);
            } else {
                bd()->prepare('UPDATE dedicatorias SET clave_hash = ?, para = ?, de = ?, texto = ?, foto = ?, musica = ? WHERE id = ?')
                    ->execute([hashClave($d['clave']), $d['para'], $d['de'], $d['texto'], $d['foto'], $d['musica'], $id]);
            }
        } catch (PDOException $e) {
            if (esClaveRepetida($e)) responder(409, ['error' => 'Esa clave ya la usa otra dedicatoria. Elige otra.']);
            throw $e;
        }
        responder(200, ['id' => $id]);

    case 'listarMusica':
        responder(200, archivosMusica());

    case 'borrarMusica':
        $archivo = (string) ($entrada['archivo'] ?? '');
        if (!in_array($archivo, archivosMusica(), true)) responder(404, ['error' => 'No existe ese archivo.']);
        unlink(CARPETA_MUSICA . '/' . $archivo);
        // Las dedicatorias que la usaban se quedan sin música
        bd()->prepare("UPDATE dedicatorias SET musica = '' WHERE musica = ?")->execute([$archivo]);
        responder(200, ['archivo' => $archivo]);

    case 'borrar':
        bd()->prepare('DELETE FROM dedicatorias WHERE id = ?')->execute([$id]);
        responder(200, ['id' => $id]);
}

responder(400, ['error' => 'Acción desconocida.']);
