-- Estructura de la base de datos (SIN datos: las dedicatorias solo existen en el servidor).
-- Ejecuta esto una vez en phpMyAdmin (InfinityFree → MySQL Databases → phpMyAdmin → pestaña SQL).

CREATE TABLE IF NOT EXISTS dedicatorias (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  clave_hash  CHAR(64)     NOT NULL,            -- HMAC-SHA256 de la clave, nunca la clave en sí
  para        VARCHAR(100) NOT NULL DEFAULT '',
  de          VARCHAR(100) NOT NULL DEFAULT '',
  texto       TEXT         NOT NULL,
  foto        MEDIUMTEXT   NULL,                -- imagen como "data URL" base64 (ya reducida por el navegador)
  musica      VARCHAR(120) NOT NULL DEFAULT '',  -- '' = sin música, 'noche-de-paz' = integrada, o nombre de un archivo de musica/
  creada      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_clave (clave_hash)              -- dos dedicatorias no pueden tener la misma clave
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Intentos fallidos (para frenar a quien intente adivinar claves)
CREATE TABLE IF NOT EXISTS intentos (
  id       INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  ip       VARCHAR(45)  NOT NULL,
  tipo     VARCHAR(10)  NOT NULL,               -- 'abrir' o 'login'
  momento  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_ip_tipo_momento (ip, tipo, momento)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
