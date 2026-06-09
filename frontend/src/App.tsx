import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./hooks/useAuth";
import Layout from "./components/Layout";
import LoginPage from "./pages/LoginPage";
import DashboardPage from "./pages/DashboardPage";
import CluesPage from "./pages/CluesPage";
import ScanTasksPage from "./pages/ScanTasksPage";
import AssetsPage from "./pages/AssetsPage";
import AlertsPage from "./pages/AlertsPage";
import MonitorPage from "./pages/MonitorPage";
import ChangesPage from "./pages/ChangesPage";
import RisksPage from "./pages/RisksPage";
import TicketsPage from "./pages/TicketsPage";
import AttackPathsPage from "./pages/AttackPathsPage";

const App = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<Layout />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/clues" element={<CluesPage />} />
            <Route path="/scans" element={<ScanTasksPage />} />
            <Route path="/assets" element={<AssetsPage />} />
            <Route path="/alerts" element={<AlertsPage />} />
            <Route path="/monitor" element={<MonitorPage />} />
            <Route path="/changes" element={<ChangesPage />} />
            <Route path="/risks" element={<RisksPage />} />
            <Route path="/tickets" element={<TicketsPage />} />
            <Route path="/attack-paths" element={<AttackPathsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
