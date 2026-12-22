import { useEffect, useState } from "react";
import SettingsServices from "../../services/settings.services";
import { useAlert } from "../../context/AlertContext";
import { useDialog } from "../../context/DialogContext";
import { useLoader } from "../../context/LoaderContext";
import LoaderSpinner from "../LoaderSpinner";
import UploadImage from "../UploadImage";
import { getImageUrl } from "../../utils/cloudinary";

const PHASES = [
  { value: "pre", label: "Pre-temporada" },
  { value: "post", label: "Post-temporada" },
  { value: "vacaciones", label: "Vacaciones" },
];

const PHASE_LABEL = Object.fromEntries(PHASES.map((p) => [p.value, p.label]));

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

/**
 * Pedido: "la home y predicciones quedan sin banner cuando no hay
 * próxima carrera" + "estaría bueno poder decidir cuándo mostrar estos
 * banners... programado para X día y hora... y sumar hasta X día" —
 * en vez de un toggle único, una agenda de cambios de fase (cada uno
 * con su ventana `desde/hasta`), para dejar cargada de una vez toda la
 * secuencia de la temporada baja (post → vacaciones → pre). La fase
 * vigente la resuelve el backend solo (settings.services.js,
 * `computeEffectivePhase`) contra la hora actual — acá solo se
 * gestiona la agenda.
 */
function SeasonPhaseTab() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [currentPhase, setCurrentPhase] = useState({ phase: "none", message: "" });
  const [schedule, setSchedule] = useState([]);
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
        <h3 className="fw-bold fs-6 mb-3">Agenda programada</h3>
        {schedule.length === 0 ? (
          <p className="text-muted mb-0">Todavía no hay ningún cambio de fase programado.</p>
        ) : (
          <div className="d-flex flex-column gap-2">
            {schedule.map((entry) => (
              <div
                key={entry.id}
                className="d-flex justify-content-between align-items-center border rounded-3 p-3"
              >
                <div>
                  <strong>{PHASE_LABEL[entry.phase]}</strong>
                  <div className="text-muted small">
                    Desde {formatDateTime(entry.startsAt)} hasta {formatDateTime(entry.endsAt)}
                  </div>
                  <div className="small">{entry.message}</div>
                </div>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-danger"
                  onClick={() => handleRemove(entry)}
                  disabled={saving}
                >
                  <i className="bi bi-trash"></i>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-white p-4 rounded-3 shadow-sm mb-4 text-start">
        <h3 className="fw-bold fs-6 mb-3">Imagen de fondo por fase</h3>
        <p className="text-muted small mb-3">
          Una sola imagen por fase, compartida por todas las entradas
          programadas con esa fase. Subir una nueva reemplaza la
          anterior — sin imagen, se usa el fondo degradado de siempre.
        </p>
        <div className="d-flex flex-column gap-3">
          {PHASES.map((p) => (
            <div key={p.value} className="d-flex align-items-center gap-3 border rounded-3 p-3 flex-wrap">
              <div style={{ minWidth: 120 }}>
                <strong>{p.label}</strong>
                {images[p.value] && (
                  <img
                    src={getImageUrl(images[p.value], 200)}
                    alt=""
                    className="d-block mt-2 rounded-2"
                    style={{ width: 120, height: 68, objectFit: "cover" }}
                  />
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
        <h3 className="fw-bold fs-6 mb-3">Programar un cambio de fase</h3>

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
