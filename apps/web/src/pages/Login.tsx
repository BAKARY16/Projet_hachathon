import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Recycle } from "lucide-react";
import { useAuth } from "../state/auth";
import { useToast } from "../state/toast";
import type { Role } from "../lib/types";

const demos = [
  { role: "Producteur", email: "producer@waste2cash.demo" },
  { role: "Collecteur", email: "collector@waste2cash.demo" },
  { role: "Valorisateur", email: "valorizer@waste2cash.demo" },
  { role: "Administration", email: "admin@waste2cash.demo" },
  { role: "Autorité", email: "authority@waste2cash.demo" },
];

export default function Login() {
  const { login, register } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [email, setEmail] = useState(demos[0]!.email);
  const [password, setPassword] = useState("Password123!");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<Role>("PRODUCER");
  const [organizationName, setOrganizationName] = useState("");
  const [commune, setCommune] = useState("Marcory");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const user =
        mode === "login"
          ? await login(email, password)
          : await register({ fullName, email, password, role, organizationName: organizationName || undefined, commune });
      toast(`Bienvenue, ${user.fullName.split(" ")[0]} !`);
      navigate(user.role === "PLATFORM_ADMIN" || user.role === "AUTHORITY" ? "/app/control" : "/app/overview");
    } catch (err) {
      setError(err instanceof Error ? err.message : "API indisponible");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <Link to="/" className="back">← Retour</Link>
      <form className="login" onSubmit={submit}>
        <div className="brand">
          <span><Recycle /></span>
          Waste2Cash <b>AI</b>
        </div>
        <h2>{mode === "login" ? "Bienvenue sur votre espace" : "Créer un compte"}</h2>
        <p>
          {mode === "login"
            ? "Connectez-vous avec un compte de démonstration ou vos identifiants."
            : "Rejoignez le réseau de valorisation."}
        </p>

        {mode === "login" ? (
          <>
            <label>
              Compte de démonstration
              <select value={demos.some((d) => d.email === email) ? email : ""} onChange={(e) => e.target.value && setEmail(e.target.value)}>
                <option value="">— Identifiants personnalisés —</option>
                {demos.map((d) => (
                  <option key={d.email} value={d.email}>{d.role} — {d.email}</option>
                ))}
              </select>
            </label>
            <label>
              Adresse e-mail
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </label>
            <label>
              Mot de passe
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
            </label>
          </>
        ) : (
          <>
            <label>
              Nom complet
              <input value={fullName} onChange={(e) => setFullName(e.target.value)} required minLength={2} />
            </label>
            <label>
              Adresse e-mail
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </label>
            <label>
              Mot de passe (8 caractères min.)
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
            </label>
            <label>
              Je suis
              <select value={role} onChange={(e) => setRole(e.target.value as Role)}>
                <option value="PRODUCER">Producteur (commerce, marché, restaurant)</option>
                <option value="COLLECTOR">Collecteur</option>
                <option value="VALORIZER">Valorisateur (transformation, compost…)</option>
              </select>
            </label>
            {role !== "COLLECTOR" && (
              <>
                <label>
                  Nom de l'organisation
                  <input value={organizationName} onChange={(e) => setOrganizationName(e.target.value)} placeholder="Ex. Marché Frais Marcory" />
                </label>
                <label>
                  Commune
                  <select value={commune} onChange={(e) => setCommune(e.target.value)}>
                    {["Marcory", "Treichville", "Cocody", "Yopougon", "Abobo", "Adjamé", "Port-Bouët"].map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
              </>
            )}
          </>
        )}

        {error && <div className="error">{error}</div>}
        <button disabled={busy}>
          {busy ? "Connexion…" : mode === "login" ? "Accéder à la plateforme" : "Créer mon compte"}
          <ArrowRight size={18} />
        </button>
        <small>
          {mode === "login" ? (
            <>Pas de compte ? <button type="button" className="link" onClick={() => setMode("register")}>S'inscrire</button></>
          ) : (
            <>Déjà inscrit ? <button type="button" className="link" onClick={() => setMode("login")}>Se connecter</button></>
          )}
          <br />
          Environnement MVP · Aucun paiement réel
        </small>
      </form>
    </div>
  );
}
