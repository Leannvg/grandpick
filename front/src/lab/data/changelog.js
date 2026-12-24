// Bitácora manual de la limpieza de consistencia visual (botones, colores,
// tablas, espaciados, etc.) — no reemplaza rules/registro-de-cambios.md
// (que registra TODOS los cambios del proyecto), es un resumen corto
// enfocado en esta cruzada puntual, para que Leandro y Julieta tengan el
// mismo contexto sin tener que leer el changelog completo.
//
// Regla (ver CLAUDE.md): cada cambio de diseño/consistencia visual suma acá
// una entrada nueva, arriba de todo (orden cronológico inverso). Entrada
// corta: fecha, título, 2-3 líneas de qué cambió y por qué.
export const DESIGN_CHANGELOG = [
  {
    date: "2026-12-24",
    title: "Banner de fin/inicio de temporada: ahora automático, sin panel admin",
    summary:
      "Se sacó el panel admin de 3 fases (pre/post/vacaciones con fechas e imagen a mano) de GpHeroBanner/NextRaceCTA. Ahora son solo 2 estados, 100% según el calendario real: \"Temporada finalizada\" y \"Preparando la próxima temporada\", con el mismo degradado + textura de bandera a cuadros del prototipo de Julieta (sin foto, diseño fijo).",
  },
  {
    date: "2026-12-23",
    title: "Predicciones sin carreras: acentos amarillo y rojo (en prueba)",
    summary:
      "El prototipo de \"sin próximas carreras\" suma dos interruptores para probar un poco de --color-stat-sprint (amarillo: \"Posición final\" y el trofeo) y --color-next (rojo: franja inclinada bajo el título y marca en \"Tu temporada\"). Apagados, queda el diseño aprobado sin cambios.",
  },
  {
    date: "2026-12-23",
    title: "Laboratorio: Predicciones sin próximas carreras (fin de temporada)",
    summary:
      "Nuevo prototipo en \"Prototipos\" para cuando no hay carrera que predecir: hero con el degradado del banner y bandera a cuadros, aviso explícito, \"Tu temporada\" con tus números y 3 accesos de vidrio. Una franja oscura rellena hasta el footer, que hoy queda flotando. Todavía no está en producción; se compara contra la pantalla actual en el mismo lab.",
  },
  {
    date: "2026-12-21",
    title: "Banners de fase de temporada: imagen de fondo real",
    summary:
      "Los banners de fase de temporada (pre/post/vacaciones) ahora pueden tener una foto real de fondo, cargada por el admin, en vez del degradado genérico. Una sola imagen por fase, se reemplaza al subir una nueva (no se acumulan). Sin imagen cargada, sigue el degradado + ícono de siempre.",
  },
  {
    date: "2026-12-21",
    title: "Banners de fase de temporada (pre/post/vacaciones)",
    summary:
      "Cuando no hay próxima carrera cargada (fin de temporada), el banner de Home/Predicciones y la barra del resto de páginas dejaban de mostrar nada. Ahora, si un admin eligió una fase (pre-temporada/post-temporada/vacaciones), se ve un ícono + título + mensaje con el mismo degradado que ya usaba el banner sin foto de circuito.",
  },
  {
    date: "2026-11-20",
    title: "Podio de usuarios: nuevas ilustraciones de 2º y 3º",
    summary:
      "Se reemplazan las ilustraciones del 2º (plateado) y el 3º (bronce) del podio de Ranking global, por GP y Home por una versión con el piloto más centrado. El 1º no cambia.",
  },
  {
    date: "2026-11-19",
    title: "Constructores: tramas nuevas de fondo",
    summary:
      "El podio de constructores cambia las tramas de fondo: dorado, plateado y bronce a todo color con las ondas tono sobre tono, sin el gris oscuro de antes.",
  },
  {
    date: "2026-11-19",
    title: "Podio de usuarios: ilustraciones nuevas",
    summary:
      "Las tres ilustraciones del podio de Ranking global, por GP y Home pasan a fondo dorado / plateado / bronce con ondas de pista tono sobre tono, en línea con las tramas del podio de constructores.",
  },
  {
    date: "2026-11-18",
    title: "Podio de pilotos: foto anclada arriba",
    summary:
      "La foto del piloto en el podio de Standings se ancla al borde superior (antes al 22%) para que no se recorte la cabeza.",
  },
  {
    date: "2026-11-17",
    title: "Constructores: logo sobre placa blanca en el podio",
    summary:
      "El logo grande de la escudería se perdía sobre la trama gris. Ahora va sobre una placa blanca redondeada (mismo estilo que el tag de país y el cuadradito del footer), usando el isologo.",
  },
  {
    date: "2026-11-17",
    title: "Laboratorio: fix de ancho en \"Home\" + reorden de bloques propuesto",
    summary:
      "Las cards de fotos (Pilotos/Circuitos/Escuderías) quedaban encogidas al ancho del podio/tabla por un contenedor compartido mal puesto — ahora cada bloque maneja su propio ancho (fotos y banner full-bleed, cómo-funciona/ranking contenidos), igual que en producción. De paso, propuesta de reorden: contenido primero (cómo funciona, ranking, fotos), CTAs al final (instalar app, ¿sos nuevo?).",
  },
  {
    date: "2026-11-17",
    title: "Laboratorio: nueva sección \"Home\" + cards de fotos resueltas",
    summary:
      "Nueva sección en el laboratorio (\"Home\") que arma la página completa de punta a punta en vez de bloques sueltos en \"Prototipos\" — mezcla lo ya resuelto (vidrio oscuro) con lo pendiente (se muestra con el estilo real actual + etiqueta PENDIENTE). De paso se resuelven las 3 cards de fotos (Pilotos/Circuitos/Escuderías): no tenían esquinas redondeadas ni separación entre sí, ahora sí, mismo contenido/fotos reales.",
  },
  {
    date: "2026-11-17",
    title: "Laboratorio: Home, \"¿Cómo funciona?\" sin el corte a blanco",
    summary:
      "Primer bloque de Home.jsx que se revisa para modernizar (hay 6 en total): el texto oscuro de la izquierda cortaba de golpe a un bloque blanco liso con los 3 íconos (Predecí/Acertá/Ganá). Ahora las dos mitades comparten el mismo fondo oscuro con un divisor sutil, y los círculos de ícono pasan a chip de vidrio con el ícono en celeste. Pendiente: las 3 cards de fotos (Pilotos/Circuitos/Escuderías) tampoco tienen el marco redondeado que sí tiene todo lo demás nuevo.",
  },
  {
    date: "2026-11-16",
    title: "Constructores: tramas por puesto de fondo en el podio",
    summary:
      "El podio de constructores usa de fondo la trama de pista del puesto (dorada, plateada, bronce) con el logo de la escudería grande encima, en lugar del color de la escudería.",
  },
  {
    date: "2026-11-16",
    title: "Laboratorio: podio + tabla de Ranking con el vidrio oscuro nuevo",
    summary:
      "Prototipo nuevo (RankingPrototype.jsx): el podio de usuarios reusa las mismas ilustraciones reales y la tabla pasa de filas blancas + header celeste sólido a vidrio, con el highlight de los primeros 3 puestos como barra de acento angosta en vez de pintar la fila entera. Mismos datos que la captura real para comparar directo. Ronda 2 (mismo día): quedaba todo demasiado azul/parejo — vidrio más claro, header y fila actual con tinte celeste (--color-login), lavado sutil de dorado/plata/bronce en los primeros 3 puestos. Ronda 3 (mismo día): el velo oscuro que se le había puesto a las ilustraciones del podio las deslavaba — se saca por completo, quedan a pleno color.",
  },
  {
    date: "2026-11-13",
    title: "Campeonatos de pilotos y constructores con el diseño del podio de usuarios",
    summary:
      "Standings usa ahora UserPodium: pilotos con su foto de fondo, país arriba a la derecha y abajo isologo de la escudería · nombre · puntos; constructores con el color de la escudería y su logo grande. Mismo confeti y brillo que el podio de usuarios. El componente Podium viejo ya no se usa en ninguna pantalla.",
  },
  {
    date: "2026-11-09",
    title: "Banner: franja debajo (desktop) y foto con más calidad",
    summary:
      "En desktop, páginas con poco contenido debajo del banner (ej. Predicciones en pre-ventana) dejaban un hueco vacío antes del footer (el flex-grow de .main-content estirándose sin contenido); no pasaba en mobile. Un primer intento le puso fondo oscuro al hueco, pero seguía marcándose una línea contra el footer — el fix real le saca el flex-grow a esta clase, así el hueco no existe más. De paso, la foto del banner pasa de 1600px/calidad \"good\" fija a 2200px (900px en mobile) + calidad \"best\" — se veía más comprimida que en el laboratorio.",
  },
  {
    date: "2026-11-09",
    title: "Predicciones: cartel de pre-ventana sube al banner, sin contador",
    summary:
      "El cartel \"Las predicciones se habilitarán en...\" vivía aparte, en una caja por debajo del banner (reportado en producción). Ahora es un cartel fijo (sin contador en vivo) dentro del banner, junto al título: \"se habilitarán 24 hs antes de su inicio\" + aviso de que se manda una notificación push cuando se abren.",
  },
  {
    date: "2026-11-08",
    title: "Predicciones: banner con foto de fondo (antes solo Home)",
    summary:
      "GpHeroBanner (el banner con foto + countdown que ya estaba en Home) pasa también a la pantalla de Predicciones, reemplazando el header de texto plano que tenía (país/título/fecha/tag + contador + estado de la predicción). Mismo topbar/foto que Home, contenido propio: título + countdown \"tiempo restante para predecir\" + banner de estado (guardada/falta predecir), diseño validado antes en el laboratorio.",
  },
  {
    date: "2026-11-07",
    title: "Home: se saca el banner viejo, duplicado con el nuevo de próxima carrera",
    summary:
      "Al subir GpHeroBanner (foto por GP + CTA \"Predecir ahora\") a Home, quedó debajo el hero genérico de siempre (fondo fijo + \"Predecí tus próximos resultados\" con flechas animadas) — mismo mensaje, dos banners seguidos. Se borra el viejo (.home-hero y su CSS en home.css) — Home arranca directo con GpHeroBanner.",
  },
  {
    date: "2026-11-03",
    title: "Podio de usuarios: tag de país arriba y foto + nombre + puntos abajo",
    summary:
      "En el podio de usuarios, la bandera pasa a un tag arriba a la derecha (igual que en las cards de piloto) y la franja inferior queda: foto de perfil chica · nombre apellido · puntos a la derecha, con el estilo de Standings (número grande + PTS).",
  },
  {
    date: "2026-11-03",
    title: "Podio de usuarios con nuevo diseño",
    summary:
      "El podio del ranking de usuarios (global, por GP y Home) pasa a una card ilustrada por puesto, con foto y puntos en rectángulos a la derecha y bandera + nombre completo abajo (componente UserPodium).",
  },
  {
    date: "2026-10-28",
    title: "Prolijidad: solo titulares en listados de escudería/pilotos",
    summary:
      "Teams.jsx (público) y TeamsTable.jsx (admin) mostraban todos los pilotos activos de cada equipo, suplentes incluidos; ahora solo titulares (role === \"titular\"). Cards de Teams.jsx más compactas. TeamsTable usa trigrama en vez de nombre completo y suma un acento con el color de la escudería. Asignaciones pierde la columna \"Escudería actual\" de texto plano (quedaba repetida con el select de al lado, que pasa a llamarse así).",
  },
  {
    date: "2026-10-26 / 27",
    title: "Tablas: CSS muerta limpiada + radio de ranking-table unificado",
    summary:
      "La \"segunda familia de tabla\" que parecía existir (.prediction-comparison-table) resultó ser CSS sin un solo uso real — se borró. La familia real de comparación (cmp-*) ya era una familia aparte a propósito (vive en modales/paneles oscuros), no una inconsistencia. Lo único desalineado era el radio de ranking-table (12px hardcodeado en vez del token compartido) — corregido.",
  },
  {
    date: "2026-10-26",
    title: "Colores: tokens duplicados fusionados + chip de sesión del Home conectado",
    summary:
      "--color-circuit/--color-login y --color-stat-race/--color-next eran pares de tokens con el mismo valor exacto y nombres distintos — ahora cada par apunta a un solo valor fuente. El chip \"QUALIFYING/SPRINT/RACE\" del Home tenía CSS para colorearlo pero nunca estaba conectado al componente real (y era otra paleta sin relación con el resto del sitio) — se conectó a los mismos tokens que usa el calendario/historial.",
  },
  {
    date: "2026-10-26",
    title: "Botones circulares unificados + limpieza de CSS muerta",
    summary:
      "El botón \"ver mi predicción\" del calendario no compartía color con el resto de los botones circulares del sitio (.submit-btn, .btn-row-action) — ahora sí. De paso se borraron 7 clases de botón sin un solo uso real en ningún .jsx (.btn-general, .btn-add, .btn-confirm, .btn-delete, .btn-edit, .gp-btn-submit, .close-schedule-btn), que quedaban como trampa para que alguien las copiara pensando que eran la convención vigente.",
  },
  {
    date: "2026-10-26",
    title: "Nace el laboratorio de diseño (esta herramienta)",
    summary:
      "front/lab.html — catálogo visual local para encontrar este tipo de inconsistencias de un vistazo, antes de que se multipliquen. Arrancó la auditoría completa que dio lugar a todo lo de arriba.",
  },
  {
    date: "2026-10-24 / 25",
    title: "Calendario: fila completa clickeable, flecha en vez de reloj",
    summary:
      "Un usuario no identificaba el reloj como botón y tocaba la fecha sin efecto — ahora toda la fila abre/cierra el panel. El ícono pasa de reloj a flecha (con toda la fila clickeable el reloj se leía como decoración). Se agregó la marca de sesión finalizada y el botón \"ver mi predicción\", con pills de duración de ancho fijo.",
  },
];
