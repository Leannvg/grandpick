import { useEffect, useRef, useState } from "react";
import { useAlert } from "../../context/AlertContext.jsx";
import PasswordInput from "../../components/PasswordInput.jsx";
import SearchableSelect from "../../components/SearchableSelect.jsx";
import "../../assets/styles/profile.css";
import "./googleAuth.css";

// Pedido: "incorporar el inicio de sesión/registro a través de Google, para
// que se validen los mails de los usuarios" — prototipo del flujo completo
// para evaluarlo acá antes de tocar Login.jsx / Register.jsx / el backend.
//
// 100% mock: no llama al backend, no guarda nada, no verifica nada. Las
// pantallas están armadas con las clases reales (.auth-*, .gp-input-group,
// .submit-btn, .fp-page…) y los componentes reales PasswordInput y
// SearchableSelect. El selector de país NO usa CountrySelect: ese componente
// pide la lista a una API externa con clave (VITE_API_COUNTRIES) y se rompe
// si falta el front/.env; acá se usa el mismo SearchableSelect con una lista
// fija de ejemplo (ver SampleCountrySelect).
//
// El botón de Google tiene dos modos:
//  - Simulado (default): botón propio + selector de cuenta falso.
//  - Real (si hay VITE_GOOGLE_CLIENT_ID en front/.env): botón oficial de
//    Google Identity Services; el `credential` que devuelve se decodifica
//    ACÁ, en el navegador, solo para mostrar qué datos entrega Google. La
//    verificación de verdad (firma, audience, expiración) la haría el
//    backend en la Fase 2 — ver rules/features/login-google.md.

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";
const IS_REAL = Boolean(CLIENT_ID);

const SCENARIOS = [
  { id: "login", label: "1 · Iniciar sesión" },
  { id: "register", label: "2 · Crear cuenta" },
  { id: "country", label: "3 · Último paso: país" },
  { id: "check-mail", label: "4 · Revisá tu mail" },
  { id: "unverified", label: "5 · Cuenta sin verificar" },
  { id: "verify", label: "6 · Verificando mail" },
  { id: "profile", label: "7 · Perfil con Google" },
  { id: "linked", label: "8 · Cuenta vinculada" },
];

const THEMES = [
  { id: "outline", label: "Claro" },
  { id: "filled_blue", label: "Azul" },
  { id: "filled_black", label: "Oscuro" },
];

const SHAPES = [
  { id: "pill", label: "Píldora" },
  { id: "rectangular", label: "Rectangular" },
];

const DEVICES = [
  { id: "desktop", label: "Escritorio" },
  { id: "mobile", label: "Celular" },
];

const DEMO_ACCOUNTS = [
  {
    key: "new",
    name: "Valentina",
    last_name: "Rojas",
    email: "valentina.rojas@gmail.com",
    picture: null,
    email_verified: true,
    existing: false,
    tag: "Mail nuevo → pide el país",
  },
  {
    key: "existing",
    name: "Mateo",
    last_name: "Giménez",
    email: "mateo.gimenez@gmail.com",
    picture: null,
    email_verified: true,
    existing: true,
    tag: "Ya tiene cuenta → se vincula",
  },
];

// Lista fija de ejemplo (el mismo formato que arma CountrySelect: _id = ISO2,
// original.emoji = bandera, que SearchableSelect muestra en cada opción).
const SAMPLE_COUNTRIES = [
  { iso2: "AR", name: "Argentina", emoji: "🇦🇷" },
  { iso2: "BR", name: "Brasil", emoji: "🇧🇷" },
  { iso2: "CL", name: "Chile", emoji: "🇨🇱" },
  { iso2: "CO", name: "Colombia", emoji: "🇨🇴" },
  { iso2: "ES", name: "España", emoji: "🇪🇸" },
  { iso2: "US", name: "Estados Unidos", emoji: "🇺🇸" },
  { iso2: "FR", name: "Francia", emoji: "🇫🇷" },
  { iso2: "DE", name: "Alemania", emoji: "🇩🇪" },
  { iso2: "IT", name: "Italia", emoji: "🇮🇹" },
  { iso2: "MX", name: "México", emoji: "🇲🇽" },
  { iso2: "PE", name: "Perú", emoji: "🇵🇪" },
  { iso2: "UY", name: "Uruguay", emoji: "🇺🇾" },
].map((c) => ({ _id: c.iso2, name: c.name, original: c }));

const BUTTON_TEXT = "Continuar con Google";
const RESEND_COOLDOWN_SECONDS = 60;

// ─── Google Identity Services (solo modo real) ────────────────────────────

let gisPromise = null;
let gisInitialized = false;
let credentialHandler = null;

function loadGis() {
  if (gisPromise) return gisPromise;
  gisPromise = new Promise((resolve, reject) => {
    if (window.google?.accounts?.id) {
      resolve();
      return;
    }
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gisPromise = null;
      reject(new Error("No se pudo cargar el script de Google (¿sin conexión o bloqueado?)."));
    };
    document.head.appendChild(script);
  });
  return gisPromise;
}

// initialize() se llama una sola vez por página (Google avisa por consola si
// se repite); el callback despacha al handler del botón que esté montado.
function initGis() {
  if (gisInitialized) return;
  window.google.accounts.id.initialize({
    client_id: CLIENT_ID,
    callback: (response) => credentialHandler?.(response.credential),
    ux_mode: "popup",
  });
  gisInitialized = true;
}

// Solo para mostrar los datos en pantalla. NO es una verificación: cualquiera
// puede armar un JWT con el payload que quiera; por eso el backend real tiene
// que validar la firma con la librería de Google.
function decodeJwtPayload(token) {
  const part = token.split(".")[1] || "";
  const base64 = part.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const json = decodeURIComponent(
    atob(padded)
      .split("")
      .map((c) => "%" + c.charCodeAt(0).toString(16).padStart(2, "0"))
      .join("")
  );
  return JSON.parse(json);
}

// ─── Piezas chicas ────────────────────────────────────────────────────────

function GoogleG() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

function Avatar({ user, large = false, fill = false }) {
  const initials = `${user.name?.[0] || ""}${user.last_name?.[0] || ""}`.toUpperCase() || "?";
  const style = fill ? { width: "100%", height: "100%", borderRadius: 0, fontSize: "4rem" } : undefined;
  return (
    <span className={`ga-proto-avatar ${large ? "ga-proto-avatar--lg" : ""}`} style={style}>
      {user.picture ? (
        <img src={user.picture} alt="" referrerPolicy="no-referrer" />
      ) : (
        initials
      )}
    </span>
  );
}

function ScreenHeader({ label, title, subtitle }) {
  return (
    <header className="page-header">
      <p className="section-label">{label}</p>
      <h1 className="section-title">{title}</h1>
      <p className="section-subtitle">{subtitle}</p>
    </header>
  );
}

function AuthShell({ children }) {
  return (
    <section className="auth-section page-section text-center">
      <div className="auth-container">{children}</div>
    </section>
  );
}

function LegalNote() {
  return (
    <p className="register-legal-note">
      Al crear tu cuenta aceptás los{" "}
      <a href="/terminos" onClick={(e) => e.preventDefault()}>Términos y Condiciones</a> y la{" "}
      <a href="/privacidad" onClick={(e) => e.preventDefault()}>Política de Privacidad</a>.
    </p>
  );
}

function Divider({ children = "o" }) {
  return <div className="ga-proto-divider">{children}</div>;
}

function SampleCountrySelect({ inputId, onChange }) {
  const [value, setValue] = useState("");
  return (
    <SearchableSelect
      options={SAMPLE_COUNTRIES}
      value={value}
      onChange={(selected) => {
        const next = selected?.value || "";
        setValue(next);
        onChange(next);
      }}
      placeholder="Seleccioná un país"
      inputId={inputId}
    />
  );
}

function useCooldown(total = RESEND_COOLDOWN_SECONDS) {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (left <= 0) return undefined;
    const timer = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [left]);
  return [left, () => setLeft(total)];
}

const ICON_ENTER_PATH =
  "M8.25 9V5.25A2.25 2.25 0 0 1 10.5 3h6a2.25 2.25 0 0 1 2.25 2.25v13.5A2.25 2.25 0 0 1 16.5 21h-6a2.25 2.25 0 0 1-2.25-2.25V15M12 9l3 3m0 0-3 3m3-3H2.25";

function SubmitIcon({ path = ICON_ENTER_PATH }) {
  return (
    <svg className="icon-submit" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path strokeLinecap="round" strokeLinejoin="round" d={path} />
    </svg>
  );
}

// ─── Botón de Google (simulado / real) ────────────────────────────────────

function SimGoogleButton({ theme, shape, disabled, onClick }) {
  return (
    <button
      type="button"
      className={`ga-proto-gbtn ga-proto-gbtn--${theme} ga-proto-gbtn--${shape}`}
      onClick={onClick}
      disabled={disabled}
    >
      <GoogleG />
      <span>{BUTTON_TEXT}</span>
    </button>
  );
}

function RealGoogleButton({ theme, shape, onCredential, onLoadError }) {
  const slotRef = useRef(null);
  const handlerRef = useRef(onCredential);
  handlerRef.current = onCredential;

  useEffect(() => {
    let cancelled = false;
    loadGis()
      .then(() => {
        if (cancelled || !slotRef.current) return;
        initGis();
        credentialHandler = (credential) => handlerRef.current(credential);
        slotRef.current.innerHTML = "";
        window.google.accounts.id.renderButton(slotRef.current, {
          type: "standard",
          theme,
          shape,
          size: "large",
          text: "continue_with",
          locale: "es",
          width: 320,
        });
      })
      .catch((error) => {
        if (!cancelled) onLoadError(error.message);
      });
    return () => {
      cancelled = true;
    };
    // onLoadError es estable en este uso (setState); solo re-dibujamos al cambiar la variante.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme, shape]);

  return <div ref={slotRef} />;
}

function GoogleButton({ theme, shape, onSimClick, onCredential }) {
  const [loadError, setLoadError] = useState("");
  const useReal = IS_REAL && !loadError;

  return (
    <div>
      <div className="ga-proto-google-slot">
        {useReal ? (
          <RealGoogleButton theme={theme} shape={shape} onCredential={onCredential} onLoadError={setLoadError} />
        ) : (
          <SimGoogleButton theme={theme} shape={shape} onClick={onSimClick} />
        )}
      </div>
      {loadError && <p className="ga-proto-google-error">{loadError} Se muestra el botón simulado.</p>}
      {useReal && (
        <p className="ga-proto-google-hint">
          Botón oficial de Google. Si no aparece, revisá que{" "}
          <code>http://localhost:5173</code> esté en los orígenes autorizados del Client ID.
        </p>
      )}
    </div>
  );
}

function AccountChooser({ onPick, onCancel }) {
  return (
    <div className="ga-proto-chooser-backdrop" role="dialog" aria-modal="true" aria-label="Elegir una cuenta de Google (simulado)">
      <div className="ga-proto-chooser">
        <h3>Elegí una cuenta</h3>
        <p>para continuar a GrandPick</p>
        <span className="ga-proto-chooser-tag">Simulación — no es Google</span>
        {DEMO_ACCOUNTS.map((account) => (
          <button key={account.key} type="button" className="ga-proto-account" onClick={() => onPick(account)}>
            <Avatar user={account} />
            <span>
              <strong>{account.name} {account.last_name}</strong>
              <small>{account.email}</small>
              <em>{account.tag}</em>
            </span>
          </button>
        ))}
        <button type="button" className="ga-proto-chooser-cancel" onClick={onCancel}>Cancelar</button>
      </div>
    </div>
  );
}

function GoogleDataCard({ user }) {
  return (
    <div className="ga-proto-datacard">
      <div className="ga-proto-datacard-head">
        <Avatar user={user} large />
        <div>
          <strong>{user.name} {user.last_name}</strong>
          <span>{user.email}</span>
        </div>
      </div>
      <span className="ga-proto-datacard-verified">
        <i className="bi bi-patch-check-fill"></i> {user.email_verified ? "Mail verificado por Google" : "Mail NO verificado por Google"}
      </span>
      <dl className="ga-proto-datacard-fields">
        <dt>given_name</dt><dd>{user.name || "—"}</dd>
        <dt>family_name</dt><dd>{user.last_name || "— (Google puede no traerlo)"}</dd>
        <dt>email_verified</dt><dd>{String(user.email_verified)}</dd>
        <dt>picture</dt><dd>{user.picture ? "sí" : "no (se usan las iniciales)"}</dd>
        <dt>origen</dt><dd>{user.source === "real" ? "Google real (decodificado en el navegador)" : "datos de ejemplo"}</dd>
      </dl>
    </div>
  );
}

// ─── Pantallas ────────────────────────────────────────────────────────────

function LoginScreen({ googleButton, unverified, mailTo, onGoRegister, onForgot }) {
  const { showAlert } = useAlert();
  const [email, setEmail] = useState(unverified ? mailTo : "");
  const [password, setPassword] = useState(unverified ? "123456" : "");
  const [left, startCooldown] = useCooldown();

  function handleSubmit(event) {
    event.preventDefault();
    showAlert("Prototipo: el formulario no se envía a ningún lado.", "info");
  }

  function handleResend() {
    startCooldown();
    showAlert("Te reenviamos el mail de verificación (simulado).", "success");
  }

  return (
    <>
      <ScreenHeader
        label="¡Luces encendidas!"
        title="BIENVENIDO/A"
        subtitle="El semáforo está en rojo...por ahora"
      />
      <AuthShell>
        {unverified && (
          <div className="ga-proto-banner" role="alert">
            <i className="bi bi-envelope-exclamation"></i>
            <div>
              Tu cuenta todavía no está verificada. Te enviamos un mail a <strong>{mailTo}</strong>:
              tocá el link para poder ingresar.
              <br />
              <button type="button" onClick={handleResend} disabled={left > 0}>
                {left > 0 ? `Podés reenviarlo en ${left} s` : "Reenviar mail de verificación"}
              </button>
            </div>
          </div>
        )}

        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="gp-input-group-container">
            <div className="gp-input-group">
              <label className="gp-input-label" htmlFor="ga-login-email">Email</label>
              <input
                id="ga-login-email"
                className="form-control"
                type="email"
                placeholder="juan@perez"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
              />
            </div>
          </div>

          <PasswordInput
            id="ga-login-password"
            label="Contraseña"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="123456"
            autoComplete="current-password"
          />

          <div className="mt-2 text-end">
            <a href="/forgot-password" className="auth-link-small" onClick={(e) => { e.preventDefault(); onForgot(); }}>
              ¿Olvidaste tu contraseña?
            </a>
          </div>

          <button className="submit-btn" type="submit" aria-label="Ingresar">
            <SubmitIcon />
          </button>
        </form>

        <Divider>o ingresá con</Divider>
        {googleButton}

        <div className="auth-teaser mt-4">
          <p className="text-white opacity-75 mb-1 auth-teaser-text">¿Todavía no tenés una cuenta?</p>
          <a href="/register" className="auth-link-bold" onClick={(e) => { e.preventDefault(); onGoRegister(); }}>
            Registrate acá
          </a>
        </div>
      </AuthShell>
    </>
  );
}

function RegisterScreen({ googleButton, onGoLogin, onRegistered }) {
  const [name, setName] = useState("");
  const [lastName, setLastName] = useState("");
  // El país se elige (para ver el selector real) pero el prototipo no lo usa.
  const [, setCountry] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  function handleSubmit(event) {
    event.preventDefault();
    onRegistered(email.trim() || "tu@mail.com");
  }

  return (
    <>
      <ScreenHeader
        label="¡Bienvenido/a!"
        title="CREÁ TU CUENTA"
        subtitle="Estás a punto de formar parte de una gran comunidad"
      />
      <AuthShell>
        {googleButton}
        <p className="ga-proto-small">
          Usamos el mail de tu cuenta de Google, que ya viene verificado. Solo te pedimos el país.
        </p>

        <Divider>o registrate con tu mail</Divider>

        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="gp-input-group-container">
            <div className="gp-input-group">
              <label className="gp-input-label" htmlFor="ga-reg-name">Nombre</label>
              <input id="ga-reg-name" className="form-control" type="text" placeholder="Juan" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
          </div>

          <div className="gp-input-group-container">
            <div className="gp-input-group">
              <label className="gp-input-label" htmlFor="ga-reg-lastname">Apellido</label>
              <input id="ga-reg-lastname" className="form-control" type="text" placeholder="Perez" value={lastName} onChange={(e) => setLastName(e.target.value)} />
            </div>
          </div>

          <div className="gp-input-group-container">
            <div className="gp-input-group overflow-visible">
              <label className="gp-input-label" htmlFor="ga-reg-country">País</label>
              <div className="flex-fill">
                <SampleCountrySelect inputId="ga-reg-country" onChange={setCountry} />
              </div>
            </div>
          </div>

          <div className="gp-input-group-container">
            <div className="gp-input-group">
              <label className="gp-input-label" htmlFor="ga-reg-email">Email</label>
              <input id="ga-reg-email" className="form-control" type="email" placeholder="juan@perez.com" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
          </div>

          <PasswordInput
            label="Contraseña"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="123456"
            autoComplete="new-password"
          />

          <LegalNote />

          <button className="submit-btn" type="submit" aria-label="Crear cuenta">
            <SubmitIcon path="M18 7.5v3m0 0v3m0-3h3m-3 0h-3m-2.25-4.125a3.375 3.375 0 1 1-6.75 0 3.375 3.375 0 0 1 6.75 0ZM3 19.235v-.11a6.375 6.375 0 0 1 12.75 0v.109A12.318 12.318 0 0 1 9.374 21c-2.331 0-4.512-.645-6.374-1.766Z" />
          </button>
        </form>

        <div className="auth-teaser mt-4">
          <p className="text-white opacity-75 mb-1 auth-teaser-text">¿Ya tenés una cuenta?</p>
          <a href="/login" className="auth-link-bold" onClick={(e) => { e.preventDefault(); onGoLogin(); }}>
            Iniciá sesión acá
          </a>
        </div>
      </AuthShell>
    </>
  );
}

function CountryScreen({ user, onDone }) {
  const [country, setCountry] = useState("");

  function handleSubmit(event) {
    event.preventDefault();
    if (!country) return;
    onDone();
  }

  return (
    <>
      <ScreenHeader
        label="¡Casi listo!"
        title="ÚLTIMO PASO"
        subtitle="Entraste con Google. Solo nos falta saber de qué país sos."
      />
      <AuthShell>
        <GoogleDataCard user={user} />

        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="gp-input-group-container">
            <div className="gp-input-group overflow-visible">
              <label className="gp-input-label" htmlFor="ga-country-only">País</label>
              <div className="flex-fill">
                <SampleCountrySelect inputId="ga-country-only" onChange={setCountry} />
              </div>
            </div>
          </div>

          <LegalNote />

          <button className="submit-btn" type="submit" aria-label="Crear mi cuenta" disabled={!country}>
            <SubmitIcon />
          </button>
        </form>
      </AuthShell>
    </>
  );
}

function CheckMailScreen({ mailTo, onGoLogin, onSimulateClick }) {
  const { showAlert } = useAlert();
  const [left, startCooldown] = useCooldown();

  function handleResend() {
    startCooldown();
    showAlert("Te reenviamos el mail (simulado).", "success");
  }

  return (
    <>
      <ScreenHeader
        label="¡Revisá tu bandeja!"
        title="CONFIRMÁ TU MAIL"
        subtitle="Un último paso antes de salir a pista"
      />
      <AuthShell>
        <div className="ga-proto-bigicon"><i className="bi bi-envelope-check"></i></div>
        <p>
          Te enviamos un link a <strong>{mailTo}</strong>.<br />
          Tocá el botón del mail para activar tu cuenta. El link dura 24 horas.
        </p>
        <p className="ga-proto-small">¿No te llegó? Revisá la carpeta de spam.</p>

        <button type="button" className="ga-proto-text-btn" onClick={handleResend} disabled={left > 0}>
          {left > 0 ? `Podés reenviarlo en ${left} s` : "Reenviar mail"}
        </button>

        <div className="auth-teaser mt-4">
          <a href="/login" className="auth-link-bold" onClick={(e) => { e.preventDefault(); onGoLogin(); }}>
            Volver a iniciar sesión
          </a>
        </div>

        <button type="button" className="ga-proto-sim-btn" onClick={onSimulateClick}>
          Simular clic en el link del mail →
        </button>
      </AuthShell>
    </>
  );
}

function VerifyScreen({ mailTo, onEnter, onResendFromExpired }) {
  const [state, setState] = useState("loading");

  useEffect(() => {
    if (state !== "loading") return undefined;
    const timer = setTimeout(() => setState("ok"), 1800);
    return () => clearTimeout(timer);
  }, [state]);

  const states = [
    { id: "loading", label: "Verificando" },
    { id: "ok", label: "Listo" },
    { id: "expired", label: "Link vencido" },
  ];

  return (
    <>
      <ScreenHeader
        label={state === "loading" ? "Un segundo..." : state === "ok" ? "¡Bienvenido/a!" : "¡Ups!"}
        title={state === "loading" ? "VERIFICANDO..." : state === "ok" ? "¡MAIL CONFIRMADO!" : "EL LINK VENCIÓ"}
        subtitle={
          state === "loading"
            ? "Estamos confirmando tu mail"
            : state === "ok"
              ? "Tu cuenta ya está activa"
              : "Los links de verificación duran 24 horas"
        }
      />
      <AuthShell>
        {state === "loading" && (
          <div className="ga-proto-bigicon">
            <div className="spinner-border" role="status" style={{ width: "3rem", height: "3rem" }}>
              <span className="visually-hidden">Verificando…</span>
            </div>
          </div>
        )}

        {state === "ok" && (
          <>
            <div className="ga-proto-bigicon is-ok"><i className="bi bi-check-circle-fill"></i></div>
            <p>Ya podés entrar y empezar a predecir.</p>
            <button className="submit-btn" type="button" aria-label="Entrar" onClick={onEnter}>
              <SubmitIcon />
            </button>
          </>
        )}

        {state === "expired" && (
          <>
            <div className="ga-proto-bigicon is-warn"><i className="bi bi-hourglass-bottom"></i></div>
            <p>Pedí un mail nuevo y listo.</p>
            <button type="button" className="ga-proto-text-btn" onClick={() => onResendFromExpired(mailTo)}>
              Enviarme un mail nuevo
            </button>
          </>
        )}

        <div className="ga-proto-options" style={{ justifyContent: "center", marginTop: 26, marginBottom: 0 }}>
          <span>Ver estado:</span>
          {states.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`ga-proto-chip ${state === s.id ? "is-active" : ""}`}
              onClick={() => setState(s.id)}
            >
              {s.label}
            </button>
          ))}
        </div>
      </AuthShell>
    </>
  );
}

function LinkedScreen({ user, onEnter }) {
  return (
    <>
      <ScreenHeader
        label="¡Te encontramos!"
        title="CUENTA VINCULADA"
        subtitle="Ya tenías una cuenta de GrandPick con este mail"
      />
      <AuthShell>
        <GoogleDataCard user={user} />
        <p>
          Vinculamos tu cuenta existente con Google. Conservás tus puntos, tu
          ranking y tus predicciones.
        </p>
        <div className="ga-proto-stats" aria-label="Datos de ejemplo de la cuenta">
          <span>1.240 pts</span>
          <span>38 predicciones</span>
          <span>#27 en el ranking</span>
        </div>
        <p className="ga-proto-small">
          Si tu cuenta se había creado con contraseña y nunca confirmaste el mail,
          esa contraseña se elimina por seguridad. Podés crear una nueva desde
          &ldquo;¿Olvidaste tu contraseña?&rdquo;.
        </p>
        <button className="submit-btn" type="button" aria-label="Entrar" onClick={onEnter}>
          <SubmitIcon />
        </button>
      </AuthShell>
    </>
  );
}

function ProfileScreen({ user, hasPassword, onTogglePassword }) {
  const fullName = `${user.name} ${user.last_name}`.trim();

  return (
    <>
      <div className="ga-proto-options" style={{ justifyContent: "center", paddingTop: 20, marginBottom: 0 }}>
        <span>Tipo de cuenta:</span>
        <button type="button" className={`ga-proto-chip ${!hasPassword ? "is-active" : ""}`} onClick={() => onTogglePassword(false)}>
          Creada con Google
        </button>
        <button type="button" className={`ga-proto-chip ${hasPassword ? "is-active" : ""}`} onClick={() => onTogglePassword(true)}>
          Con contraseña
        </button>
      </div>

      <div className="fp-page ga-proto-profile">
        <aside className="identity panel" aria-label="Identidad">
          <div className="avatar-box">
            {user.picture ? (
              <img src={user.picture} alt="Foto de perfil" referrerPolicy="no-referrer" />
            ) : (
              <Avatar user={user} fill />
            )}
          </div>
          {!hasPassword && (
            <span className="ga-proto-provider-chip"><GoogleG /> Cuenta de Google</span>
          )}
          <h2 className="name">{user.name} <strong>{user.last_name}</strong></h2>
          <span className="trigram">{(user.last_name || user.name || "").slice(0, 3).toUpperCase().split("").join(" ")}</span>
          <div className="meta">
            <div className="meta-row"><span className="emoji-flag">🇦🇷</span> Argentina</div>
            <div className="meta-row"><i className="bi bi-envelope"></i> {user.email}</div>
            <div className="meta-row"><i className="bi bi-calendar-check"></i> Miembro desde dic 2026</div>
          </div>
          <nav className="actions" aria-label="Acciones de la cuenta">
            <button className="action primary" type="button">
              <i className="bi bi-pencil-square"></i> Editar perfil
            </button>
            <button className="action" type="button">
              <i className="bi bi-clock-history"></i> Mi historial
            </button>
            {hasPassword ? (
              <button className="action" type="button">
                <i className="bi bi-key"></i> Cambiar contraseña
              </button>
            ) : (
              <div className="ga-proto-locked-note">
                <i className="bi bi-shield-lock"></i> Iniciás sesión con Google, sin contraseña
              </div>
            )}
          </nav>
        </aside>
      </div>

      <div className="ga-proto-edit-mock">
        <h4>Editar perfil → campo Email</h4>
        <div className="gp-input-group-container">
          <div className="gp-input-group">
            <label className="gp-input-label" htmlFor="ga-edit-email">Email</label>
            <input id="ga-edit-email" className="form-control" type="email" value={user.email} readOnly disabled aria-label={`Email de ${fullName}`} />
          </div>
        </div>
        <small>
          El mail está verificado y no se puede cambiar: así no se puede pasar de un mail real a uno falso.
        </small>
      </div>
    </>
  );
}

// ─── Prototipo ────────────────────────────────────────────────────────────

function GoogleAuthPrototype() {
  const { showAlert } = useAlert();
  const [scenario, setScenario] = useState("login");
  const [theme, setTheme] = useState("outline");
  const [shape, setShape] = useState("pill");
  const [chooserOpen, setChooserOpen] = useState(false);
  const [gUser, setGUser] = useState(null);
  const [realIsExisting, setRealIsExisting] = useState(false);
  const [mailTo, setMailTo] = useState("juan@perez.com");
  const [hasPassword, setHasPassword] = useState(false);
  const [device, setDevice] = useState("desktop");

  function goTo(id) {
    setChooserOpen(false);
    setScenario(id);
  }

  // Salto desde los chips: descarta la cuenta de ejemplo elegida antes (si no,
  // "Cuenta vinculada" mostraría la cuenta nueva). La cuenta de Google real
  // se conserva, para poder ver sus datos en las demás pantallas.
  function jumpTo(id) {
    if (gUser?.source !== "real") setGUser(null);
    goTo(id);
  }

  function handleGoogleProfile(profile, existing) {
    setGUser(profile);
    setChooserOpen(false);
    if (existing) {
      setScenario("linked");
      showAlert("Vinculamos tu cuenta existente con Google.", "success");
    } else {
      setScenario("country");
    }
  }

  function handlePickDemo(account) {
    handleGoogleProfile({ ...account, source: "demo" }, account.existing);
  }

  function handleCredential(credential) {
    try {
      const payload = decodeJwtPayload(credential);
      handleGoogleProfile(
        {
          name: payload.given_name || payload.name || "",
          last_name: payload.family_name || "",
          email: payload.email || "",
          picture: payload.picture || null,
          email_verified: payload.email_verified === true,
          source: "real",
        },
        realIsExisting
      );
    } catch {
      showAlert("No se pudo leer la respuesta de Google.", "danger");
    }
  }

  // Los chips permiten saltar a pantallas que dependen de haber elegido una
  // cuenta; si todavía no se eligió ninguna, se usa una de ejemplo.
  const userForScreen = (existing) => gUser || { ...DEMO_ACCOUNTS[existing ? 1 : 0], source: "demo" };

  const googleButton = (
    <GoogleButton
      theme={theme}
      shape={shape}
      onSimClick={() => setChooserOpen(true)}
      onCredential={handleCredential}
    />
  );

  function enterWithGoogleUser() {
    const user = userForScreen(false);
    showAlert(`Bienvenido/a ${user.name}!`, "success");
    setHasPassword(false);
    goTo("profile");
  }

  function renderScreen() {
    switch (scenario) {
      case "register":
        return (
          <RegisterScreen
            googleButton={googleButton}
            onGoLogin={() => goTo("login")}
            onRegistered={(email) => {
              setMailTo(email);
              goTo("check-mail");
            }}
          />
        );
      case "country":
        return <CountryScreen user={userForScreen(false)} onDone={enterWithGoogleUser} />;
      case "check-mail":
        return (
          <CheckMailScreen
            mailTo={mailTo}
            onGoLogin={() => goTo("login")}
            onSimulateClick={() => goTo("verify")}
          />
        );
      case "unverified":
        return (
          <LoginScreen
            unverified
            mailTo={mailTo}
            googleButton={googleButton}
            onGoRegister={() => goTo("register")}
            onForgot={() => showAlert("Prototipo: esta pantalla ya existe en el sitio.", "info")}
          />
        );
      case "verify":
        return (
          <VerifyScreen
            mailTo={mailTo}
            onEnter={() => {
              showAlert("¡Mail confirmado! Bienvenido/a.", "success");
              setGUser(null);
              setHasPassword(true);
              goTo("profile");
            }}
            onResendFromExpired={(email) => {
              setMailTo(email);
              showAlert("Te enviamos un mail nuevo (simulado).", "success");
              goTo("check-mail");
            }}
          />
        );
      case "profile": {
        const user = gUser || { ...DEMO_ACCOUNTS[0], source: "demo" };
        return <ProfileScreen user={user} hasPassword={hasPassword} onTogglePassword={setHasPassword} />;
      }
      case "linked":
        return <LinkedScreen user={userForScreen(true)} onEnter={() => { setHasPassword(false); goTo("profile"); }} />;
      case "login":
      default:
        return (
          <LoginScreen
            googleButton={googleButton}
            mailTo={mailTo}
            onGoRegister={() => goTo("register")}
            onForgot={() => showAlert("Prototipo: esta pantalla ya existe en el sitio.", "info")}
          />
        );
    }
  }

  return (
    <div>
      <div className="ga-proto-bar" role="tablist" aria-label="Escenarios del flujo">
        {SCENARIOS.map((s) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={scenario === s.id}
            className={`ga-proto-chip ${scenario === s.id ? "is-active" : ""}`}
            onClick={() => jumpTo(s.id)}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div className="ga-proto-options">
        <span className={`ga-proto-mode-pill ${IS_REAL ? "is-real" : ""}`}>
          <i className={`bi ${IS_REAL ? "bi-google" : "bi-bounding-box-circles"}`}></i>
          {IS_REAL ? "Modo real: botón oficial de Google" : "Modo simulado (sin configuración)"}
        </span>

        <div className="ga-proto-options-group">
          <span>Botón:</span>
          {THEMES.map((t) => (
            <button key={t.id} type="button" className={`ga-proto-chip ${theme === t.id ? "is-active" : ""}`} onClick={() => setTheme(t.id)}>
              {t.label}
            </button>
          ))}
        </div>

        <div className="ga-proto-options-group">
          <span>Forma:</span>
          {SHAPES.map((s) => (
            <button key={s.id} type="button" className={`ga-proto-chip ${shape === s.id ? "is-active" : ""}`} onClick={() => setShape(s.id)}>
              {s.label}
            </button>
          ))}
        </div>

        <div className="ga-proto-options-group">
          <span>Pantalla:</span>
          {DEVICES.map((d) => (
            <button key={d.id} type="button" className={`ga-proto-chip ${device === d.id ? "is-active" : ""}`} onClick={() => setDevice(d.id)}>
              {d.label}
            </button>
          ))}
        </div>

        {IS_REAL && (
          <label className="ga-proto-options-group" style={{ cursor: "pointer" }}>
            <input type="checkbox" checked={realIsExisting} onChange={(e) => setRealIsExisting(e.target.checked)} />
            <span>Simular que este mail ya tiene cuenta en GrandPick</span>
          </label>
        )}
      </div>

      <div className={`ga-proto-frame ${device === "mobile" ? "ga-proto-frame--mobile" : ""}`}>
        {renderScreen()}
        {chooserOpen && <AccountChooser onPick={handlePickDemo} onCancel={() => setChooserOpen(false)} />}
      </div>

      <p className="ga-proto-note">
        {IS_REAL
          ? "Modo real: al elegir una cuenta, Google devuelve un token que acá solo se decodifica en el navegador para mostrar los datos. No se envía ni se guarda nada; la verificación de verdad (firma, audience, expiración) la hace el backend en la Fase 2."
          : "Modo simulado: para probar con Google de verdad, poné VITE_GOOGLE_CLIENT_ID en front/.env y reiniciá el dev server (ver rules/features/login-google.md)."}
      </p>
    </div>
  );
}

export default GoogleAuthPrototype;
