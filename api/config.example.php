<?php
// PLANTILLA de configuración.
// 1. Copia este fichero como "config.php" (en la misma carpeta api/).
// 2. Rellena los valores reales.
// 3. config.php está en .gitignore: NUNCA lo subas a GitHub.

// Datos de MySQL (los encuentras en el panel de InfinityFree → "MySQL Databases")
const DB_HOST = 'sqlXXX.infinityfree.com';
const DB_NAME = 'if0_XXXXXXXX_navidad';
const DB_USER = 'if0_XXXXXXXX';
const DB_PASS = 'tu-contraseña-de-mysql';

// Contraseña para entrar en el panel de administración (#/admin).
// Usa una larga y que no uses en otro sitio.
const ADMIN_PASSWORD = 'cambia-esto-por-una-contraseña-larga';

// "Pimienta" secreta con la que se calculan los hashes de las claves.
// Pon una cadena aleatoria larga (p. ej. 40 caracteres al azar) y NO la cambies
// después: si cambia, ninguna clave guardada volverá a funcionar.
const CLAVE_PEPPER = 'pon-aqui-una-cadena-aleatoria-muy-larga';
