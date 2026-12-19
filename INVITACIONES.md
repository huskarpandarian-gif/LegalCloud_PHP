# Invitaciones de LegalCloud
Proyecto completo para PHP 8.3.36 y Laravel 12. Usa la versión combinada para conservar Firebase. Si usas la de referencia, copia frontend/firebase-applet-config.json y auth-service/app/firebase.json del proyecto anterior. En ambos casos copia .env y .env.split de tu instalación local. Lee esta guía antes del arranque.

## Instalación
1. Guarda una copia de legalcloud_auth en pgAdmin y de los archivos que se reemplazan. Programa una ventana sin actividad. Detén la aplicación antes de modificar el esquema.
2. Extrae el ZIP en una carpeta nueva desde Microservicios. Conserva la anterior como respaldo. Copia las configuraciones indicadas. Abre auth-service/invitations.sql en Query Tool de legalcloud_auth como propietario de users o postgres y ejecuta todo. Comprueba COMMIT. Ante un error ejecuta ROLLBACK y corrige el problema antes de continuar. La migración bloquea users mientras crea índices. Crea organization_invitations y permite varios perfiles Google con distinto organization_id. Mantiene un correo único por empresa y un único acceso por contraseña por correo. Mantiene los id existentes. Concede SELECT, INSERT y UPDATE en la tabla nueva a los roles que pueden actualizar users.
3. En la cuenta remitente habilita verificación en dos pasos y genera una contraseña de aplicación en https://myaccount.google.com/apppasswords. Si tu organización lo impide, consulta a su administrador. Edita .env.split en la raíz, sin duplicar variables. Usa la contraseña de aplicación de 16 caracteres sin espacios.
```dotenv
LC_GMAIL_USER=tu_cuenta@gmail.com
LC_GMAIL_APP_PASSWORD=REEMPLAZAR
LC_INVITE_URL=http://localhost:3000
```
Mantén .env.split privado. SMTP usa smtp.gmail.com con TLS implícito en 465. Para otros equipos usa el origen HTTPS público de LegalCloud, autoriza su dominio en Firebase y configura la publicación segura del gateway. localhost apunta al equipo que abre el enlace.
4. Desde LegalCloud-PHP ejecuta en PowerShell
```
docker compose --env-file .env --env-file .env.split config --quiet
docker compose --env-file .env --env-file .env.split up -d --build
php comprobar.php
```
## Prueba
En Usuarios y roles elige Invitar usuario. Selecciona el rol y un correo de Google controlado por ti. Comprueba el mensaje y revisa Spam. Reenvía después de un minuto y comprueba que solo funciona el último enlace. Cancela otra invitación y comprueba que se rechaza. El enlace caduca a las 48 horas. Las pendientes vencidas se pueden reenviar y cancelar. La aceptación y la cancelación se conservan en la tabla y se registran en auditoría. El envío es síncrono, un envío confirmado por SMTP no garantiza la entrega en bandeja.
Abre el enlace en una ventana nueva. Confirma la empresa y el rol con la misma dirección de Google. Una cuenta nueva entra directamente al equipo. Si ya tiene una empresa con Google, conservará su perfil anterior. Para cambiar de empresa cierra la sesión y entra otra vez con Google. Una cuenta solo con contraseña o vinculada a otra identidad requiere resolver la identidad por separado. No se fusiona por correo. El plan gratuito admite tres usuarios activos.
## Recuperación
Si hay que revertir, detén los servicios y recupera conjuntamente la copia de archivos y el respaldo PostgreSQL. Revisa antes los cambios posteriores al respaldo. El backend anterior presupone que los correos son únicos globalmente.
