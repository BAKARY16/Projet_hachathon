import React from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useAuth } from "./state/auth";
import Layout from "./components/Layout";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import ProducerOverview from "./pages/producer/Overview";
import DeclareLot from "./pages/producer/DeclareLot";
import MyLots from "./pages/producer/MyLots";
import Diagnostics from "./pages/producer/Diagnostics";
import { CollectorOverview, MissionsMap, MyMissions } from "./pages/collector/Missions";
import { Arrivals, Capacities, Valorization, ValorizerOverview, ValorizerProposals } from "./pages/valorizer/Valorizer";
import { Actors, AdminLots, AdminMissions, ControlCenter, Impact, NationalMap, Reviews, Settings, Transactions } from "./pages/admin/Admin";
import WalletPage from "./pages/shared/Wallet";
import ProfilePage from "./pages/shared/Profile";
import type { Role } from "./lib/types";

/** Redirige vers la page d'accueil du rôle courant. */
function RoleHome() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={user.role === "PLATFORM_ADMIN" || user.role === "AUTHORITY" ? "/app/control" : "/app/overview"} replace />;
}

/** Garde d'authentification + de rôle. */
function Guard({ roles, children }: { roles?: Role[]; children: React.ReactNode }) {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;
  if (roles && !roles.includes(user.role)) return <RoleHome />;
  return <>{children}</>;
}

/** La vue d'ensemble dépend du rôle connecté. */
function Overview() {
  const { user } = useAuth();
  switch (user?.role) {
    case "PRODUCER": return <ProducerOverview />;
    case "COLLECTOR": return <CollectorOverview />;
    case "VALORIZER": return <ValorizerOverview />;
    default: return <RoleHome />;
  }
}

const ADMIN: Role[] = ["PLATFORM_ADMIN", "AUTHORITY"];

export default function App() {
  const { user } = useAuth();
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={user ? <RoleHome /> : <Landing />} />
        <Route path="/login" element={user ? <RoleHome /> : <Login />} />
        <Route path="/app" element={<Guard><Layout /></Guard>}>
          <Route index element={<RoleHome />} />
          <Route path="overview" element={<Overview />} />
          {/* Producteur */}
          <Route path="declare" element={<Guard roles={["PRODUCER", "PLATFORM_ADMIN"]}><DeclareLot /></Guard>} />
          <Route path="lots" element={<Guard roles={["PRODUCER"]}><MyLots /></Guard>} />
          <Route path="diagnostics" element={<Guard roles={["PRODUCER"]}><Diagnostics /></Guard>} />
          {/* Collecteur */}
          <Route path="missions-map" element={<Guard roles={["COLLECTOR"]}><MissionsMap /></Guard>} />
          <Route path="missions" element={<Guard roles={["COLLECTOR"]}><MyMissions /></Guard>} />
          <Route path="history" element={<Guard roles={["COLLECTOR"]}><MyMissions history /></Guard>} />
          {/* Valorisateur */}
          <Route path="proposals" element={<Guard roles={["VALORIZER"]}><ValorizerProposals /></Guard>} />
          <Route path="arrivals" element={<Guard roles={["VALORIZER"]}><Arrivals /></Guard>} />
          <Route path="capacities" element={<Guard roles={["VALORIZER"]}><Capacities /></Guard>} />
          <Route path="valorization" element={<Guard roles={["VALORIZER"]}><Valorization /></Guard>} />
          {/* Administration / Autorité */}
          <Route path="control" element={<Guard roles={ADMIN}><ControlCenter /></Guard>} />
          <Route path="map" element={<Guard roles={ADMIN}><NationalMap /></Guard>} />
          <Route path="admin-lots" element={<Guard roles={ADMIN}><AdminLots /></Guard>} />
          <Route path="admin-missions" element={<Guard roles={ADMIN}><AdminMissions /></Guard>} />
          <Route path="actors" element={<Guard roles={ADMIN}><Actors /></Guard>} />
          <Route path="reviews" element={<Guard roles={["PLATFORM_ADMIN"]}><Reviews /></Guard>} />
          <Route path="transactions" element={<Guard roles={ADMIN}><Transactions /></Guard>} />
          <Route path="impact" element={<Guard roles={ADMIN}><Impact /></Guard>} />
          <Route path="settings" element={<Guard roles={["PLATFORM_ADMIN"]}><Settings /></Guard>} />
          {/* Partagé */}
          <Route path="wallet" element={<WalletPage />} />
          <Route path="profile" element={<ProfilePage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
