<?php
// Funciones compartidas por abrir.php y admin.php.
declare(strict_types=1);

require __DIR__ . '/config.php';

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

// Si algo falla, respondemos un error genérico (sin dar detalles internos)
set_exception_handler(function (Throwable $e) {
    error_log($e->getMessage());
    responder(500, ['error' => 'Error del servidor. Inténtalo más tarde.']);
});

// Carpeta donde se guardan los mp3/wav subidos desde el panel (htdocs/musica/)
const CARPETA_MUSICA = __DIR__ . '/../musica';

// Música integrada (sintetizada en el navegador, no es un archivo)
const MUSICA_INTEGRADA = 'noche-de-paz';

// Carpeta propia para las sesiones del admin. En un hosting compartido, la carpeta común de
// sesiones la limpian otras webs y PHP borra las sesiones tras ~24 min sin actividad: al
// escribir una carta larga te echaba del panel. Aquí duran hasta 8 h sin actividad.
const CARPETA_SESIONES = __DIR__ . '/sesiones';
const DURACION_SESION = 8 * 3600; // segundos

function prepararCarpetaSesiones(): void
{
    if (!is_dir(CARPETA_SESIONES) && !@mkdir(CARPETA_SESIONES, 0700)) {
        return; // si no se puede crear, PHP usará su carpeta de siempre
    }
    // Nadie puede descargar estos ficheros desde el navegador
    $htaccess = CARPETA_SESIONES . '/.htaccess';
    if (!is_file($htaccess)) {
        @file_put_contents($htaccess, implode("\n", [
            '<IfModule mod_authz_core.c>',
            '  Require all denied',
            '</IfModule>',
            '<IfModule !mod_authz_core.c>',
            '  Order allow,deny',
            '  Deny from all',
            '</IfModule>',
            '',
        ]));
    }
    if (is_writable(CARPETA_SESIONES)) {
        session_save_path(CARPETA_SESIONES);
    }
}

// Abre la sesión PHP del administrador y dice si ha iniciado sesión.
// Cookie solo por HTTP (no accesible desde JS) y solo desde esta web.
function sesionAdmin(): bool
{
    if (session_status() !== PHP_SESSION_ACTIVE) {
        prepararCarpetaSesiones();
        ini_set('session.gc_maxlifetime', (string) DURACION_SESION);
        session_name('navidad_admin');
        session_set_cookie_params([
            'lifetime' => 0,
            'path' => '/',
            'httponly' => true,
            'samesite' => 'Strict',
            'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
        ]);
        session_start();
    }
    return !empty($_SESSION['admin']);
}

// Lista de archivos de música subidos (solo .mp3 y .wav)
function archivosMusica(): array
{
    if (!is_dir(CARPETA_MUSICA)) return [];
    $archivos = array_values(array_filter(
        scandir(CARPETA_MUSICA),
        fn ($f) => preg_match('/^[a-z0-9_-]+\.(mp3|wav)$/', $f) === 1
    ));
    sort($archivos);
    return $archivos;
}

// Envía una respuesta JSON y termina
function responder(int $estado, array $datos): void
{
    http_response_code($estado);
    echo json_encode($datos, JSON_UNESCAPED_UNICODE);
    exit;
}

// Conexión a MySQL (se crea una sola vez)
function bd(): PDO
{
    static $pdo = null;
    if ($pdo === null) {
        $pdo = new PDO(
            'mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=utf8mb4',
            DB_USER,
            DB_PASS,
            [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
            ]
        );
    }
    return $pdo;
}

// Lee el cuerpo JSON de la petición. Solo aceptamos POST con JSON
// (eso además evita que otra web pueda enviar formularios en nombre del admin).
function leerJson(): array
{
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
        responder(405, ['error' => 'Método no permitido.']);
    }
    $tipo = $_SERVER['CONTENT_TYPE'] ?? '';
    if (stripos($tipo, 'application/json') !== 0) {
        responder(415, ['error' => 'Se esperaba JSON.']);
    }
    $datos = json_decode((string) file_get_contents('php://input'), true);
    return is_array($datos) ? $datos : [];
}

// Igual que normalizarClave() de src/api.ts: sin mayúsculas, tildes ni espacios de más
function normalizarClave(string $clave): string
{
    $clave = trim((string) preg_replace('/\s+/u', ' ', $clave));
    $clave = function_exists('mb_strtolower') ? mb_strtolower($clave, 'UTF-8') : strtolower($clave);
    return strtr($clave, [
        'á' => 'a', 'à' => 'a', 'ä' => 'a', 'â' => 'a',
        'é' => 'e', 'è' => 'e', 'ë' => 'e', 'ê' => 'e',
        'í' => 'i', 'ì' => 'i', 'ï' => 'i', 'î' => 'i',
        'ó' => 'o', 'ò' => 'o', 'ö' => 'o', 'ô' => 'o',
        'ú' => 'u', 'ù' => 'u', 'ü' => 'u', 'û' => 'u',
        'ñ' => 'n', 'ç' => 'c',
    ]);
}

// La clave NUNCA se guarda tal cual: se guarda su HMAC-SHA256 con la "pimienta" secreta.
// Así, aunque alguien viera la base de datos, no sabría las claves.
function hashClave(string $clave): string
{
    return hash_hmac('sha256', normalizarClave($clave), CLAVE_PEPPER);
}

// ---------- Límite de intentos (contra quien intente adivinar claves) ----------

function ipCliente(): string
{
    return substr((string) ($_SERVER['REMOTE_ADDR'] ?? 'desconocida'), 0, 45);
}

function demasiadosIntentos(string $tipo, int $maximo, int $minutos): bool
{
    // De paso, limpiamos intentos antiguos
    bd()->exec('DELETE FROM intentos WHERE momento < NOW() - INTERVAL 1 DAY');

    $consulta = bd()->prepare(
        'SELECT COUNT(*) FROM intentos WHERE ip = ? AND tipo = ? AND momento > NOW() - INTERVAL ? MINUTE'
    );
    $consulta->execute([ipCliente(), $tipo, $minutos]);
    return (int) $consulta->fetchColumn() >= $maximo;
}

function apuntarIntentoFallido(string $tipo): void
{
    bd()->prepare('INSERT INTO intentos (ip, tipo) VALUES (?, ?)')->execute([ipCliente(), $tipo]);
}
