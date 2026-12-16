import { useEffect, useState } from "react";
import SettingsServices from "../../services/settings.services";
import { useAlert } from "../../context/AlertContext";
import { useDialog } from "../../context/DialogContext";
import { useLoader } from "../../context/LoaderContext";
import LoaderSpinner from "../LoaderSpinner";

const DEFAULT_MESSAGE = "Estamos preparando todo para la siguiente temporada. ¡Volvemos pronto!";

/**
 * Pedido: "quiero poner como en un standby la página mientras arreglamos
 * cosas... que no deje loguearse a nadie salvo a los admin, y que
 * tampoco se manden notificaciones". Panel para activar/desactivar el
 * modo mantenimiento (back/services/settings.services.js) sin deploy.
 * Al activarlo, el backend (updateMaintenanceMode) ya se encarga de
 * cerrarle la sesión a todo usuario conectado que no sea admin — acá
 * solo se muestra cuántas se cerraron, con la respuesta del endpoint.
 */
function MaintenanceTab() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [message, setMessage] = useState(DEFAULT_MESSAGE);
  const { showAlert } = useAlert();
  const { confirmDialog } = useDialog();
  const { showLoader, hideLoader } = useLoader();

  useEffect(() => {
    SettingsServices.getMaintenanceMode()
      .then((status) => {
        setEnabled(status.enabled);
        setMessage(status.message || DEFAULT_MESSAGE);
      })
      .catch((err) => {
        console.error(err);
        showAlert("No se pudo cargar el estado del modo mantenimiento.", "danger", true);
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleActivate = async () => {
    const confirmed = await confirmDialog({
      title: "¿Activar modo mantenimiento?",
      message: (
        <span>
          Esto va a cerrar la sesión de todos los usuarios no
          administradores conectados y va a bloquear nuevos inicios de
          sesión — salvo los de administradores, que siguen con acceso
          normal. Tampoco se va a enviar ninguna notificación push
          mientras esté activo.
        </span>
      ),
      confirmText: "Activar",
      cancelText: "Cancelar",
      confirmVariant: "danger",
    });
    if (!confirmed) return;

    setSaving(true);
    showLoader("Activando...");
    try {
      const response = await SettingsServices.updateMaintenanceMode(true, message);
      setEnabled(true);
      showAlert(response.message, "success");
    } catch (err) {
      console.error(err);
      showAlert("❌ Error al activar el modo mantenimiento.", "danger", true);
    } finally {
      setSaving(false);
      hideLoader();
    }
  };

  const handleDeactivate = async () => {
    setSaving(true);
    showLoader("Desactivando...");
    try {
      const response = await SettingsServices.updateMaintenanceMode(false, message);
      setEnabled(false);
      showAlert(response.message, "success");
    } catch (err) {
      console.error(err);
      showAlert("❌ Error al desactivar el modo mantenimiento.", "danger", true);
    } finally {
      setSaving(false);
      hideLoader();
    }
  };

  if (loading) return <LoaderSpinner />;

  return (
    <div className="mt-4">
      <div className="bg-white p-4 rounded-3 shadow-sm mb-4 text-start">
        <h2 className="m-0 fw-bold pb-3 border-bottom admin-tab-title">
          Modo mantenimiento{" "}
          <span className={`badge ${enabled ? "bg-danger" : "bg-secondary"} ms-2`}>
            {enabled ? "ACTIVO" : "INACTIVO"}
          </span>
        </h2>
        <p className="mt-3 mb-0 admin-tab-subtitle">
          Pone el sitio en pausa para los usuarios: muestran una pantalla
          de "volvemos pronto", no pueden loguearse, y si ya estaban
          logueados se les cierra la sesión. Los administradores siguen
          con acceso normal completo. También corta el envío de
          notificaciones push mientras esté activo.
        </p>
      </div>

      <div className="text-start notifications-form">
        <div className="gp-input-group-container">
          <div className="gp-input-group flex-column align-items-stretch">
            <span className="gp-input-label gp-textarea-label">
              Mensaje que ve la gente
            </span>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="form-control text-start bg-white m-0 gp-textarea-input"
              rows={3}
            />
          </div>
        </div>

        <div className="d-flex justify-content-center mt-4">
          {enabled ? (
            <button
              type="button"
              className="btn-admin-add btn-admin-submit"
              onClick={handleDeactivate}
              disabled={saving}
            >
              <i className="bi bi-play-fill"></i> Desactivar modo mantenimiento
            </button>
          ) : (
            <button
              type="button"
              className="btn-admin-add btn-admin-submit"
              onClick={handleActivate}
              disabled={saving}
            >
              <i className="bi bi-cone-striped"></i> Activar modo mantenimiento
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default MaintenanceTab;
