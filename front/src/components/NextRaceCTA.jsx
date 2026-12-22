import { Link } from "react-router-dom";
import { useNextRace, useSeasonPhase } from "../hooks/useNextRace";
import { formatRaceDate, getFlagEmoji } from "../utils/helpers";
import { getImageUrl } from "../utils/cloudinary";

// Mismo criterio que GpHeroBanner.jsx — ver ese archivo para el porqué.
const PHASE_ICON = {
    pre: "bi-flag-fill",
    post: "bi-trophy-fill",
    vacaciones: "bi-sun-fill",
};
const PHASE_TITLE = {
    pre: "Pre-temporada",
    post: "Temporada finalizada",
    vacaciones: "De vacaciones",
};

function NextRaceCTA() {
    const { race, countryName, timeLeft, status } = useNextRace();
    const seasonPhase = useSeasonPhase(!race);

    if (!race) {
        if (seasonPhase.phase === "none") return null;

        // Pedido: "agregar lo de subir imagen por fase" — mismo criterio
        // que GpHeroBanner.jsx: con imagen cargada, de fondo (con su
        // propio overlay para que el texto siga siendo legible).
        return (
            <section className={`nr-cta nr-cta--phase ${seasonPhase.image ? "nr-cta--phase-photo" : ""}`}>
                {seasonPhase.image && (
                    <>
                        <img
                            className="nr-cta__phase-bg"
                            src={getImageUrl(seasonPhase.image, 1600, "empty", "auto:best")}
                            alt=""
                        />
                        <div className="nr-cta__phase-overlay"></div>
                    </>
                )}
                <div className="nr-cta__container container">
                    <i className={`bi ${PHASE_ICON[seasonPhase.phase] || "bi-cone-striped"} nr-cta__phase-icon`}></i>
                    <div className="nr-cta__phase-text">
                        <span className="nr-cta__phase-title">{PHASE_TITLE[seasonPhase.phase] || "Estamos preparando todo"}</span>
                        {seasonPhase.message && (
                            <span className="nr-cta__phase-message">{seasonPhase.message}</span>
                        )}
                    </div>
                </div>
            </section>
        );
    }

    // Mismas 3 claves que el chip de sesión del calendario/historial
    // (qualy/sprint/race), para colorear igual en todo el sitio.
    const sessionType = race.points_system?.type === "qualifying"
        ? "qualy"
        : (race.points_system?.type || "race");

    return (
        <section className="nr-cta">
            <div className="nr-cta__container container">
                <div className="nr-cta__info">
                    <div className="nr-cta__country">
                        <span className="emoji-flag nr-cta__flag">
                            {getFlagEmoji(race.circuit?.country || race.id_circuit?.country)}
                        </span>
                        <span className="nr-cta__country-name">{countryName.toUpperCase()}</span>
                        <span className="nr-cta__date">
                            {formatRaceDate(race.date_gp_start, race.date_gp_end, race.circuit?.timezone).toUpperCase()}
                        </span>
                    </div>

                    <div className="nr-cta__meta">
                        <span className={`nr-cta__round nr-cta__round--${sessionType}`}>{race.points_system?.type?.toUpperCase() || "RACE"}</span>

                        {status.isInProgress && (
                            <span className="nr-cta__session-tag">
                                <span className="live-indicator"></span> EN CURSO
                            </span>
                        )}

                        {status.canPredict && (
                            <Link to="/predictions" className="nr-cta__action">
                                Predecir ahora
                            </Link>
                        )}
                    </div>
                </div>

                <div className="nr-cta__countdown">
                    <div className="nr-cta__time">
                        <span className="nr-cta__time-value">{timeLeft.days}</span>
                        <span className="nr-cta__time-label">DÍAS</span>
                    </div>

                    <div className="nr-cta__time">
                        <span className="nr-cta__time-value">{timeLeft.hours}</span>
                        <span className="nr-cta__time-label">HS.</span>
                    </div>

                    <div className="nr-cta__time">
                        <span className="nr-cta__time-value">{timeLeft.minutes}</span>
                        <span className="nr-cta__time-label">MIN.</span>
                    </div>

                    <div className="nr-cta__time">
                        <span className="nr-cta__time-value">{timeLeft.seconds}</span>
                        <span className="nr-cta__time-label">SEG.</span>
                    </div>
                </div>
            </div>
        </section>
    );
}

export default NextRaceCTA;
