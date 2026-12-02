# InspectaApp — Sistema de Inspecciones con Evidencia Fotográfica

Evaluación Parcial II · Desarrollo de Aplicaciones Móviles · Universidad Da Vinci de Guatemala

- **Estudiante:** _(nombre completo)_ — **Carné:** _(carné completo)_ (últimos 4 dígitos: **0858**)
- **Backend en AWS:** `http://52.206.82.79` (EC2 + Elastic IP) — verificación: [`/health`](http://52.206.82.79/health)

Aplicación móvil híbrida para inspectores de campo: inicio de sesión, perfil, registro de inspecciones con
validaciones condicionales, evidencia fotográfica tomada con la cámara del dispositivo, listado con filtros y
detalle con galería.

## Tecnologías

| Capa | Tecnología |
| --- | --- |
| App | Ionic 9 + Angular 22 (Standalone Components, señales) + TypeScript |
| Nativo | Capacitor 9, plataforma Android (`InspectaApp/android`) |
| Plugins | `@capacitor/camera` (cámara), `@capacitor/preferences` (token persistente) |
| Backend | Node.js 24 + Express 5 |
| Base de datos | SQLite (módulo nativo `node:sqlite`) |
| Autenticación | JWT (`jsonwebtoken`) + contraseñas con `bcryptjs` |
| Fotografías | `multer` (multipart/form-data) guardadas en disco y servidas por URL |
| Infraestructura | AWS EC2 t3.micro (Amazon Linux 2023) + Elastic IP + servicio `systemd` |

## Estructura del repositorio

```
├── backend/                     API REST
│   ├── src/
│   │   ├── server.js            Express, CORS, rutas, manejo de errores
│   │   ├── db.js                Esquema SQLite + datos iniciales (tipos y usuarios de prueba)
│   │   ├── middleware/auth.js   Validación del token (401)
│   │   └── routes/              auth, perfil, tipos-inspeccion, inspecciones
│   └── deploy/                  Scripts de despliegue en AWS EC2
└── InspectaApp/                 App Ionic
    ├── android/                 Proyecto nativo Android (Capacitor)
    └── src/app/
        ├── core/
        │   ├── guards/          authGuard e invitadoGuard (functional guards)
        │   ├── interceptors/    authInterceptor (Authorization: Bearer)
        │   ├── services/        auth, perfil, tipos, inspecciones, cámara, UI (toast/loading/alert)
        │   ├── validators/      validadores personalizados
        │   └── models/
        └── pages/               login, perfil, inspecciones, inspeccion-form, inspeccion-detalle
```

## Elementos de personalización

| Requisito | Implementación |
| --- | --- |
| Código `INS-XXXX-NNN` | Lo genera el backend al crear la inspección: `INS-0858-001`, `INS-0858-002`… El correlativo es único por usuario y no se reutiliza al eliminar (`backend/src/routes/inspecciones.routes.js`). |
| Identidad visual | El `ion-toolbar` del listado muestra el nombre del inspector autenticado y `Carné 0858` (`pages/inspecciones`). |
| Color primario | Morado `#7c3aed` en `InspectaApp/src/theme/variables.scss` (también en modo oscuro). |
| Categorías | 5 tipos de inspección en la tabla `tipos_inspeccion`; la app los obtiene de `GET /tipos-inspeccion`. |

## Decisión: fotografías enviadas como `multipart/form-data`

Las fotos se envían en **una sola petición `POST /inspecciones` con `multipart/form-data`**: los campos de la
inspección y de 1 a 3 archivos en el campo `fotos`. Se eligió multipart en lugar de base64 porque:

1. **Menor tamaño.** Base64 aumenta cada imagen en ~33 %. Con 3 fotos por inspección enviadas desde datos
   móviles, multipart transmite los bytes binarios tal cual.
2. **Menos memoria en el teléfono.** La cámara devuelve una ruta local (`webPath`). La app la lee como `Blob` y la
   adjunta a un `FormData`, sin construir cadenas base64 gigantes en el WebView.
3. **Manejo estándar en el servidor.** `multer` escribe los archivos directo a disco y valida tipo (JPG/PNG/WEBP),
   tamaño (máx. 5 MB) y cantidad (máx. 3) antes de tocar la base de datos. Con base64 habría que subir el límite de
   `express.json`, decodificar y validar a mano.
4. **Atomicidad.** Datos y fotos llegan juntos: si la validación falla (422) se borran los archivos recibidos, y
   el registro de la inspección y sus fotos se insertan en una sola transacción.

Además, antes de enviar se reduce cada foto con los parámetros de la cámara: `quality: 60`,
`targetWidth: 1280`, `targetHeight: 1280` (en `@capacitor/camera` v9 el método `getPhoto` está deprecado; su
reemplazo `takePhoto` usa `targetWidth`/`targetHeight` como equivalentes de `width`/`height`).

## API REST

Todas las rutas, excepto `POST /auth/login` y `GET /health`, exigen `Authorization: Bearer <token>`.

| Método | Ruta | Descripción | Códigos |
| --- | --- | --- | --- |
| POST | `/auth/login` | Valida credenciales y devuelve `{ token, usuario, carne }` | 200, 401, 422 |
| GET | `/perfil` | Perfil del usuario autenticado | 200, 401 |
| PUT | `/perfil` | Actualiza nombre completo, teléfono, cargo y zona asignada | 200, 401, 422 |
| GET | `/tipos-inspeccion` | Catálogo de tipos (5 registros) | 200, 401 |
| POST | `/inspecciones` | Crea la inspección (multipart) y genera el código | 201, 401, 422 |
| GET | `/inspecciones?estado=` | Inspecciones del usuario; `estado` opcional: `CONFORME` / `NO_CONFORME` | 200, 401, 422 |
| GET | `/inspecciones/:id` | Detalle con fotos | 200, 401, 403, 404 |
| DELETE | `/inspecciones/:id` | Elimina la inspección y sus archivos | 200, 401, 403, 404 |

- **401**: no hay token, o el token es inválido o expiró.
- **403**: la inspección existe pero pertenece a otro usuario (aislamiento por usuario).
- **404**: la inspección no existe.
- **422**: datos inválidos. La respuesta trae `{ mensaje, errores: { campo: mensaje } }`.

El backend repite las mismas reglas del formulario: sitio de 5 a 60 caracteres, fecha no futura, severidad y
observaciones (mín. 20) obligatorias si es No conforme, de 1 a 3 fotos (mínimo 2 si la severidad es Crítica) y
fecha de seguimiento posterior a la de inspección.

### Modelo de datos

```
usuarios (id, correo, password_hash, nombre_completo, telefono, cargo, zona_asignada, correlativo)
   1 ──< inspecciones (id, codigo, usuario_id, tipo_id, sitio, fecha, estado, severidad,
   │                   observaciones, requiere_seguimiento, fecha_seguimiento)
tipos_inspeccion (id, nombre, descripcion) 1 ──< inspecciones
inspecciones 1 ──< fotografias (id, inspeccion_id, archivo, orden)      [ON DELETE CASCADE]
```

Las fotografías se guardan en `backend/uploads/` con nombres aleatorios (UUID) y se sirven en
`http://<servidor>/uploads/<archivo>`.

### Usuarios de prueba

| Correo | Contraseña | Uso |
| --- | --- | --- |
| `inspector@inspecta.com` | `Inspecta123` | Usuario principal |
| `inspector2@inspecta.com` | `Inspecta123` | Segundo usuario para comprobar el aislamiento (403) |

## Ejecutar localmente

### Backend

```bash
cd backend
npm install
cp .env.example .env        # en Windows: copy .env.example .env  (cambia JWT_SECRET)
npm start                   # http://localhost:3000
```

`npm run reset-db` borra la base de datos y las fotos; se recrean al iniciar.

### App

```bash
cd InspectaApp
npm install
npm start                   # http://localhost:4200 (en el navegador la cámara usa PWA Elements)
```

La URL del backend está en `src/environments/environment.ts` y `environment.prod.ts` (`apiUrl`).

### APK de Android

```bash
cd InspectaApp
npx ng build
npx cap sync android
npx cap open android        # Android Studio → Build → Build APK(s)
```

El APK queda en `InspectaApp/android/app/build/outputs/apk/debug/app-debug.apk`. No se versiona: se entrega en Moodle.

## Despliegue en AWS

El backend corre en una instancia **EC2 t3.micro** con Amazon Linux 2023 en `us-east-1`:

- **Elastic IP** `52.206.82.79`: la URL no cambia aunque la instancia se reinicie.
- **Security group**: puerto 80 abierto para la app y SSH solo desde la IP del propietario.
- **Node.js 24** como servicio `systemd` (`backend/deploy/inspecta-backend.service`), con reinicio automático y
  sin privilegios de root (usuario `inspecta`, capacidad `CAP_NET_BIND_SERVICE` para el puerto 80).
- **Persistencia**: SQLite y fotografías en el volumen EBS de la instancia (`/opt/inspecta/backend/data` y `uploads`).

Para actualizar el servidor desde Windows:

```powershell
powershell -ExecutionPolicy Bypass -File backend\deploy\desplegar.ps1
```

El script empaqueta el backend, lo copia por SSH y ejecuta `backend/deploy/instalar-servidor.sh`. Ese script
instala Node si hace falta, conserva la base de datos, las fotos y el `.env`, y reinicia el servicio.

## Cumplimiento de requerimientos (dónde está cada cosa)

| # | Requerimiento | Archivo |
| --- | --- | --- |
| 1a-b | Login template-driven (`ngForm`, `ngModel`, `#campo="ngModel"`), errores por campo, botón deshabilitado | `pages/login/login.page.html` |
| 1c | Token persistente con Capacitor Preferences | `core/services/auth.service.ts` |
| 1d | HttpInterceptor con `Authorization: Bearer` (y cierre de sesión ante 401) | `core/interceptors/auth.interceptor.ts` |
| 1e | Functional guard que valida la sesión, incluida la expiración del JWT | `core/guards/auth.guard.ts` |
| 1f-g | Perfil template-driven (GET/PUT) y cerrar sesión | `pages/perfil/` |
| 1h | `ion-loading` e `ion-toast` | `core/services/ui.service.ts` |
| 2a | `FormBuilder` + controles tipados (`FormGroup<InspeccionForm>`) | `pages/inspeccion-form/inspeccion-form.page.ts` |
| 2b | Validadores personalizados: `fechaNoFuturaValidator` (control) y `seguimientoPosteriorValidator` (grupo), además de `rangoFotosValidator` | `core/validators/inspeccion.validators.ts` |
| 2c | Validación condicional con `valueChanges` + `setValidators`/`clearValidators` + `updateValueAndValidity()` | `inspeccion-form.page.ts` (`aplicarReglas*`) |
| 2d-e | Errores solo si `touched`/`dirty`; Guardar deshabilitado si el formulario es inválido | `inspeccion-form.page.html` |
| 2f | Severidad Crítica: mínimo 2 fotos | `aplicarReglasFotos()` y validación en el backend |
| 2g | Confirmación con el código generado y regreso al listado actualizado | `guardar()` + `ionViewWillEnter` del listado |
| 3 | Cámara, permisos, 1 a 3 fotos, vista previa, eliminar/retomar, calidad/tamaño, envío multipart | `core/services/camara.service.ts`, `inspeccion-form` |
| 4 | Cards, chips de estado/severidad, `ion-segment`, `ion-searchbar`, `ion-refresher`, carga/vacío, `ion-fab`, toolbar personalizado | `pages/inspecciones/` |
| 5 | Detalle por `:id`, galería `ion-grid`, `ion-modal` ampliado, eliminar con `ion-alert`, id inexistente | `pages/inspeccion-detalle/` |
| 6 | Endpoints, token, 401/403/404/422, código en el servidor, fotos persistentes, aislamiento | `backend/src/` |
