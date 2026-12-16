import { Link } from "react-router-dom";
import "../assets/styles/standby.css";

const DEFAULT_MESSAGE = "Estamos preparando todo para la siguiente temporada. ¡Volvemos pronto!";

/**
 * Pedido: modo mantenimiento de temporada baja — pantalla que ve
 * cualquier visitante no-admin mientras el modo está activo (ver
 * App.jsx, showStandby). Página autocontenida, mismo patrón que
 * NotFound.jsx: no depende de que Nav/banner estén montados.
 */
const Standby = ({ message }) => {
    return (
        <div className="standby-page page-wrapper">
            <section className="page-section container text-center">
                <div className="standby-content">
                    <span className="standby-flag">🏁</span>
                    <h1 className="standby-title">¡Volvemos pronto!</h1>
                    <p className="standby-text">
                        {message || DEFAULT_MESSAGE}
                    </p>
                    <Link to="/login" className="standby-admin-link">
                        Acceso administradores
                    </Link>
                </div>
            </section>
        </div>
    );
};

export default Standby;
