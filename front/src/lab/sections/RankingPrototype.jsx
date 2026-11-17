import "./rankingPodium.css";

// Pedido: "cómo podríamos adaptar el diseño de tabla + podio para que vaya
// acorde a este estilo más moderno" — se reusan las mismas ilustraciones
// reales del podio (front/src/assets/podium/pos{1,2,3}.png) con un velo
// oscuro encima (ver rankingPodium.css), no se inventan assets nuevos.
const BACKGROUNDS = import.meta.glob("../../assets/podium/pos*.png", {
  eager: true,
  import: "default",
});
const getBackground = (rank) => BACKGROUNDS[`../../assets/podium/pos${rank}.png`];

// Mismos nombres/puntajes/gaps que la captura real (producción,
// Ranking?mode=grand_prix) — comparación directa viejo vs. nuevo sobre
// los mismos datos, no un caso inventado.
const AVATAR_COLORS = ["#3975A2", "#E8002D", "#00A1E8", "#6692FF", "#52E252", "#FF8000", "#B6BABD", "#229971", "#64C4FF"];

const ROWS = [
  { rank: 1, name: "Hernan", last: "Betoled", points: 33, gap: null },
  { rank: 2, name: "Julieta", last: "Arias", points: 27, gap: null },
  { rank: 3, name: "Mariela", last: "Richter", points: 9, gap: null },
  { rank: 4, name: "Osky", last: "Umaño", points: 2, gap: null },
  { rank: 5, name: "Test", last: "Banner", points: 0, gap: { date: "07/11/26", value: "23:23:23", session: "race" } },
  { rank: 6, name: "Matias", last: "Arias", points: 0, gap: { date: "08/11/26", value: "+11h 2m 48s" } },
  { rank: 7, name: "Ezequiel", last: "Arias", points: 0, gap: { date: "08/11/26", value: "+12h 43m 47s" } },
  { rank: 8, name: "Leandro", last: "Vedia", points: 0, gap: { date: "08/11/26", value: "+13h 10m 49s" }, isMe: true },
  { rank: 9, name: "Jorge", last: "Chomicz", points: 0, gap: { date: "07/11/26", value: "+0.000s" } },
];

function initials(name, last) {
  return `${name[0]}${last[0]}`.toUpperCase();
}

function RankingPrototype() {
  const podiumRows = [2, 1, 3].map((rank) => ROWS.find((r) => r.rank === rank));

  return (
    <div>
      <div className="rkp-podium">
        {podiumRows.map((row, i) => (
          <div key={row.rank} className={`rkp-podium__card rkp-podium__card--pos${row.rank}`}>
            <img className="rkp-podium__bg" src={getBackground(row.rank)} alt="" aria-hidden="true" />
            <div className="rkp-podium__veil"></div>
            <span className="rkp-podium__rank">{row.rank}<sup>º</sup></span>
            <span className="rkp-podium__tag">🇦🇷</span>
            <div className="rkp-podium__footer">
              <span className="rkp-podium__avatar" style={{ "--rkp-avatar-color": AVATAR_COLORS[i] }}>
                {initials(row.name, row.last)}
              </span>
              <p className="rkp-podium__name">
                {row.name} <strong>{row.last}</strong>
              </p>
              <span className="rkp-podium__points">
                <strong>{row.points}</strong> pts
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="rkp-table-card">
        <div className="rkp-table-scroll">
          <table className="rkp-table">
            <thead>
              <tr>
                <th>#</th>
                <th>País</th>
                <th className="rkp-text-start">Usuario</th>
                <th>Puntos totales</th>
                <th className="rkp-text-start">Intervalo de Desempate (Gap)</th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map((row) => (
                <tr
                  key={row.rank}
                  className={`${row.rank <= 3 ? `rkp-row--pos${row.rank}` : ""} ${row.isMe ? "rkp-row--me" : ""}`}
                >
                  <td className="rkp-pos-cell">{row.rank}</td>
                  <td>🇦🇷</td>
                  <td className="rkp-text-start">
                    <div className="rkp-user-info">
                      <span className="rkp-user-name">{row.name}</span>
                      <span className="rkp-user-lastname">{row.last}</span>
                    </div>
                  </td>
                  <td className="rkp-points-cell"><strong>{row.points}</strong></td>
                  <td className="rkp-text-start">
                    {row.gap ? (
                      <div className="d-flex align-items-center gap-2">
                        <span className="rkp-gap-date">{row.gap.date}</span>
                        <span className="rkp-gap-value">{row.gap.value}</span>
                        {row.gap.session && (
                          <span className={`rkp-gap-session rkp-gap-session--${row.gap.session}`}>
                            {row.gap.session}
                          </span>
                        )}
                      </div>
                    ) : "-"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default RankingPrototype;
