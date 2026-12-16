import { getImageUrl } from "../../utils/cloudinary.js";
import "./photoCards.css";

// Pedido: resolver las 3 cards de fotos (Pilotos/Circuitos/Escuderías)
// señaladas al revisar la home completa — mismos public ids reales que
// usa Home.jsx (.info-cards), solo cambia el marco (ver photoCards.css).
const CARDS = [
  { key: "pilotos", img: "pilotos.webp", width: 800, title: "PILOTOS", subtitle: "LOS VERDADEROS PROTAGONISTAS DE LA PISTA" },
  { key: "circuitos", img: "circuitos.png", width: 700, title: "CIRCUITOS", subtitle: "LOS TEMPLOS DE LA VELOCIDAD" },
  { key: "escuderias", img: "escuderias.webp", width: 800, title: "ESCUDERÍAS", subtitle: "QUIENES FORMAN A LOS CAMPEONES" },
];

function PhotoCardsPrototype() {
  return (
    <div className="hpc-cards">
      {CARDS.map((card) => (
        <a href="#" key={card.key} className="hpc-card" onClick={(e) => e.preventDefault()}>
          <img src={getImageUrl(card.img, card.width)} alt={card.title} />
          <div className="hpc-card__overlay"></div>
          <div className="hpc-card__content">
            <h2 className="hpc-card__title">{card.title}</h2>
            <h3 className="hpc-card__subtitle">{card.subtitle}</h3>
            <span className="hpc-card__cta">
              Más información
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" />
              </svg>
            </span>
          </div>
        </a>
      ))}
    </div>
  );
}

export default PhotoCardsPrototype;
