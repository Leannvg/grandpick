# Login / registro con Google + verificación de mail

**Estado**: Fase 1 (prototipo en el laboratorio) **hecha**. Fase 2 (backend +
integración real en `Login.jsx` / `Register.jsx`) **pendiente**, a la espera de
aprobar el diseño del prototipo.

## Por qué

`POST /api/users` acepta cualquier mail sin verificarlo (no existe
`emailVerified`, ni mail de confirmación), así que se pueden crear cuentas con
mails falsos, que además entran al ranking global. Con Google el mail llega
verificado (`email_verified`), y para el registro con contraseña se pide
confirmar el mail por link.

## Decisiones tomadas

- Se **mantiene** el registro con contraseña, pero con **verificación de mail**:
  la cuenta no puede iniciar sesión hasta confirmar el link (se manda con Resend,
  que ya se usa en "olvidé mi contraseña").
- **Cuentas existentes**: se dejan como están (siguen entrando con contraseña).
  Si alguien entra con Google con el mismo mail, se **vincula** a su cuenta y
  conserva puntos y predicciones.
- Flujo técnico elegido: **Google Identity Services (ID token)**. El front
  muestra el botón de Google, recibe un `credential` (JWT firmado por Google) y
  se lo manda al back, que lo verifica. No hace falta client secret, ni redirect
  URI, ni `passport`. El back emite el mismo JWT propio de siempre (header
  `auth-token`), así que el resto del sitio no cambia.

## Fase 1 — Prototipo en el laboratorio (hecha)

- Archivos: `front/src/lab/sections/GoogleAuthPrototype.jsx` +
  `googleAuth.css` (prefijo `ga-proto-`), montado como último bloque de la
  pestaña **Prototipos** (`PrototypesSection.jsx`).
- Se ve en `npm run dev` → `http://localhost:5173/lab.html` → Prototipos. Como
  todo el laboratorio: no entra en `vite build`, no se publica, 100% mock (no
  llama al backend ni guarda nada).
- Usa las clases reales (`.auth-section`, `.auth-container`, `.auth-form`,
  `.gp-input-group`, `.submit-btn`, `.register-legal-note`, `.auth-teaser`,
  `.fp-page` de `profile.css`) y los componentes reales `PasswordInput` y
  `SearchableSelect`.
- **Por qué no usa `CountrySelect`**: ese componente pide la lista de países a
  una API externa con clave (`VITE_API_COUNTRIES`) y se rompe (pantalla en
  blanco) si falta `front/.env`. El prototipo usa el mismo `SearchableSelect`
  con una lista fija de 12 países de ejemplo (`SAMPLE_COUNTRIES`). Si en la
  Fase 2 se usa `CountrySelect` real, es el mismo comportamiento que
  `Register.jsx` hoy.

### Escenarios (chips arriba del bloque)

1. **Iniciar sesión**: formulario actual + divisor "o ingresá con" + botón de Google.
2. **Crear cuenta**: botón de Google arriba, divisor "o registrate con tu mail" y
   el formulario con contraseña debajo.
3. **Último paso: país**: lo que se ve tras elegir una cuenta de Google **nueva**;
   muestra los datos que trae Google y pide solo el país (único dato obligatorio
   que Google no entrega).
4. **Revisá tu mail**: tras registrarse con contraseña; "Reenviar mail" con
   enfriamiento de 60 s simulado.
5. **Cuenta sin verificar**: login con aviso + "Reenviar mail de verificación".
6. **Verificando mail** (`/verify-email`): verificando / listo / link vencido.
7. **Perfil con Google**: fragmento de la ficha, **sin** "Cambiar contraseña" (con
   toggle para comparar con una cuenta con contraseña) y el campo Email de solo
   lectura.
8. **Cuenta vinculada**: aviso al entrar con Google con un mail que ya tenía
   cuenta ("conservás tus puntos"), con el aviso de que una contraseña de cuenta
   no verificada se elimina por seguridad.

Controles: variante del botón (Claro / Azul / Oscuro = `outline` /
`filled_blue` / `filled_black`), forma (Píldora / Rectangular) y pantalla
(Escritorio / Celular). El marco "Celular" fuerza `.auth-container` a 360 px a
propósito: en `components.css` esa clase pasa a `max-width: 50%` desde 768 px
de **ventana** (no del contenedor), y sin forzarlo el marco angosto se
achicaba a la mitad.

### Dos modos del botón de Google

- **Simulado (default, sin configuración)**: botón propio con el logo "G" y un
  selector de cuenta falso con dos cuentas de ejemplo (una "nueva" → pide país;
  una "ya existente" → se vincula).
- **Real (si `VITE_GOOGLE_CLIENT_ID` está en `front/.env`)**: carga
  `https://accounts.google.com/gsi/client` (una sola vez) y dibuja el botón
  oficial con `google.accounts.id.renderButton` (`locale: "es"`). Al elegir una
  cuenta real, el `credential` se **decodifica solo en el navegador** para
  mostrar qué datos entrega Google y seguir el flujo. **No se verifica ni se
  envía a ningún lado**: decodificar un JWT no prueba nada, la verificación de
  verdad (firma, `aud`, `exp`) la hace el backend en la Fase 2. Hay un checkbox
  para simular que ese mail ya tiene cuenta en GrandPick.
  Verificado con un Client ID falso: el script carga, el botón oficial se dibuja
  y no hay errores en consola. **No está probado el popup con una cuenta real**
  (requiere un Client ID verdadero).

### Cómo probar el modo real (local, ~10 min)

1. console.cloud.google.com con `grandpick.app@gmail.com` → crear proyecto "GrandPick".
2. **Pantalla de consentimiento de OAuth**: tipo **Externo**, nombre GrandPick,
   mail de soporte `grandpick.app@gmail.com`, permisos solo `openid`, `email`,
   `profile` (con solo esos no hace falta la verificación de Google). Si queda
   en "Testing", agregar tu mail como usuario de prueba.
3. **Credenciales → ID de cliente de OAuth → Aplicación web**. Orígenes de
   JavaScript autorizados: `http://localhost:5173` y `http://localhost`. Sin URI
   de redireccionamiento. Copiar el Client ID (el secreto no se usa).
4. En `front/.env` (ignorado por git) agregar
   `VITE_GOOGLE_CLIENT_ID=<client id>` y reiniciar `npm run dev`.

## Fase 2 — Pendiente (cuando se apruebe el diseño)

- **Google Cloud + variables**: sumar los orígenes de producción
  (`https://grandpick.app`, `https://www.grandpick.app`), publicar la app en
  "En producción" y cargar `GOOGLE_CLIENT_ID` (Railway) y
  `VITE_GOOGLE_CLIENT_ID` (Vercel) **antes** de mergear a `main`. Los previews
  de Vercel (`*.vercel.app`) no pueden usar Google (no acepta comodines).
  Resend: el plan gratuito tiene cupo diario; el mail de verificación suma.
- **Back**:
  - declarar `google-auth-library` en `back/package.json` (ya está como
    dependencia transitiva de `firebase-admin`, no declarada);
  - `services/google.services.js` con `verifyIdToken` (`audience` = client id,
    exigir `email_verified`);
  - `POST /api/users/google { credential, country? }`: busca por `googleId`
    (`sub`), luego por mail y **vincula**; si es cuenta nueva sin país responde
    `needsCountry` **sin crear nada** (el país se manda en un segundo envío del
    mismo `credential`, que dura ~1 h); si vinculó una cuenta **no verificada**,
    borra su `password` y revoca sus tokens (evita que quien se registró antes
    con el mail de otra persona conserve acceso);
  - helper compartido de sesión (JWT + `Tokens`) usado por login, Google y
    verificación de mail;
  - `sanitizeUser`: hoy `login`, `getProfile` y `/api/users-stats` (público)
    devuelven el hash de la contraseña; los campos nuevos (`googleId`, token de
    verificación) se filtrarían igual por ahí;
  - mail normalizado (`trim().toLowerCase()`) y búsqueda case-insensitive
    (*collation*, sin migración); usuarios sin `password` (login y
    `updateSecurity` con mensaje claro);
  - **verificación de mail**: `emailVerified: false` + token (guardar el hash) al
    registrar; `sendVerifyEmail` en `mail.services.js` (extraer el layout
    compartido con `sendResetPassword`); `POST /verify-email` y
    `/resend-verification` (enfriamiento 60 s, respuesta genérica); `login`
    bloquea **solo con `emailVerified === false`** (estricto, así las cuentas
    viejas sin el campo siguen entrando); `updateGlobalRanking()` se dispara al
    verificar (las cuentas con mail falso nunca entran al ranking); `editOne`
    ignora el cambio de mail en cuentas verificadas.
  - **Modo mantenimiento** (ver [modo-mantenimiento.md](./modo-mantenimiento.md)):
    el login con Google y el `verify-email` (que devuelve sesión) tienen que
    aplicar el mismo bloqueo a no-admins que ya hace `login`, si no serían una
    puerta lateral cuando el modo está activo.
- **Front**: promover el prototipo a `components/GoogleAuthSection.jsx` +
  `pages/VerifyEmail.jsx` (ruta pública `/verify-email`), integrarlos en
  `Login.jsx` y `Register.jsx` (tras registrarse con contraseña, mostrar "Revisá
  tu mail" en vez de redirigir a `/login`), ajustar `Profile.jsx` (ocultar
  "Cambiar contraseña" si `has_password === false`) y `FloatingEditProfile.jsx`
  (email de solo lectura si está verificado), y actualizar `Privacy.jsx`
  (Google como proveedor de identidad: nombre, mail y foto). Sumar la fila a
  `rules/componentes.md`.
- **Fuera de alcance, a tratar aparte**: secreto JWT hardcodeado
  (`'grandpick123'`) y tokens sin expiración; sin índice único en `Users.email`
  (crearlo requiere revisar duplicados en Atlas); `selfOrAdmin` compara
  `req.usuario._id` pero el objeto tiene `id`; limpieza automática de cuentas
  sin verificar (hay `node-cron`).
