# PINK NOISE

Sitio institucional bilingüe construido con Next.js App Router, TypeScript y Tailwind CSS. Se ejecuta como aplicación Next.js dinámica, sin exportación estática ni base de datos para mostrar el contenido versionado. El despliegue utiliza `@opennextjs/cloudflare` sobre Cloudflare Workers.

## Desarrollo y compilación

En Windows PowerShell:

```powershell
npm.cmd install
npm.cmd run dev
npm.cmd run build
npm.cmd run cf:preview
```

`npm.cmd run build` ejecuta la compilación estándar de Next.js. `npm.cmd run cf:preview` convierte la compilación a Worker y la prueba con el runtime local de Cloudflare.

## Idiomas y contenido

- `/es/` y `/en/` son las versiones española e inglesa.
- El contenido bilingüe versionado vive en `src/data/site-content.json`; el esquema y las migraciones están en `src/data/site-content.ts`.
- Los perfiles públicos usan `/[locale]/artists/[slug]/` y leen el contenido de artistas versionado.
- Solo los artistas publicados aparecen en el catálogo público; los perfiles ocultan los campos opcionales vacíos.

## Panel y publicación local

Para editar contenido en este equipo, ejecuta `npm.cmd run admin:local` o abre `start-admin-local.cmd` y visita `http://127.0.0.1:3000/admin/`.

- Guardar conserva el borrador en el navegador; no lo publica a visitantes.
- Previsualizar, cancelar, restaurar con confirmación e importar/exportar JSON siguen disponibles.
- El editor de artistas conserva el original, genera un recorte cuadrado optimizado y guarda sus parámetros para posteriores ajustes.
- Enviar a GitHub, tras confirmación, usa Git y Git Credential Manager en este equipo. No hay tokens de GitHub en el frontend.
- El push a GitHub no despliega por sí solo este sitio. Tras preparar los secretos en Cloudflare, publica con `npm.cmd run cf:deploy`.

Las imágenes subidas al publicador local se materializan en `public/admin-media/` y se versionan junto al contenido. La sincronización compartida del panel requiere los bindings y el secreto descritos en [docs/shared-content-sync.md](docs/shared-content-sync.md); no se considera activa hasta configurarlos y probarlos.

## Cloudflare Workers

La configuración usa OpenNext con `wrangler.jsonc` y el Worker `pink-noise`. Se sirven primero los recursos estáticos; SSR y Route Handlers usan el Worker. La sincronización requiere Workers KV y un bucket R2 privado para documentos versionados y recursos multimedia. Sus bindings todavía deben añadirse con los identificadores reales de la cuenta. No se habilita Workers Paid ni Cloudflare Images; revisar [la guía de sincronización](docs/shared-content-sync.md) antes de activar o desplegar estos bindings.

Después de autenticar Wrangler con `npm.cmd exec -- wrangler login --use-keyring`, comprueba el Worker local con `npm.cmd run cf:preview` y despliega con `npm.cmd run cf:deploy`. La primera publicación asigna la dirección `https://pink-noise.<subdominio-de-cuenta>.workers.dev`; no se fija una dirección antes de que Cloudflare la devuelva. Para actualizaciones posteriores se vuelve a ejecutar `npm.cmd run cf:deploy`.

La configuración usa `--keep-vars` para conservar variables configuradas en el dashboard. El cliente OAuth de Google debe registrar como redirect URI de producción `https://pink-noise.pink-noise.workers.dev/api/auditions/google/callback/`, además de la URI local.

### Variables de entorno

Usa secretos de Worker en Cloudflare para `GOOGLE_CLIENT_SECRET` y `GOOGLE_REFRESH_TOKEN`. Guarda también `GOOGLE_DRIVE_ROOT_FOLDER_ID` como secreto para evitar exponer el identificador de la carpeta privada. `GOOGLE_CLIENT_ID` y `GOOGLE_OAUTH_REDIRECT_URI` no son secretos, pero son configuración de servidor y deben quedar como variables de entorno del Worker (no como `NEXT_PUBLIC_*`). En producción el callback debe coincidir con la URI registrada para el Worker. No guardes credenciales en Git ni en `wrangler.jsonc`.

Para generar el refresh token y la carpeta privada, conecta la cuenta propietaria desde el flujo local ya implementado; después, configura los valores correspondientes en Cloudflare mediante el dashboard o `wrangler secret put`. La función de producción no puede persistir ni revocar secretos por escritura en disco: renovar o desconectar la conexión alojada requiere reemplazar o retirar las variables/secretos en Cloudflare. No se debe declarar Drive conectado si las variables no están configuradas y validadas.

`NEXTJS_ENV=development` es la única variable del archivo de ejemplo `.dev.vars.example`; copia el archivo como `.dev.vars` para pruebas de Worker local. Los secretos y variables locales existentes se conservan en los archivos `.env*` ignorados por Git.

## Audiciones y Google Drive privado

Las postulaciones de voz y staff son formularios separados. No reciben adjuntos; los datos y enlaces compartidos se guardan en Drive, sin permisos públicos, bajo carpetas distintas por modalidad, convocatoria e identificador único. La recepción permanece cerrada hasta que existan credenciales OAuth de servidor y un aviso de privacidad bilingüe completo.

El flujo OAuth usa `state`, PKCE, cookies `HttpOnly`, la cuenta autorizada `pinknoiselabels@gmail.com` y el alcance `drive.file`. En desarrollo guarda el refresh token y el ID de carpeta en `.env.google-drive.local` (ignorado por Git). En Cloudflare esas credenciales deben configurarse como secretos de Worker; el callback alojado no guarda credenciales en el navegador ni en el sistema de archivos. La URI local predeterminada es `http://127.0.0.1:3000/api/auditions/google/callback/`.

En `/admin` se pueden editar las convocatorias, requisitos, instrucciones, fechas, especialidades y el aviso de privacidad bilingüe. Los cambios requieren publicarse al repositorio y desplegarse para afectar al sitio público. La protección anti-spam combina honeypot, tiempo mínimo, validación de origen, límites de tamaño y URL, y rate limit en memoria como defensa de mejor esfuerzo, no como mitigación distribuida.

No se encontró una integración activa de Formester en el código o las variables locales revisadas; esta migración no añade ni reemplaza servicios de formularios.

## Validación continua

GitHub Actions ejecuta `npm ci` y `npm run build` en `main` y pull requests como validación. No publica en GitHub Pages. El despliegue de producción se realiza manualmente desde el checkout local con Wrangler.
