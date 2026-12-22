import { useEffect, useState } from "react";
import SettingsServices from "../../services/settings.services";
import { useAlert } from "../../context/AlertContext";
import { useDialog } from "../../context/DialogContext";
import { useLoader } from "../../context/LoaderContext";
import LoaderSpinner from "../LoaderSpinner";
import UploadImage from "../UploadImage";
import { getImageUrl } from "../../utils/cloudinary";

const PHASES = [
  { value: "pre", label: "Pre-temporada", icon: "bi-flag-fill", badgeClass: "season-phase-badge--pre" },
  { value: "post", label: "Post-temporada", icon: "bi-trophy-fill", badgeClass: "season-phase-badge--post" },
  { value: "vacaciones", label: "Vacaciones", icon: "bi-sun-fill", badgeClass: "season-phase-badge--vacaciones" },
];

const PHASE_LABEL = Object.fromEntries(PHASES.map((p) => [p.value, p.label]));
const PHASE_ICON = Object.fromEntries(PHASES.map((p) => [p.value, p.icon]));
const PHASE_BADGE_CLASS = Object.fromEntries(PHASES.map((p) => [p.value, p.badgeClass]));

const DEFAULT_MESSAGES = {
  pre: "La próxima temporada está en camino. ¡Prepará tus predicciones!",
  post: "La temporada terminó. ¡Gracias por participar, nos vemos pronto!",
  vacaciones: "Estamos de vacaciones. Volvemos con todo para la próxima temporada.",
};

const EMPTY_FORM = { phase: "pre", message: DEFAULT_MESSAGES.pre, startsAt: "", endsAt: "" };

function formatDateTime(value) {
  if (!value) return "—";
  return new Date(value).toLocaleString("es-AR", { dateStyle: "medium", timeStyle: "short" });
}

function formatEndDateTime(value) {
  if (!value) return "sin fecha de fin (sigue hasta el próximo cambio)";
  return formatDateTime(value);
}

function PhaseBadge({ phase }) {
  return (
    <span className={`season-phase-badge ${PHASE_BADGE_CLASS[phase]}`}>
      <i className={`bi ${PHASE_ICON[phase]}`}></i> {PHASE_LABEL[phase]}
    </span>
  );
}

/**
 * Pedido: "la home y predicciones quedan sin banner cuando no hay
 * próxima carrera" + "estaría bueno poder decidir cuándo mostrar estos
 * banners... programado para X día y hora... y sumar hasta X día" +
 * "agregar lo de subir imagen por fase" — en vez de un toggle único,
 * una agenda de cambios de fase (cada uno con su ventana `desde/hasta`)
 * más una imagen de fondo fija por fase. La fase vigente la resuelve
 * el backend solo (settings.services.js, `computeEffectivePhase`)
 * contra la hora actual — acá solo se gestiona la agenda y las
 * imágenes.
 *
 * Pedido después: "este formulario es muy poco intuitivo... no se
 * entiende qué banner configura, cuál está vigente, qué imagen
 * pertenece a cada fase y qué frase se va a usar" — rediseño con: (1)
 * una vista previa real de lo que se ve AHORA MISMO (ícono+título+
 * mensaje+imagen, igual que GpHeroBanner), (2) una etiqueta "VIGENTE
 * AHORA" en la entrada de la agenda que corresponde (calculada por el
 * backend con SU reloj, no el del navegador del admin — ver
 * `activeEntryId`), y (3) un mismo lenguaje visual (ícono + color por
 * fase, `PhaseBadge`) repetido en la agenda, las imágenes y el form,
 * para que quede clarísimo qué corresponde a qué fase.
 */
function SeasonPhaseTab() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [currentPhase, setCurrentPhase] = useState({ phase: "none", message: "", image: null });
  const [schedule, setSchedule] = useState([]);
  const [activeEntryId, setActiveEntryId] = useState(null);
  const [images, setImages] = useState({ pre: null, post: null, vacaciones: null });
  const [pendingFiles, setPendingFiles] = useState({});
  const [savingImage, setSavingImage] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const { showAlert } = useAlert();
  const { confirmDialog } = useDialog();
  const { showLoader, hideLoader } = useLoader();

  const loadAll = () => {
    return Promise.all([
      SettingsServices.getSeasonPhase(),
      SettingsServices.getSeasonPhaseSchedule(),
      SettingsServices.getSeasonPhaseImages(),
    ]).then(([phaseStatus, scheduleResponse, imagesResponse]) => {
      setCurrentPhase(phaseStatus);
      setSchedule(scheduleResponse.schedule || []);
      setActiveEntryId(scheduleResponse.activeEntryId || null);
      setImages(imagesResponse.images || { pre: null, post: null, vacaciones: null });
    });
  };

  useEffect(() => {
    loadAll()
      .catch((err) => {
        console.error(err);
        showAlert("No se pudo cargar la agenda de fases de temporada.", "danger", true);
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePhaseChange = (phase) => {
    setForm((f) => ({
      ...f,
      phase,
      message: !f.message || Object.values(DEFAULT_MESSAGES).includes(f.message)
        ? DEFAULT_MESSAGES[phase]
        : f.message,
    }));
  };

  const handleAdd = async () => {
    if (!form.startsAt) {
      showAlert("Elegí una fecha y hora de inicio.", "danger", true);
      return;
    }

    setSaving(true);
    showLoader("Guardando...");
    try {
      await SettingsServices.addSeasonPhaseScheduleEntry({
        phase: form.phase,
        message: form.message,
        startsAt: new Date(form.startsAt).toISOString(),
        endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : null,
      });
      await loadAll();
      setForm(EMPTY_FORM);
      showAlert("Cambio de fase programado.", "success");
    } catch (err) {
      console.error(err);
      showAlert(err.message || "No se pudo programar el cambio de fase.", "danger", true);
    } finally {
      setSaving(false);
      hideLoader();
    }
  };

  const handleRemove = async (entry) => {
    const confirmed = await confirmDialog({
      title: "¿Eliminar este cambio de fase?",
      message: (
        <span>
          Se va a quitar de la agenda <strong>{PHASE_LABEL[entry.phase]}</strong> programado
          para el {formatDateTime(entry.startsAt)}.
        </span>
      ),
      confirmText: "Eliminar",
      cancelText: "Cancelar",
      confirmVariant: "danger",
    });
    if (!confirmed) return;

    setSaving(true);
    showLoader("Eliminando...");
    try {
      await SettingsServices.removeSeasonPhaseScheduleEntry(entry.id);
      await loadAll();
      showAlert("Cambio de fase eliminado.", "success");
    } catch (err) {
      console.error(err);
      showAlert("No se pudo eliminar el cambio de fase.", "danger", true);
    } finally {
      setSaving(false);
      hideLoader();
    }
  };

  // Pedido: "agregar lo de subir imagen por fase, que siempre se
  // utilice la misma... cuando vuelva a subir se reemplace nada más,
  // para no subir infinitas" — UNA imagen por fase (no por entrada de
  // la agenda), el backend (resolveImage) borra la anterior de
  // Cloudinary antes de subir la nueva.
  const handleSaveImage = async (phase) => {
    const file = pendingFiles[phase];
    if (!file) return;

    setSavingImage(phase);
    showLoader("Subiendo imagen...");
    try {
      await SettingsServices.uploadSeasonPhaseImage(phase, file);
      await loadAll();
      setPendingFiles((f) => ({ ...f, [phase]: null }));
      showAlert("Imagen actualizada.", "success");
    } catch (err) {
      console.error(err);
      showAlert(err.message || "No se pudo subir la imagen.", "danger", true);
    } finally {
      setSavingImage(null);
      hideLoader();
    }
  };

  const handleRemoveImage = async (phase) => {
    const confirmed = await confirmDialog({
      title: "¿Quitar esta imagen?",
      message: `${PHASE_LABEL[phase]} vuelve a mostrar el fondo degradado de siempre, sin foto.`,
      confirmText: "Quitar",
      cancelText: "Cancelar",
      confirmVariant: "danger",
    });
    if (!confirmed) return;

    setSavingImage(phase);
    showLoader("Quitando imagen...");
    try {
      await SettingsServices.deleteSeasonPhaseImage(phase);
      await loadAll();
      showAlert("Imagen eliminada.", "success");
    } catch (err) {
      console.error(err);
      showAlert("No se pudo quitar la imagen.", "danger", true);
    } finally {
      setSavingImage(null);
      hideLoader();
    }
  };

  if (loading) return <LoaderSpinner />;

  return (
    <div className="mt-4">
      <div className="bg-white p-4 rounded-3 shadow-sm mb-4 text-start">
        <h2 className="m-0 fw-bold pb-3 border-bottom admin-tab-title">
          Fase de temporada{" "}
          <span className={`badge ${currentPhase.phase === "none" ? "bg-secondary" : "bg-success"} ms-2`}>
            {currentPhase.phase === "none" ? "SIN BANNER" : PHASE_LABEL[currentPhase.phase]?.toUpperCase()}
          </span>
        </h2>
        <p className="mt-3 mb-0 admin-tab-subtitle">
          Mientras no haya una próxima carrera cargada (entre
          temporadas), el banner de Home, Predicciones y el resto de
          páginas queda vacío. Programá acá qué cartel mostrar y
          durante qué fechas — se puede cargar de una vez toda la
          secuencia (post-temporada, vacaciones, pre-temporada).
        </p>
      </div>

      <div className="bg-white p-4 rounded-3 shadow-sm mb-4 text-start">
        <h3 className="fw-bold fs-6 mb-3 text-dark">Así se ve ahora mismo</h3>
        {currentPhase.phase === "none" ? (
          <div className="season-phase-preview season-phase-preview--empty">
            <div className="season-phase-preview__content">
              <i className="bi bi-eye-slash season-phase-preview__icon"></i>
              <div className="season-phase-preview__title">
                Sin banner — no hay ningún cambio de fase vigente ahora
              </div>
            </div>
          </div>
        ) : (
          <div className="season-phase-preview">
            {currentPhase.image && (
              <>
                <img
                  className="season-phase-preview__bg"
                  src={getImageUrl(currentPhase.image, 800)}
                  alt=""
                />
                <div className="season-phase-preview__overlay"></div>
              </>
            )}
            <div className="season-phase-preview__content">
              <i className={`bi ${PHASE_ICON[currentPhase.phase]} season-phase-preview__icon`}></i>
              <div className="season-phase-preview__title">{PHASE_LABEL[currentPhase.phase]}</div>
              {currentPhase.message && (
                <p className="season-phase-preview__message mb-0">{currentPhase.message}</p>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="bg-white p-4 rounded-3 shadow-sm mb-4 text-start">
        <h3 className="fw-bold fs-6 mb-1 text-dark">Agenda programada</h3>
        <p className="text-muted small mb-3">
          Orden cronológico. La que está vigente ahora mismo (calculado
          con la hora del servidor) lleva la etiqueta "VIGENTE AHORA".
        </p>
        {schedule.length === 0 ? (
          <p className="text-muted mb-0">Todavía no hay ningún cambio de fase programado.</p>
        ) : (
          <div className="d-flex flex-column gap-2">
            {schedule.map((entry) => {
              const isActive = entry.id === activeEntryId;
              return (
                <div
                  key={entry.id}
                  className={`d-flex justify-content-between align-items-center border rounded-3 p-3 ${isActive ? "border-success border-2" : ""}`}
                >
                  <div className="d-flex align-items-center gap-3">
                    {images[entry.phase] && (
                      <img
                        src={getImageUrl(images[entry.phase], 120)}
                        alt=""
                        className="rounded-2 flex-shrink-0"
                        style={{ width: 56, height: 56, objectFit: "cover" }}
                      />
                    )}
                    <div>
                      <div className="d-flex align-items-center gap-2 mb-1 flex-wrap">
                        <PhaseBadge phase={entry.phase} />
                        {isActive && <span className="badge bg-success">VIGENTE AHORA</span>}
                      </div>
                      <div className="text-muted small">
                        Desde {formatDateTime(entry.startsAt)} hasta {formatEndDateTime(entry.endsAt)}
                      </div>
                      {entry.message && <div className="small text-dark">{entry.message}</div>}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-danger flex-shrink-0"
                    onClick={() => handleRemove(entry)}
                    disabled={saving}
                  >
                    <i className="bi bi-trash"></i>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="bg-white p-4 rounded-3 shadow-sm mb-4 text-start">
        <h3 className="fw-bold fs-6 mb-1 text-dark">Imagen de fondo por fase</h3>
        <p className="text-muted small mb-3">
          Una sola imagen por fase, compartida por todas las entradas
          programadas con esa fase. Subir una nueva reemplaza la
          anterior — sin imagen, se usa el fondo degradado de siempre.
        </p>
        <div className="d-flex flex-column gap-3">
          {PHASES.map((p) => (
            <div key={p.value} className="d-flex align-items-center gap-3 border rounded-3 p-3 flex-wrap">
              <div style={{ minWidth: 150 }}>
                <PhaseBadge phase={p.value} />
              </div>
              <div
                className="gp-image-preview-container d-flex align-items-center justify-content-center rounded-2 flex-shrink-0"
                style={{ width: 120, height: 68 }}
              >
                {images[p.value] ? (
                  <img
                    src={getImageUrl(images[p.value], 200)}
                    alt=""
                    className="gp-image-preview"
                    style={{ maxWidth: "100%", maxHeight: "100%" }}
                  />
                ) : (
                  <span className="text-muted text-center" style={{ fontSize: 11 }}>
                    Sin imagen
                    <br />
                    (degradado)
                  </span>
                )}
              </div>
              <div className="flex-fill" style={{ minWidth: 220 }}>
                <UploadImage
                  label=""
                  onImageSelect={(file) => setPendingFiles((f) => ({ ...f, [p.value]: file }))}
                />
              </div>
              <div className="d-flex gap-2">
                <button
                  type="button"
                  className="btn btn-sm btn-admin-add"
                  onClick={() => handleSaveImage(p.value)}
                  disabled={!pendingFiles[p.value] || savingImage === p.value}
                >
                  <i className="bi bi-upload"></i> Guardar
                </button>
                {images[p.value] && (
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-danger"
                    onClick={() => handleRemoveImage(p.value)}
                    disabled={savingImage === p.value}
                  >
                    <i className="bi bi-trash"></i>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white p-4 rounded-3 shadow-sm text-start notifications-form">
        <h3 className="fw-bold fs-6 mb-3 text-dark">Programar un cambio de fase</h3>

        <div className="d-flex align-items-center gap-2 mb-3">
          <span className="text-dark small">Vista previa de la fase elegida:</span>
          <PhaseBadge phase={form.phase} />
        </div>

        <div className="gp-input-group-container">
          <div className="gp-input-group flex-column align-items-stretch">
            <span className="gp-input-label">Fase</span>
            <select
              className="form-select"
              value={form.phase}
              onChange={(e) => handlePhaseChange(e.target.value)}
            >
              {PHASES.map((p) => (
                <option key={p.value} value={p.value}>{p.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="d-flex gap-3 mt-3 flex-wrap">
          <div className="gp-input-group flex-column align-items-stretch flex-fill">
            <span className="gp-input-label">Desde</span>
            <input
              type="datetime-local"
              className="form-control"
              value={form.startsAt}
              onChange={(e) => setForm((f) => ({ ...f, startsAt: e.target.value }))}
            />
          </div>
          <div className="gp-input-group flex-column align-items-stretch flex-fill">
            <span className="gp-input-label">Hasta (opcional)</span>
            <input
              type="datetime-local"
              className="form-control"
              value={form.endsAt}
              onChange={(e) => setForm((f) => ({ ...f, endsAt: e.target.value }))}
            />
          </div>
        </div>

        <div className="gp-input-group-container mt-3">
          <div className="gp-input-group flex-column align-items-stretch">
            <span className="gp-input-label gp-textarea-label">
              Mensaje que ve la gente
            </span>
            <textarea
              value={form.message}
              onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
              className="form-control text-start bg-white m-0 gp-textarea-input"
              rows={3}
            />
          </div>
        </div>

        <div className="d-flex justify-content-center mt-4">
          <button
            type="button"
            className="btn-admin-add btn-admin-submit"
            onClick={handleAdd}
            disabled={saving}
          >
            <i className="bi bi-calendar-plus"></i> Programar
          </button>
        </div>
      </div>
    </div>
  );
}

export default SeasonPhaseTab;
