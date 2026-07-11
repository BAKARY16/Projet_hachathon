import React, { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Activity, Bell, BrainCircuit, Factory, Landmark, Leaf, LogOut, Map, MapPin,
  Menu, Package, PackagePlus, Recycle, Route, Settings, Truck, Users, Wallet, History,
} from "lucide-react";
import { useAuth } from "../state/auth";
import { api } from "../lib/api";
import { fmtDateTime, initials, ROLE_LABEL } from "../lib/format";
import type { Notif, Role } from "../lib/types";

type NavItem = { label: string; path: string; icon: React.ComponentType<{ size?: number }> };

export const NAV: Record<Role, NavItem[]> = {
  PRODUCER: [
    { label: "Vue d'ensemble", path: "/app/overview", icon: Activity },
    { label: "Déclarer un lot", path: "/app/declare", icon: PackagePlus },
    { label: "Mes lots", path: "/app/lots", icon: Package },
    { label: "Diagnostics IA", path: "/app/diagnostics", icon: BrainCircuit },
    { label: "Portefeuille", path: "/app/wallet", icon: Wallet },
    { label: "Profil", path: "/app/profile", icon: Users },
  ],
  COLLECTOR: [
    { label: "Vue d'ensemble", path: "/app/overview", icon: Activity },
    { label: "Carte des missions", path: "/app/missions-map", icon: Map },
    { label: "Mes missions", path: "/app/missions", icon: Truck },
    { label: "Historique", path: "/app/history", icon: History },
    { label: "Portefeuille", path: "/app/wallet", icon: Wallet },
    { label: "Profil", path: "/app/profile", icon: Users },
  ],
  VALORIZER: [
    { label: "Vue d'ensemble", path: "/app/overview", icon: Activity },
    { label: "Lots proposés", path: "/app/proposals", icon: Package },
    { label: "Arrivages", path: "/app/arrivals", icon: Truck },
    { label: "Mes capacités", path: "/app/capacities", icon: Factory },
    { label: "Valorisation", path: "/app/valorization", icon: Recycle },
    { label: "Portefeuille", path: "/app/wallet", icon: Wallet },
    { label: "Profil", path: "/app/profile", icon: Users },
  ],
  PLATFORM_ADMIN: [
    { label: "Centre de contrôle", path: "/app/control", icon: Activity },
    { label: "Carte nationale", path: "/app/map", icon: Map },
    { label: "Lots", path: "/app/admin-lots", icon: Package },
    { label: "Missions", path: "/app/admin-missions", icon: Route },
    { label: "Acteurs", path: "/app/actors", icon: Users },
    { label: "Validation IA", path: "/app/reviews", icon: BrainCircuit },
    { label: "Transactions", path: "/app/transactions", icon: Wallet },
    { label: "Impact & Prévisions", path: "/app/impact", icon: Leaf },
    { label: "Paramètres", path: "/app/settings", icon: Settings },
  ],
  AUTHORITY: [
    { label: "Centre de contrôle", path: "/app/control", icon: Activity },
    { label: "Carte nationale", path: "/app/map", icon: Map },
    { label: "Lots", path: "/app/admin-lots", icon: Package },
    { label: "Impact & Prévisions", path: "/app/impact", icon: Landmark },
  ],
};

function NotificationBell() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const { data: notifs = [] } = useQuery<Notif[]>({
    queryKey: ["notifications"],
    queryFn: () => api.get("/notifications"),
    refetchInterval: 15_000, // rafraîchissement léger en quasi temps réel
  });
  const unread = notifs.filter((n) => !n.read).length;
  const readAll = useMutation({
    mutationFn: () => api.post("/notifications/read-all"),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
  });
  useEffect(() => {
    const close = (e: MouseEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  return (
    <div className="bell" ref={box}>
      <button className="icon-btn" onClick={() => setOpen(!open)} aria-label="Notifications">
        <Bell size={19} />
        {unread > 0 && <b className="bell-dot">{unread > 9 ? "9+" : unread}</b>}
      </button>
      {open && (
        <div className="bell-menu">
          <header>
            <b>Notifications</b>
            {unread > 0 && <button className="link" onClick={() => readAll.mutate()}>Tout marquer lu</button>}
          </header>
          {notifs.length === 0 && <p className="bell-empty">Aucune notification pour le moment.</p>}
          {notifs.slice(0, 8).map((n) => (
            <article key={n.id} className={`${n.read ? "" : "unread"} ntf-${n.type.toLowerCase()}`}>
              <b>{n.title}</b>
              <span>{n.message}</span>
              <small>{fmtDateTime(n.createdAt)}</small>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [location.pathname]);
  if (!user) return null;
  const nav = NAV[user.role];
  const active = nav.find((n) => location.pathname.startsWith(n.path));
  return (
    <div className="app">
      <aside className={open ? "open" : ""}>
        <div className="brand">
          <span><Recycle size={20} /></span>
          Waste2Cash <b>AI</b>
        </div>
        <div className="role">{ROLE_LABEL[user.role]}</div>
        <nav>
          {nav.map((n) => (
            <NavLink key={n.path} to={n.path} className={({ isActive }) => (isActive ? "active" : "")}>
              <n.icon size={18} />
              {n.label}
            </NavLink>
          ))}
        </nav>
        <button className="logout" onClick={() => { logout(); navigate("/"); }}>
          <LogOut size={18} />
          Déconnexion
        </button>
      </aside>
      <div className="content">
        <header>
          <button className="mobile icon-btn" onClick={() => setOpen(!open)}><Menu /></button>
          <div>
            <small>ESPACE {(ROLE_LABEL[user.role] ?? user.role).toUpperCase()}</small>
            <h2>{active?.label ?? "Tableau de bord"}</h2>
          </div>
          <div className="header-right">
            <NotificationBell />
            <div className="profile">
              <span>{initials(user.fullName)}</span>
              <div>
                <b>{user.fullName}</b>
                <small>{user.email}</small>
              </div>
            </div>
          </div>
        </header>
        <Outlet />
      </div>
    </div>
  );
}
