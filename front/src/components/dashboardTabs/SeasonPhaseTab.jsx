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

function formatDateTime(value) {
  if (!value) return "—";
  return new Date(value).toLocaleString("es-AR", { dateStyle: "medium", timeStyle: "short" });
}

function formatEndDateTime(value) {
  if (!value) return "sin fecha de fin (sigue hasta el próximo cambio)";
  return formatDateTime(value);
}

// `datetime-local` espera "YYYY-MM-DDTHH:mm" en hora LOCAL del
// navegador (sin offset) — mismo criterio que usa el form al guardar
// (`new Date(valor)` interpreta esa cadena como hora local), para que
// precargar una fecha ya guardada y volver a guardarla sin tocarla dé
// exactamente el mismo instante.
function toDatetimeLocalValue(value) {
  if (!value) return "";
  const d = new Date(value);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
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
 * próxima carrera" + "agregar lo de subir imagen por fase" — banners
 * de fallback (pre/post/vacaciones) cuando no hay próxima carrera
 * cargada, con una imagen de fondo fija por fase.
 *
 * Pedido después: "me gustaría que se vean las 3 fases en agenda
 * programada... y que al presionar editar se vea para modificar
 * todos los datos, y no tener el formulario por abajo" — en vez de
 * una agenda libre de N entradas (con un form de "agregar" siempre
 * visible al final), 3 bloques FIJOS (uno por fase), cada uno con a
 * lo sumo una ventana `{ message, startsAt, endsAt }` o sin programar.
 * "Editar" abre el formulario inline en esa misma tarjeta — no hay
 * form aparte. La imagen por fase queda en su propio contenedor,
 * separado, tal como se pidió.
 */
function SeasonPhaseTab() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [currentPhase, setCurrentPhase] = useState({ phase: "none", message: "", image: null });
  const [phasesConfig, setPhasesConfig] = useState({ pre: null, post: null, vacaciones: null });
  const [images, setImages] = useState({ pre: null, post: null, vacaciones: null });
  const [pendingFiles, setPendingFiles] = useState({});
  const [savingImage, setSavingImage] = useState(null);
  const [editingPhase, setEditingPhase] = useState(null);
  const [editForm, setEditForm] = useState({ message: "", startsAt: "", endsAt: "" });
  const { showAlert } = useAlert();
  const { confirmDialog } = useDialog();
  const { showLoader, hideLoader } = useLoader();

  const loadAll = () => {
    return Promise.all([
      SettingsServices.getSeasonPhase(),
      SettingsServices.getSeasonPhasesConfig(),
      SettingsServices.getSeasonPhaseImages(),
    ]).then(([phaseStatus, phasesResponse, imagesResponse]) => {
      setCurrentPhase(phaseStatus);
      setPhasesConfig(phasesResponse.phases || { pre: null, post: null, vacaciones: null });
      setImages(imagesResponse.images || { pre: null, post: null, vacaciones: null });
    });
  };

  useEffect(() => {
    loadAll()
      .catch((err) => {
        console.error(err);
        showAlert("No se pudo cargar la configuración de fases de temporada.", "danger", true);
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openEdit = (phase) => {
    const existing = phasesConfig[phase];
    setEditForm({
      message: existing?.message || DEFAULT_MESSAGES[phase],
      startsAt: toDatetimeLocalValue(existing?.startsAt),
      endsAt: toDatetimeLocalValue(existing?.endsAt),
    });
    setEditingPhase(phase);
  };

  const cancelEdit = () => {
    setEditingPhase(null);
    setEditForm({ message: "", startsAt: "", endsAt: "" });
  };

  const handleSaveEdit = async (phase) => {
    if (!editForm.startsAt) {
      showAlert("Elegí una fecha y hora de inicio.", "danger", true);
      return;
    }

    setSaving(true);
    showLoader("Guardando...");
    try {
      await SettingsServices.setSeasonPhaseConfig(phase, {
        message: editForm.message,
        startsAt: new Date(editForm.startsAt).toISOString(),
        endsAt: editForm.endsAt ? new Date(editForm.endsAt).toISOString() : null,
      });
      await loadAll();
      cancelEdit();
      showAlert("Fase actualizada.", "success");
    } catch (err) {
      console.error(err);
      showAlert(err.message || "No se pudo guardar la fase.", "danger", true);
    } finally {
      setSaving(false);
      hideLoader();
    }
  };

  const handleClear = async (phase) => {
    const confirmed = await confirmDialog({
      title: "¿Dejar esta fase sin programar?",
      message: (
        <span>
          <strong>{PHASE_LABEL[phase]}</strong> deja de tener fecha
          programada — si estaba vigente, el banner correspondiente
          desaparece.
        </span>
      ),
      confirmText: "Quitar",
      cancelText: "Cancelar",
      confirmVariant: "danger",
    });
    if (!confirmed) return;

    setSaving(true);
    showLoader("Quitando...");
    try {
      await SettingsServices.clearSeasonPhaseConfig(phase);
      await loadAll();
      if (editingPhase === phase) cancelEdit();
      showAlert("Fase sin programar.", "success");
    } catch (err) {
      console.error(err);
      showAlert("No se pudo quitar la programación de la fase.", "danger", true);
    } finally {
      setSaving(false);
      hideLoader();
    }
  };

  // Pedido: "agregar lo de subir imagen por fase, que siempre se
  // utilice la misma... cuando vuelva a subir se reemplace nada más,
  // para no subir infinitas" — UNA imagen por fase, el backend
  // (resolveImage) borra la anterior de Cloudinary antes de subir la
  // nueva.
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
          páginas queda vacío. Programá acá, por fase, qué cartel
          mostrar y durante qué fechas.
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
          Las 3 fases, siempre visibles. La que está vigente ahora
          mismo (calculado con la hora del servidor) lleva la etiqueta
          "VIGENTE AHORA".
        </p>
        <div className="d-flex flex-column gap-3">
          {PHASES.map((p) => {
            const config = phasesConfig[p.value];
            const isActive = currentPhase.phase === p.value;
            const isEditing = editingPhase === p.value;

            return (
              <div
                key={p.value}
                className={`border rounded-3 p-3 ${isActive ? "border-success border-2" : ""}`}
              >
                <div className="d-flex justify-content-between align-items-start flex-wrap gap-2">
                  <div className="d-flex align-items-center gap-2 flex-wrap">
                    <PhaseBadge phase={p.value} />
                    {isActive && <span className="badge bg-success">VIGENTE AHORA</span>}
                  </div>
                  {!isEditing && (
                    <div className="d-flex gap-2">
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-primary"
                        onClick={() => openEdit(p.value)}
                        disabled={saving}
                      >
                        <i className="bi bi-pencil"></i> {config ? "Editar" : "Programar"}
                      </button>
                      {config && (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger"
                          onClick={() => handleClear(p.value)}
                          disabled={saving}
                        >
                          <i className="bi bi-trash"></i>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {isEditing ? (
                  <div className="mt-3">
                    <div className="d-flex gap-3 flex-wrap">
                      <div className="gp-input-group flex-column align-items-stretch flex-fill">
                        <span className="gp-input-label">Desde</span>
                        <input
                          type="datetime-local"
                          className="form-control"
                          value={editForm.startsAt}
                          onChange={(e) => setEditForm((f) => ({ ...f, startsAt: e.target.value }))}
                        />
                      </div>
                      <div className="gp-input-group flex-column align-items-stretch flex-fill">
                        <span className="gp-input-label">Hasta (opcional)</span>
                        <input
                          type="datetime-local"
                          className="form-control"
                          value={editForm.endsAt}
                          onChange={(e) => setEditForm((f) => ({ ...f, endsAt: e.target.value }))}
                        />
                      </div>
                    </div>

                    <div className="gp-input-group-container mt-3">
                      <div className="gp-input-group flex-column align-items-stretch">
                        <span className="gp-input-label gp-textarea-label">
                          Mensaje que ve la gente
                        </span>
                        <textarea
                          value={editForm.message}
                          onChange={(e) => setEditForm((f) => ({ ...f, message: e.target.value }))}
                          className="form-control text-start bg-white m-0 gp-textarea-input"
                          rows={3}
                        />
                      </div>
                    </div>

                    <div className="d-flex gap-2 justify-content-end mt-3">
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-secondary"
                        onClick={cancelEdit}
                        disabled={saving}
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        className="btn-admin-add"
                        onClick={() => handleSaveEdit(p.value)}
                        disabled={saving}
                      >
                        <i className="bi bi-check-lg"></i> Guardar
                      </button>
                    </div>
                  </div>
                ) : config ? (
                  <div className="mt-2">
                    <div className="text-muted small">
                      Desde {formatDateTime(config.startsAt)} hasta {formatEndDateTime(config.endsAt)}
                    </div>
                    {config.message && <div className="small text-dark mt-1">{config.message}</div>}
                  </div>
                ) : (
                  <p className="text-muted small mt-2 mb-0">
                    Sin programar — no se va a mostrar este banner.
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="bg-white p-4 rounded-3 shadow-sm text-start">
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
    </div>
  );
}

export default SeasonPhaseTab;
