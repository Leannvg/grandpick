import GpHeroPrototype from "./GpHeroPrototype.jsx";
import HowItWorksPrototype from "./HowItWorksPrototype.jsx";
import PhotoCardsPrototype from "./PhotoCardsPrototype.jsx";
import RankingPrototype from "./RankingPrototype.jsx";
import { getImageUrl } from "../../utils/cloudinary.js";
import "../../assets/styles/home.css";
import "./homePreview.css";

/**
 * Pedido: "no armemos todo tan separado, podemos hacer una home en una
 * sección nueva del laboratorio para verla completa y armada de a poco"
 * — en vez de ir sumando bloques sueltos en "Prototipos" (donde habían
 * quedado el de "¿Cómo funciona?" y el de Ranking), esta sección arma
 * la página de Home COMPLETA, de punta a punta, mezclando lo ya resuelto
 * (vidrio oscuro nuevo) con lo que todavía no — así se ve de verdad cómo
 * queda la página en cada etapa, no piezas sueltas sin contexto.
 *
 * Pedido (ronda 2): "queda muy rara la sección de pilotos, circuitos y
 * escuderías, es como que los 3 respetan el ancho del podio de abajo" —
 * la primera versión envolvía TODA la página en un único contenedor
 * `max-width:1100px` (`.hpv-page`), así que el bloque de fotos (que en
 * Home.jsx real es full-bleed, de punta a punta, sin `.container`) quedó
 * encogido al mismo ancho que el podio/tabla (que SÍ usan `.container`
 * en el real). Fix: `.hpv-page` deja de limitar ancho — cada bloque
 * maneja el suyo igual que en producción (banner y cards de fotos
 * full-bleed; "cómo funciona" y ranking contenidos en `.container`,
 * Bootstrap real, ya cargado en el laboratorio).
 *
 * Pedido también: "si deseas podés manejar el orden de las secciones
 * como mejor consideres" — se reordena para que el contenido sustancioso
 * (cómo funciona, ranking, fotos) vaya primero y los CTA secundarios
 * (instalar app, "¿sos nuevo?") queden al final, después de que el
 * usuario ya vio de qué se trata el sitio. Orden real de Home.jsx era
 * banner → instalar app → cómo funciona → fotos → ranking → sos nuevo;
 * acá: banner → cómo funciona → ranking → fotos → instalar app → sos
 * nuevo. Es una propuesta, no algo ya decidido — se puede volver al
 * orden real fácil si no convence.
 *
 * Estado de cada bloque:
 * - Banner (GpHeroPrototype)               — YA nuevo en producción.
 * - "¿Cómo funciona?" (HowItWorksPrototype) — resuelto.
 * - Podio + tabla de Ranking (RankingPrototype) — resuelto.
 * - Cards de fotos (PhotoCardsPrototype)    — resuelto.
 * - Barra roja "Instalar App"               — sólida, intencional, no se toca.
 * - "¿Sos nuevo?"                           — PENDIENTE, se muestra con
 *   el estilo real actual (home.css, sin tocar) a propósito, para que
 *   se note el contraste contra lo ya resuelto y quede claro qué sigue.
 */
function HomeSection() {
  return (
    <div>
      <h1 className="lab-section-title">Home</h1>
      <p className="lab-section-desc">
        La página de Home completa, armada de a poco a medida que cada
        bloque se resuelve en el laboratorio — en vez de piezas sueltas en
        "Prototipos". Lo que todavía está con el estilo viejo se marca
        como <span className="hpv-pending-tag">PENDIENTE</span>. Orden de
        bloques propuesto (contenido primero, CTAs al final) — no es el
        orden real todavía.
      </p>

      <div className="hpv-page">
        <GpHeroPrototype withPhoto />

        <div className="container">
          <HowItWorksPrototype />
        </div>

        <div className="container">
          <h2 className="ranking__title hpv-ranking-title">PUNTUACIÓN GLOBAL TEMPORADA 2026</h2>
          <RankingPrototype />
        </div>

        {/* Full-bleed, como en Home.jsx real (.info-cards no usa
            .container) — por eso queda FUERA de cualquier wrapper con
            ancho limitado. */}
        <PhotoCardsPrototype />

        <section className="install-banner">
          <div className="container">
            <div className="install-banner__content">
              <div className="install-banner__text">
                <h2 className="install-banner__title">Llevá GRANDPICK con vos</h2>
                <p className="install-banner__desc">
                  Instalá la aplicación para recibir notificaciones de las carreras y acceder más rápido.
                </p>
              </div>
              <button type="button" className="btn-install" onClick={(e) => e.preventDefault()}>
                Instalar App
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" />
                </svg>
              </button>
            </div>
          </div>
        </section>

        <div className="hpv-pending">
          <span className="hpv-pending-tag hpv-pending-tag--floating">PENDIENTE</span>
          <section className="split-section split-section--light">
            <div className="split-section__content">
              <div className="container">
                <div className="split-section__text-wrapper">
                  <h2 className="split-section__title">¿SOS NUEVO?</h2>
                  <p className="split-section__text">
                    Todo lo que necesitás saber para empezar a predecir como un experto.
                  </p>
                  <a href="#" className="cta cta--dark" onClick={(e) => e.preventDefault()}>
                    Conocé más
                    <span className="cta__icon">
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" />
                      </svg>
                    </span>
                  </a>
                </div>
              </div>
            </div>
            <div className="split-section__image">
              <img src={getImageUrl("tutoriales.webp", 1200)} alt="Tutoriales GRANDPICK" />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

export default HomeSection;
