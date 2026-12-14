import { AppProvider } from './context/AppContext';
import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import DashboardLayout from './layouts/DashboardLayout';
import { useAuth } from './context/AuthContext';
import { ErrorState, PageSkeleton } from './components/Feedback';
import { apiOrigin } from './services/api';
import ErrorBoundary from './components/ErrorBoundary';

const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const AirQuality = lazy(() => import('./pages/AirQuality'));
const WaterQuality = lazy(() => import('./pages/WaterQuality'));
const TemperatureHumidity = lazy(() => import('./pages/TemperatureHumidity'));
const NoiseMonitoring = lazy(() => import('./pages/NoiseMonitoring'));
const Locations = lazy(() => import('./pages/Locations'));
const Alerts = lazy(() => import('./pages/Alerts'));
const Reports = lazy(() => import('./pages/Reports'));
const Settings = lazy(() => import('./pages/Settings'));
const NotFound = lazy(() => import('./pages/NotFound'));

function RequireAuth({ children }) {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search + location.hash }} />;
  return <AppProvider key={user.id} userId={user.id}>{children}</AppProvider>;
}

function GuestOnly({ children }) {
  const { user } = useAuth();
  if (user) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  if (!apiOrigin) {
    return <ErrorState title="Verdance API configuration required"
      description="Set VITE_API_URL to the HTTPS API address ending in /api and rebuild the frontend." />;
  }
  return (
    <ErrorBoundary>
      <Suspense fallback={<PageSkeleton full />}>
        <Routes>
          <Route path="/login" element={<GuestOnly><Login /></GuestOnly>} />
          <Route path="/register" element={<GuestOnly><Register /></GuestOnly>} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route
            element={
              <RequireAuth>
                <DashboardLayout />
              </RequireAuth>
            }
          >
            <Route index element={<Dashboard />} />
            <Route path="air-quality" element={<AirQuality />} />
            <Route path="water-quality" element={<WaterQuality />} />
            <Route path="temperature-humidity" element={<TemperatureHumidity />} />
            <Route path="noise" element={<NoiseMonitoring />} />
            <Route path="locations" element={<Locations />} />
            <Route path="locations/:stationId" element={<Locations />} />
            <Route path="alerts" element={<Alerts />} />
            <Route path="reports" element={<Reports />} />
            <Route path="settings" element={<Settings />} />
            <Route path="settings/:tab" element={<Settings />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}
