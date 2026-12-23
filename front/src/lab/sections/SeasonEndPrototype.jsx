import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import Reveal from "../../components/Reveal.jsx";
import Footer from "../../components/Footer.jsx";
import logo from "../../assets/icons/logo_grandpick.svg";
import "../../assets/styles/globals.css";
import "../../assets/styles/predictions.css";
import "./gpHero.css";
import "./seasonEnd.css";

// Pedido: "pensar el diseño de la página de predicciones para los momentos
// donde no hay futuras carreras, por ejemplo cuando termina la temporada...
// que siga la estética que venimos utilizando... primero ver la idea en el
// laboratorio". Hoy (Predictions.jsx) esa pantalla es una cajita
// .info-message sin banner arriba y con el footer flotando a mitad de
// pantalla — se muestra abajo como "Hoy" para comparar.
//
// Datos 100% mock: en la implementación real saldrían del perfil del usuario
// (getUserWithStats: ranking.position/total, points, successes,
// predictions) y del año de la temporada. Ver
// rules/features/predicciones-sin-carreras.md.
const SEASON = 2026;

const MY_SEASON = [
  { key: "pos", label: "Posición final", value: "#12", sub: "de 39 jugadores", highlight: true },
  { key: "pts", label: "Puntos", value: "342", sub: "en la temporada" },
  { key: "hits", label: "Aciertos", value: "58", sub: "posiciones exactas" },
  { key: "preds", label: "Predicciones", value: "31", sub: "sesiones jugadas" },
];

// Accesos a lo que ya existe — a propósito NINGUNO promete una notificación
// de "te avisamos cuando arranque la temporada": no está implementada (mismo
// criterio que el cartel de pre-ventana de GpHeroBanner.jsx).
const ACTIONS = [
  {
    key: "history",
    icon: "bi-clock-history",
    title: "Mi historial",
    desc: "Repasá cada predicción de la temporada y los puntos que te dio.",
  },
  {
    key: "ranking",
    icon: "bi-trophy-fill",
    title: "Ranking final",
    desc: "Mirá cómo cerró la tabla global y quién se llevó el podio.",
  },
  {
    key: "learn",
    icon: "bi-mortarboard-fill",
    title: "Tutoriales",
    desc: "Repasá cómo jugar y la guía de F1 mientras llega la próxima temporada.",
  },
];

const DEVICES = [
  { id: "desktop", label: "Escritorio" },
  { id: "mobile", label: "Celular" },
];

// Alto de la "ventana" simulada. El marco es flex en columna con min-height:
// si el contenido es más corto que esto, el footer tiene que quedar pegado
// abajo igual (en producción hoy no pasa — ver bloque "Hoy"). Con 760 px el
// contenido de la propuesta ya lo supera (scrollea, el caso normal); con
// 1400 px sobra espacio y se ve la franja oscura rellenando hasta el footer.
const HEIGHTS = [
  { id: 760, label: "Notebook (760 px)" },
  { id: 1400, label: "Pantalla muy alta (1400 px)" },
];

// Barra de arriba simulada — el Nav real depende de auth/sockets, acá solo
// hace falta que el marco tenga "algo" arriba para leer la pantalla completa.
function MockNav() {
  return (
    <div className="se-proto-nav" aria-hidden="true">
      <img src={logo} alt="" className="se-proto-nav__logo" />
      <div className="se-proto-nav__links">
        <span>Home</span>
        <span>Calendario</span>
        <span className="is-active">Predecir</span>
        <span>Mi historial</span>
        <span>Ranking</span>
      </div>
      <i className="bi bi-list se-proto-nav__burger"></i>
    </div>
  );
}

function SeasonEndPage() {
  const reduceMotion = useReducedMotion();

  return (
    <main className="se-proto-main">
      <section className="se-proto-hero">
        {/* Mismo fallback que el banner real sin foto
            (.gp-hero-banner--fallback): degradado acento → azul oscuro +
            el velo oscuro que oscurece hacia abajo. */}
        <div className="se-proto-hero__bg"></div>
        <div className="se-proto-hero__flag" aria-hidden="true"></div>
        <div className="se-proto-hero__overlay"></div>

        <motion.div
          className="se-proto-hero__content"
          initial={reduceMotion ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
        >
          <span className="se-proto-hero__badge" aria-hidden="true">
            <i className="bi bi-flag-fill"></i>
          </span>
          <span className="gp-hero-proto__eyebrow">Temporada {SEASON} finalizada</span>
          <h1 className="gp-hero-proto__title">Bandera a cuadros</h1>
          {/* Detalle de acentos (solo se ve con algún acento activado, ver
              .se-proto-frame--red/--yellow en seasonEnd.css): dos franjas
              inclinadas que recuerdan a las del logo. */}
          <span className="se-proto-hero__stripes" aria-hidden="true">
            <span className="se-proto-hero__stripe se-proto-hero__stripe--red"></span>
            <span className="se-proto-hero__stripe se-proto-hero__stripe--yellow"></span>
          </span>
          <p className="se-proto-hero__lead">
            <strong>No hay próximas carreras para predecir en este momento.</strong>
            Cuando se publique el <a href="#calendario">calendario</a> de la
            próxima temporada vas a poder volver a jugar desde acá.
          </p>
        </motion.div>
      </section>

      <div className="se-proto-below">
        <div className="container se-proto-below__inner">
          <Reveal className="se-proto-season">
            <h2 className="se-proto-season__title">Tu temporada {SEASON}</h2>
            <div className="se-proto-season__grid">
              {MY_SEASON.map((s) => (
                <div
                  key={s.key}
                  className={`se-proto-stat ${s.highlight ? "se-proto-stat--highlight" : ""}`}
                >
                  <span className="se-proto-stat__label">{s.label}</span>
                  <span className="se-proto-stat__value">{s.value}</span>
                  <span className="se-proto-stat__sub">{s.sub}</span>
                </div>
              ))}
            </div>
          </Reveal>

          <div className="se-proto-actions">
            {ACTIONS.map((a, i) => (
              <Reveal key={a.key} delay={0.1 * (i + 1)} className="se-proto-actions__cell">
                <motion.a
                  href="#"
                  className={`se-proto-action se-proto-action--${a.key}`}
                  whileHover={reduceMotion ? undefined : { y: -3, transition: { duration: 0.2, ease: "easeOut" } }}
                >
                  <span className="se-proto-action__icon">
                    <i className={`bi ${a.icon}`}></i>
                  </span>
                  <span className="se-proto-action__text">
                    <span className="se-proto-action__title">{a.title}</span>
                    <span className="se-proto-action__desc">{a.desc}</span>
                  </span>
                  <i className="bi bi-chevron-right se-proto-action__chev" aria-hidden="true"></i>
                </motion.a>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}

// Cómo está HOY en producción (Predictions.jsx, rama raceChecked && race
// === null): .info-message suelto, sin banner, main con flex-grow:0 en esta
// ruta (.main-content.hero-banner-content, globals.css) → el footer queda
// pegado al contenido y debajo asoma el degradado celeste del body.
function TodayPage() {
  return (
    <main className="se-proto-today-main">
      <section className="page-section container text-center">
        <div className="info-message">
          📭 No hay próximas carreras para predecir en este momento. <br />
          ¡Mantente atento a las próximas fechas!
        </div>
      </section>
    </main>
  );
}

function SeasonEndPrototype() {
  const [device, setDevice] = useState("desktop");
  const [height, setHeight] = useState(760);
  // Pedido: "agregar un poco de los otros colores que usamos en distintas
  // páginas (--color-stat-sprint y --color-next) en algún detalle, para
  // probarlos". Interruptores independientes, solo sobre la propuesta (el
  // marco "Hoy" no cambia): apagados los dos queda el diseño aprobado tal cual.
  const [yellow, setYellow] = useState(true);
  const [red, setRed] = useState(true);

  // Los links del marco (footer real, accesos de las tarjetas, "calendario")
  // no deben navegar: el laboratorio no tiene rutas y BrowserRouter
  // cambiaría la URL de lab.html.
  const blockNavigation = (e) => {
    if (e.target.closest("a")) e.preventDefault();
  };

  const frameClass = `se-proto-frame ${device === "mobile" ? "se-proto-frame--mobile" : ""}`;

  return (
    <div>
      <div className="se-proto-bar">
        <div className="se-proto-bar__group">
          <span>Pantalla:</span>
          {DEVICES.map((d) => (
            <button
              key={d.id}
              type="button"
              className={`se-proto-chip ${device === d.id ? "is-active" : ""}`}
              onClick={() => setDevice(d.id)}
            >
              {d.label}
            </button>
          ))}
        </div>
        <div className="se-proto-bar__group">
          <span>Alto de la ventana:</span>
          {HEIGHTS.map((h) => (
            <button
              key={h.id}
              type="button"
              className={`se-proto-chip ${height === h.id ? "is-active" : ""}`}
              onClick={() => setHeight(h.id)}
            >
              {h.label}
            </button>
          ))}
        </div>
        <div className="se-proto-bar__group">
          <span>Acentos de color:</span>
          <button
            type="button"
            aria-pressed={yellow}
            className={`se-proto-chip se-proto-chip--yellow ${yellow ? "is-active" : ""}`}
            onClick={() => setYellow((v) => !v)}
          >
            <span className="se-proto-chip__dot"></span>Amarillo (--color-stat-sprint)
          </button>
          <button
            type="button"
            aria-pressed={red}
            className={`se-proto-chip se-proto-chip--red ${red ? "is-active" : ""}`}
            onClick={() => setRed((v) => !v)}
          >
            <span className="se-proto-chip__dot"></span>Rojo (--color-next)
          </button>
        </div>
      </div>

      <p className="se-proto-caption">Propuesta</p>
      <div
        className={`${frameClass} ${yellow ? "se-proto-frame--yellow" : ""} ${red ? "se-proto-frame--red" : ""}`}
        style={{ minHeight: height }}
        onClickCapture={blockNavigation}
      >
        <MockNav />
        <SeasonEndPage />
        <Footer />
      </div>

      <p className="se-proto-caption se-proto-caption--today">
        Hoy, en producción (misma pantalla y mismo alto, para comparar)
      </p>
      <div
        className={`${frameClass} se-proto-frame--today`}
        style={{ minHeight: height }}
        onClickCapture={blockNavigation}
      >
        <MockNav />
        <TodayPage />
        <Footer />
      </div>
    </div>
  );
}

export default SeasonEndPrototype;
