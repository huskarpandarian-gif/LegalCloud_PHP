# LegalCloud PHP · instalación local

La carpeta LegalCloud-PHP se extrae junto a LegalCloud. Conserva ambas carpetas. Las dos versiones se conectan a los mismos datos si copias la configuración original. Antes de probar, respalda las tres bases o usa una copia. Para cambiar de versión detén la anterior con Ctrl+C. Volver al código anterior conserva las escrituras que hayas realizado.

## Opción A · Docker Desktop y PostgreSQL en Windows

Abre PowerShell en la nueva carpeta. Solo al instalar por primera vez copia los dos archivos privados. No publiques estos archivos.

```powershell
Copy-Item ..\LegalCloud\.env .\.env
Copy-Item ..\LegalCloud\.env.split .\.env.split
docker compose --env-file .env --env-file .env.split config --quiet
docker compose --env-file .env --env-file .env.split up --build
```

Docker descarga PHP 8.3.36, Composer, Node para compilar React y Poppler para PDF. PostgreSQL continúa en Windows. Debe aceptar las conexiones desde Docker Desktop por host.docker.internal. LC_DOCKER_PORT vale 5432 por defecto. Si tu PostgreSQL usa otro puerto configura LC_DOCKER_PORT en .env. No desactives la autenticación de PostgreSQL. Para detener el conjunto usa Ctrl+C. Puedes reconstruir un servicio individual con el mismo comando up añadiendo --no-deps ai-service.

## Opción B · PowerShell sin Docker

Instala PHP CLI exactamente 8.3.36, Composer 2, Node.js 24 con npm y Poppler con pdftotext en PATH. Habilita pdo_pgsql, mbstring, openssl, curl, fileinfo, dom, xml, Phar, iconv, tokenizer y zip en el php.ini de la consola. En Windows, comprueba php --ini y php -v. El script respeta los archivos de entorno que ya existan e instala cada proyecto desde sus archivos de bloqueo.

```powershell
.\instalar.ps1
php legalcloud.php
```

Si tu política de PowerShell impide el script, copia .env y .env.split como en la opción A y ejecuta los pasos a mano, uno por uno.

```powershell
composer install --working-dir=auth-service --no-dev
composer install --working-dir=documents-service --no-dev
composer install --working-dir=ai-service --no-dev
composer install --working-dir=api-gateway --no-dev
npm.cmd --prefix frontend ci
npm.cmd --prefix frontend run build
php legalcloud.php check
php legalcloud.php
```

## Comprobar y usar

Abre http://localhost:3000 y http://localhost:3000/api/health. El segundo debe indicar ok y cinco componentes disponibles. Con PHP local puedes ejecutar php comprobar.php en otra terminal para comprobar el Gateway sin crear registros. php legalcloud.php check comprueba las bases en modo de lectura. Si modificas React repite npm.cmd --prefix frontend run build y recarga el navegador.

No ejecutes migrate, db:split, seed ni scripts de creación de tablas. Los archivos schema/ son referencias del esquema anterior. Las sesiones, la auditoría y los resúmenes pueden crear registros con el uso normal. La opción local LC_SCHEDULER=false permite desactivar el proceso periódico en pruebas.

## Estructura

| Carpeta | Puerto interno | Responsabilidad |
| --- | --- | --- |
| frontend | 5173 | React 19, Tailwind 4, plantillas y controles JS conservados. PHP sirve los archivos compilados |
| api-gateway | 3000 | Laravel 12, proxy HTTP, archivos, rutas de interfaz y eventos SSE |
| auth-service | 4001 | legalcloud_auth, 7 tablas. Sesiones, organizaciones, roles, administración y auditoría |
| documents-service | 4002 | legalcloud_documents, 7 tablas. Expedientes, archivos, versiones, búsqueda, OCR y notificaciones |
| ai-service | 4003 | legalcloud_ai, 2 tablas. Conversaciones, mensajes, citas y Gemini |

Los cuatro proyectos PHP tienen composer.json, composer.lock, artisan, routes/api.php y controladores de solicitudes en app/. El lanzador local distribuye las variables desde la raíz. Para iniciar por separado usa php legalcloud.php seguido del nombre de la carpeta, una terminal por proyecto. En Docker los servicios se comunican por sus nombres de red. Se publica solo el puerto del Gateway en localhost. El servidor PHP integrado está pensado para pruebas locales.

La implementación conserva plantillas y controladores de eventos del frontend anterior. React monta el diseño y actualiza las vistas. La consola especial de superadministración conserva sus vistas en PHP. No se necesita Express para ejecutar las APIs. Las comprobaciones de Google requieren que localhost esté autorizado en Firebase. El asistente y OCR de imágenes requieren una clave Gemini válida. Sin Stripe se conserva el checkout de demostración. Evita introducir datos reales de pago.

## Validación y límites

Consulta PRUEBAS.md. Las pruebas de integración deben hacerse sobre datos ficticios. No se garantiza identidad de resultados de OCR, posición de los resultados de búsqueda, resúmenes o respuestas generativas entre implementaciones.
