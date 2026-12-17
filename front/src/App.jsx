import Nav from "./components/Nav";
import LoaderCar from "./components/LoaderCar";
import Footer from "./components/Footer";
import ProtectedRoute from "./components/ProtectedRoute";
import AuthListener from "./components/AuthListener";
import { NotificationsProvider } from "./context/NotificationsContext";
// Pages
import Register from "./pages/Register";
import Login from "./pages/Login";
import Home from "./pages/Home";
import Profile from "./pages/Profile";
import Drivers from "./pages/Drivers";
import Predictions from "./pages/Predictions";
import PredictionHistory from "./pages/PredictionHistory";
import Calendar from "./pages/Calendar";
import Circuits from "./pages/Circuits";
import CircuitDetail from "./pages/CircuitDetail";
import Teams from "./pages/Teams";
import TeamDetail from "./pages/TeamDetail";
import Ranking from "./pages/Ranking";
import Standings from "./pages/Standings";
import NextRaceCTA from "./components/NextRaceCTA";
import GpHeroBanner from "./components/GpHeroBanner";
// Admin pages
import Dashboard from "./pages/admin/Dashboard";
import TeamCreate from "./pages/admin/team/TeamCreate";
import TeamEdit from "./pages/admin/team/TeamEdit";
import DriverCreate from "./pages/admin/driver/DriverCreate";
import DriverEdit from "./pages/admin/driver/DriverEdit";
import CircuitCreate from "./pages/admin/circuit/CircuitCreate";
import CircuitEdit from "./pages/admin/circuit/CircuitEdit";
import RaceCreate from "./pages/admin/race/RaceCreate";
import RaceEdit from "./pages/admin/race/RaceEdit";
import ResetPassword from "./pages/ResetPassword";
import ForgotPassword from "./pages/ForgotPassword";
import InformationPage from "./pages/InformationPage";
import Glossary from "./components/Glossary";
import Privacy from "./pages/Privacy";
import Terms from "./pages/Terms";
import NotFound from "./pages/NotFound";
import Standby from "./pages/Standby";

// Data
import howToPlayData from "./data/howToPlay.json";
import f1TVData from "./data/f1TV.json";
import beginnersData from "./data/beginners.json";
import advancedData from "./data/advanced.json";

import { connectSocket, disconnectSocket } from "./socket";
import { useLoader } from "./context/LoaderContext";
import { useAlert } from "./context/AlertContext";
import { Routes, Route, useNavigate, Navigate, useLocation } from "react-router-dom";
import { useState, useEffect } from "react";

import FloatingAlert from "./components/FloatingAlert";

import UsersServices from "./services/users.services.js";
import SettingsServices from "./services/settings.services.js";
import { requestNotificationPermission, onForegroundMessage, removeTokenFromBackend } from "./services/pushNotifications.services.js";


function App() {

  const navigate = useNavigate();
  const location = useLocation();
  const [userId, setUserId] = useState(null);
  const [estaAutenticado, setAutenticado] = useState(false);
  const [esAdmin, setAdmin] = useState(false);
  const [cargando, setCargando] = useState(true);
  // Pedido: modo mantenimiento de temporada baja. null = todavía no se
  // sabe (evita un flash de contenido real antes de poder decidir).
  const [maintenanceMode, setMaintenanceMode] = useState(null);
  const { showAlert, closeAlert, alert } = useAlert();
  const { loading } = useLoader();

  const isHome = location.pathname === "/";
  const isPredictions = location.pathname === "/predictions";
  // Pedido: modo mantenimiento de temporada baja — todo visitante que no
  // sea admin ve solo /login + la pantalla de Standby en cualquier otra
  // ruta, sin banner/Glossary (seguirían mostrando datos reales).
  const showStandby = !!maintenanceMode?.enabled && !esAdmin;

  useEffect(() => {
    const initAuth = async () => {
      // Se pide primero e incondicional (antes del chequeo de token de
      // abajo): tiene que resolverse también para visitantes anónimos, y
      // ANTES de que cargando pase a false en cualquier rama — si no, hay
      // un instante de contenido real antes de redirigir a Standby.
      const status = await SettingsServices.getMaintenanceMode().catch(() => ({ enabled: false }));
      setMaintenanceMode(status);

      const token = localStorage.getItem("auth-token");

      if (!token) {
        setCargando(false);
        return;
      }

      try {
        const perfil = await UsersServices.getUserProfile();

        setAutenticado(true);
        setUserId(perfil._id);
        connectSocket(perfil._id);

        if (perfil.rol === "admin") {
          setAdmin(true);
        }

        requestNotificationPermission(perfil._id);
        onForegroundMessage(navigate);

      } catch (error) {
        console.error("Error al restaurar sesión:", error);
        localStorage.clear();
      } finally {
        setCargando(false);
      }
    };

    initAuth();
  }, []);

  useEffect(() => {
    if (!userId) {
      disconnectSocket();
      return;
    }

    const socket = connectSocket(userId);
    socket.on("auth:force-logout", (data) => {
      console.log("⚠️ Sesión invalidada por el administrador.");
      // Si el kick fue por modo mantenimiento, se actualiza el estado ACÁ
      // (antes de onLogout) para que el render siguiente ya muestre el
      // árbol de rutas restringido, sin esperar un segundo fetch.
      if (data?.reason === "maintenance") {
        setMaintenanceMode({ enabled: true, message: data.message });
      }
      onLogout();
    });

    return () => {
      socket.off("auth:force-logout");
      disconnectSocket();
    };
  }, [userId]);

  function onLogin(user, token, redirectTo = '/') {
    setAutenticado(true);
    setUserId(user._id);

    if (user.rol === 'admin') {
      setAdmin(true);
    }

    requestNotificationPermission(user._id);
    onForegroundMessage(navigate);

    localStorage.setItem('auth-token', token);

    navigate(redirectTo);
  }



  async function onLogout() {

    removeTokenFromBackend().catch(err => console.error("Error al remover token:", err));

    setAutenticado(false);
    setUserId(null);
    setAdmin(false);

    localStorage.clear();

    showAlert("Te esperamos para tu próxima visita!", "success", false);
    navigate("/login", { replace: true });
  }

  return (
    <div className="app-wrapper">
      <NotificationsProvider userId={estaAutenticado ? userId : null}>
        <AuthListener />
        <Nav onLogout={onLogout} autenticado={estaAutenticado} esAdmin={esAdmin} minimal={showStandby}></Nav>
        <FloatingAlert
          show={alert?.show}
          message={alert?.message}
          type={alert?.type}
          position="top-center"
          autoClose={null}
          onClose={closeAlert}
        />
        {/* Banner con foto de fondo por GP — en Home y en Predicciones
            (diseñado y probado en el laboratorio, ver rules/features/
            banner-proxima-carrera-con-foto.md). En el resto de páginas
            sigue NextRaceCTA sin cambios. userId (ya resuelto acá por el
            auth) para que GpHeroBanner sepa si el usuario ya predijo esta
            carrera, sin pedir el perfil de nuevo.
            Con el modo mantenimiento activo para un no-admin, el banner
            no se muestra — seguiría pidiendo/mostrando datos reales de
            la próxima carrera por encima de la pantalla de Standby. */}
        {!showStandby && (isHome ? (
          <GpHeroBanner />
        ) : isPredictions ? (
          <GpHeroBanner variant="predictions" userId={userId} />
        ) : (
          <NextRaceCTA />
        ))}
        {estaAutenticado && !showStandby && <Glossary />}
        <main className={`main-content ${(isHome || isPredictions) ? 'hero-banner-content' : ''} ${(loading || cargando) ? 'is-loading' : ''}`}>
          {(loading || cargando) && <LoaderCar message={cargando ? "Iniciando..." : "Cargando..."} />}
          {!cargando && (showStandby ? (
            <Routes>
              <Route path="/login" element={<Login onLogin={onLogin} />} />
              <Route path="*" element={<Standby message={maintenanceMode.message} />} />
            </Routes>
          ) : (
            <Routes>
              <Route path="/register" element={<Register />} />
              <Route path="/login" element={<Login onLogin={onLogin} />} />
              <Route path="/" element={<Home />} />

              <Route path="/profile" element={<ProtectedRoute isAuthenticated={estaAutenticado} isAdmin={esAdmin}><Profile /></ProtectedRoute>} />
              <Route path="/predictions" element={<ProtectedRoute isAuthenticated={estaAutenticado} isAdmin={esAdmin}><Predictions /></ProtectedRoute>} />
              <Route path="/prediction" element={<Navigate to="/predictions" replace />} />
              <Route path="/prediction-history" element={<ProtectedRoute isAuthenticated={estaAutenticado} isAdmin={esAdmin}><PredictionHistory /></ProtectedRoute>} />
              <Route path="/prediction-history/:userId" element={<ProtectedRoute isAuthenticated={estaAutenticado} isAdmin={esAdmin}><PredictionHistory /></ProtectedRoute>} />


              <Route path="/admin/dashboard" element={<ProtectedRoute isAuthenticated={estaAutenticado} isAdmin={esAdmin} adminOnly><Dashboard /></ProtectedRoute>} />
              <Route path="/team/create" element={<ProtectedRoute isAuthenticated={estaAutenticado} isAdmin={esAdmin} adminOnly><TeamCreate /></ProtectedRoute>} />
              <Route path="/team/:id/edit" element={<ProtectedRoute isAuthenticated={estaAutenticado} isAdmin={esAdmin} adminOnly><TeamEdit /></ProtectedRoute>} />
              <Route path="/driver/create" element={<ProtectedRoute isAuthenticated={estaAutenticado} isAdmin={esAdmin} adminOnly><DriverCreate /></ProtectedRoute>} />
              <Route path="/driver/:id/edit" element={<ProtectedRoute isAuthenticated={estaAutenticado} isAdmin={esAdmin} adminOnly><DriverEdit /></ProtectedRoute>} />
              <Route path="/circuit/create" element={<ProtectedRoute isAuthenticated={estaAutenticado} isAdmin={esAdmin} adminOnly><CircuitCreate /></ProtectedRoute>} />
              <Route path="/circuit/:id/edit" element={<ProtectedRoute isAuthenticated={estaAutenticado} isAdmin={esAdmin} adminOnly><CircuitEdit /></ProtectedRoute>} />
              <Route path="/race/create" element={<ProtectedRoute isAuthenticated={estaAutenticado} isAdmin={esAdmin} adminOnly><RaceCreate action="create" /></ProtectedRoute>} />
              <Route path="/race/:id/edit/:year" element={<ProtectedRoute isAuthenticated={estaAutenticado} isAdmin={esAdmin} adminOnly><RaceEdit action="edit" /></ProtectedRoute>} />


              <Route path="/drivers" element={<Drivers />} />
              <Route path="/calendar" element={<Calendar />} />
              <Route path="/circuits" element={<Circuits />} />
              <Route path="/circuits/:id" element={<CircuitDetail />} />
              <Route path="/teams" element={<Teams />} />
              <Route path="/teams/:id" element={<TeamDetail />} />
              <Route path="/standings" element={<Standings />} />
              <Route path="/ranking" element={<Ranking />} />

              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/how-to-play" element={
                <InformationPage
                  data={howToPlayData}
                  eyebrow="Tutoriales"
                  title="CÓMO JUGAR"
                  subtitle="Aprende las reglas y estrategias para dominar GRANDPICK"
                />
              } />
              <Route path="/f1-tv" element={
                <InformationPage
                  data={f1TVData}
                  eyebrow="Tutoriales"
                  title="F1 TV"
                  subtitle="Entiende todos los gráficos y datos de la transmisión oficial"
                />
              } />
              <Route path="/f1-guide" element={
                <InformationPage
                  modes={[
                    { id: 'beginner', label: 'Principiante', data: beginnersData },
                    { id: 'advanced', label: 'Avanzado', data: advancedData }
                  ]}
                  eyebrow="Siempre hay algo nuevo por aprender"
                  title="GUÍA DE F1"
                  subtitle="¿Arrancás desde boxes o ya venís con experiencia en pista? Acá encontrás todo lo que necesitás"
                />
              } />
              <Route path="/privacidad" element={<Privacy />} />
              <Route path="/terminos" element={<Terms />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          ))}
        </main>
        <Footer></Footer>
      </NotificationsProvider>
    </div>
  )
}

export default App
