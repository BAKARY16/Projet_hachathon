import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BrainCircuit, Check, ShieldAlert, X } from "lucide-react";
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { api } from "../../lib/api";
import { useToast } from "../../state/toast";
import { useAdminDashboard, useLots } from "../../lib/queries";
import { Badge, EmptyState, ErrorState, Kpi, Panel, Progress, SearchInput, Spinner } from "../../components/ui";
import LotDetailModal from "../../components/LotDetail";
import MapView from "../../components/MapView";
import {
  CATEGORY_LABEL, fmtDate, fmtDateTime, fmtMoney, fmtQty, LOT_STATUS,
  MISSION_STATUS, ORG_TYPE_LABEL, riskTone, ROLE_LABEL,
} from "../../lib/format";
import type { Analysis, Distribution, Lot, Mission, Organization, SessionUser } from "../../lib/types";

/* ---------- Centre de contrôle ---------- */
export function ControlCenter() {
  const dash = useAdminDashboard();
  const lots = useLots();
  const [openLot, setOpenLot] = useState<string | null>(null);
  const { data: alerts = [] } = useQuery<Lot[]>({ queryKey: ["admin", "alerts"], queryFn: () => api.get("/admin/alerts"), refetchInterval: 25_000 });

  if (dash.isLoading) return <main className="dash"><Spinner label="Chargement du centre de contrôle…" /></main>;
  if (dash.error) return <main className="dash"><ErrorState error={dash.error} retry={() => dash.refetch()} /></main>;
  const d = dash.data!;

  return (
    <main className="dash">
      <div className="notice">
        <BrainCircuit />
        <div>
          <b>Moteur IA : mode {d.aiMode === "openai" ? "OpenAI multimodal" : "simulé déterministe"}</b>
          <span>
            {d.aiMode === "openai"
              ? "Les analyses utilisent l'API OpenAI avec repli simulé automatique."
              : "Diagnostics déterministes actifs — ajoutez OPENAI_API_KEY pour le mode multimodal."}
          </span>
        </div>
      </div>
      <div className="kpis">
        <Kpi label="Lots actifs" value={d.lots} hint="Sur la plateforme" />
        <Kpi label="Alertes urgentes" value={d.urgent} tone={d.urgent ? "danger" : "success"} hint="Risque ≥ 80" />
        <Kpi label="Missions" value={d.missions} hint="Générées" />
        <Kpi label="Valeur récupérée" value={fmtMoney(d.recoveredValue)} hint="Distribuée · simulé" />
      </div>
      <div className="grid">
        <Panel title="Flux territoriaux" subtitle="Lots géolocalisés en temps réel" className="wide">
          <MapView
            height={300}
            markers={(lots.data ?? []).map((l) => ({
              id: l.id, lat: l.latitude, lng: l.longitude, tone: riskTone(l.riskScore),
              popup: `<b>${l.title}</b><br/>${LOT_STATUS[l.status]?.label ?? l.status} · risque ${l.riskScore ?? "—"}`,
            }))}
          />
        </Panel>
        <Panel title="Alertes" subtitle="Lots urgents ou en revue" action={<ShieldAlert size={18} className="tone-danger" />}>
          {alerts.length === 0 ? (
            <EmptyState title="Aucune alerte" hint="Aucun lot ne dépasse les seuils critiques." />
          ) : (
            <div className="stack">
              {alerts.slice(0, 5).map((l) => (
                <div key={l.id} className="row-between clickable" onClick={() => setOpenLot(l.id)} style={{ padding: "9px 6px", borderBottom: "1px solid #eef3f0" }}>
                  <div>
                    <b style={{ fontSize: 13 }}>{l.title}</b>
                    <div className="muted">{l.address}</div>
                  </div>
                  <Badge tone="danger">{l.riskScore ?? "!"}</Badge>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
      <LotDetailModal lotId={openLot} onClose={() => setOpenLot(null)} canRecalculate />
    </main>
  );
}

/* ---------- Carte nationale ---------- */
export function NationalMap() {
  const lots = useLots();
  const [commune, setCommune] = useState("");
  const [urgentOnly, setUrgentOnly] = useState(false);
  if (lots.isLoading) return <main className="dash"><Spinner label="Chargement de la carte…" /></main>;
  if (lots.error) return <main className="dash"><ErrorState error={lots.error} retry={() => lots.refetch()} /></main>;
  const communes = [...new Set((lots.data ?? []).map((l) => l.producerOrganization?.commune).filter(Boolean))] as string[];
  const filtered = (lots.data ?? []).filter(
    (l) => (!commune || l.producerOrganization?.commune === commune) && (!urgentOnly || (l.riskScore ?? 0) >= 80),
  );
  return (
    <main className="dash workspace">
      <div className="page-heading">
        <div>
          <div className="eyebrow">SUPERVISION TERRITORIALE</div>
          <h1>Carte intelligente des flux</h1>
          <p>Repérez les concentrations de lots, les zones à risque et les partenaires actifs.</p>
        </div>
      </div>
      <section className="panel map-panel">
        <div className="filterbar">
          <select value={commune} onChange={(e) => setCommune(e.target.value)}>
            <option value="">Toutes les communes</option>
            {communes.map((c) => <option key={c}>{c}</option>)}
          </select>
          <select value={urgentOnly ? "1" : ""} onChange={(e) => setUrgentOnly(!!e.target.value)}>
            <option value="">Toutes les urgences</option>
            <option value="1">Urgents uniquement (risque ≥ 80)</option>
          </select>
          <span className="muted" style={{ alignSelf: "center" }}>{filtered.length} lot(s) affiché(s)</span>
        </div>
        <MapView
          height={560}
          markers={filtered.map((l) => ({
            id: l.id, lat: l.latitude, lng: l.longitude, tone: riskTone(l.riskScore), label: l.declaredProduct,
            popup: `<b>${l.title}</b><br/>${fmtQty(l.quantity, l.unit)} · ${LOT_STATUS[l.status]?.label}<br/>Risque ${l.riskScore ?? "—"}/100`,
          }))}
        />
      </section>
    </main>
  );
}

/* ---------- Registres (lots / missions / acteurs) ---------- */
export function AdminLots() {
  const lots = useLots();
  const [q, setQ] = useState("");
  const [openLot, setOpenLot] = useState<string | null>(null);
  if (lots.isLoading) return <main className="dash"><Spinner /></main>;
  const filtered = (lots.data ?? []).filter((l) => `${l.title} ${l.address}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <main className="dash workspace">
      <div className="page-heading">
        <div>
          <div className="eyebrow">GESTION</div>
          <h1>Gestion des lots</h1>
          <p>Supervisez toutes les ressources déclarées sur la plateforme.</p>
        </div>
      </div>
      <section className="panel data-panel">
        <div className="table-tools"><SearchInput value={q} onChange={setQ} /></div>
        <div className="data-table">
          <div className="thead"><b>Ressource</b><b>Producteur</b><b>Risque</b><b>Statut</b><b>Action</b></div>
          {filtered.map((l) => (
            <div key={l.id} className="clickable" onClick={() => setOpenLot(l.id)}>
              <strong>{l.title}<br /><span className="muted">{fmtQty(l.quantity, l.unit)} · {CATEGORY_LABEL[l.category]}</span></strong>
              <span>{l.producerOrganization?.name ?? "—"}</span>
              <span className={`tone-${riskTone(l.riskScore)}`}>{l.riskScore != null ? `${l.riskScore}/100` : "—"}</span>
              <Badge tone={LOT_STATUS[l.status]?.tone ?? "neutral"}>{LOT_STATUS[l.status]?.label}</Badge>
              <button className="row-action">Ouvrir</button>
            </div>
          ))}
        </div>
      </section>
      <LotDetailModal lotId={openLot} onClose={() => setOpenLot(null)} canRecalculate />
    </main>
  );
}

export function AdminMissions() {
  const { data: missions, isLoading } = useQuery<Mission[]>({ queryKey: ["admin", "missions"], queryFn: () => api.get("/missions") });
  if (isLoading) return <main className="dash"><Spinner /></main>;
  return (
    <main className="dash workspace">
      <div className="page-heading">
        <div>
          <div className="eyebrow">GESTION</div>
          <h1>Gestion des missions</h1>
          <p>Contrôlez les collectes actives, terminées ou en incident.</p>
        </div>
      </div>
      <section className="panel data-panel">
        <div className="data-table">
          <div className="thead"><b>Mission</b><b>Collecteur</b><b>Trajet</b><b>Statut</b><b>Récompense</b></div>
          {(missions ?? []).map((m) => (
            <div key={m.id}>
              <strong>{m.wasteLot?.title ?? m.id.slice(-6)}</strong>
              <span>{m.collector?.fullName ?? "Non assignée"}</span>
              <span>{m.distanceKm} km</span>
              <Badge tone={MISSION_STATUS[m.status]?.tone ?? "neutral"}>{MISSION_STATUS[m.status]?.label}</Badge>
              <span className="num">{fmtMoney(m.rewardAmount)}</span>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}

export function Actors() {
  const users = useQuery<SessionUser[]>({ queryKey: ["admin", "users"], queryFn: () => api.get("/admin/users") });
  const orgs = useQuery<Organization[]>({ queryKey: ["admin", "orgs"], queryFn: () => api.get("/admin/organizations") });
  const [tab, setTab] = useState<"users" | "orgs">("users");
  if (users.isLoading || orgs.isLoading) return <main className="dash"><Spinner /></main>;
  return (
    <main className="dash workspace">
      <div className="page-heading">
        <div>
          <div className="eyebrow">GESTION</div>
          <h1>Acteurs et organisations</h1>
          <p>Producteurs, collecteurs, valorisateurs et autorités du réseau.</p>
        </div>
      </div>
      <div className="tabs">
        <button className={tab === "users" ? "on" : ""} onClick={() => setTab("users")}>Utilisateurs ({users.data?.length ?? 0})</button>
        <button className={tab === "orgs" ? "on" : ""} onClick={() => setTab("orgs")}>Organisations ({orgs.data?.length ?? 0})</button>
      </div>
      <section className="panel data-panel">
        <div className="data-table">
          {tab === "users" ? (
            <>
              <div className="thead"><b>Nom</b><b>E-mail</b><b>Rôle</b><b>Statut</b><b /></div>
              {(users.data ?? []).map((u: any) => (
                <div key={u.id}>
                  <strong>{u.fullName}</strong>
                  <span>{u.email}</span>
                  <span>{ROLE_LABEL[u.role] ?? u.role}</span>
                  <Badge tone={u.status === "ACTIVE" ? "success" : "danger"}>{u.status}</Badge>
                  <span />
                </div>
              ))}
            </>
          ) : (
            <>
              <div className="thead"><b>Organisation</b><b>Type</b><b>Commune</b><b>Vérifiée</b><b /></div>
              {(orgs.data ?? []).map((o) => (
                <div key={o.id}>
                  <strong>{o.name}</strong>
                  <span>{ORG_TYPE_LABEL[o.type] ?? o.type}</span>
                  <span>{o.commune}</span>
                  <Badge tone={o.verified ? "success" : "warning"}>{o.verified ? "Vérifiée" : "En attente"}</Badge>
                  <span />
                </div>
              ))}
            </>
          )}
        </div>
      </section>
    </main>
  );
}

/* ---------- Validation IA ---------- */
export function Reviews() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data: reviews, isLoading, error, refetch } = useQuery<Analysis[]>({ queryKey: ["admin", "reviews"], queryFn: () => api.get("/admin/reviews") });
  const [openLot, setOpenLot] = useState<string | null>(null);
  const act = useMutation({
    mutationFn: ({ id, action }: { id: string; action: "approve" | "reject" }) => api.post(`/admin/reviews/${id}/${action}`),
    onSuccess: (_d, v) => {
      qc.invalidateQueries();
      toast(v.action === "approve" ? "Diagnostic approuvé" : "Lot bloqué par sécurité", v.action === "approve" ? "success" : "warning");
    },
    onError: (e) => toast(e instanceof Error ? e.message : "Échec", "error"),
  });
  if (isLoading) return <main className="dash"><Spinner label="Chargement des revues…" /></main>;
  if (error) return <main className="dash"><ErrorState error={error} retry={refetch} /></main>;
  return (
    <main className="dash workspace">
      <div className="page-heading">
        <div>
          <div className="eyebrow">SÉCURITÉ SANITAIRE</div>
          <h1>Centre de validation IA</h1>
          <p>Traitez les diagnostics sensibles : confiance faible ou risque de contamination élevé.</p>
        </div>
      </div>
      {(reviews ?? []).length === 0 ? (
        <section className="panel"><EmptyState title="File de validation vide" hint="Aucun diagnostic n'attend de revue humaine." /></section>
      ) : (
        <div className="review-grid">
          {(reviews ?? []).map((a) => (
            <article key={a.id} className="panel">
              <span className="badge badge-warning">REVUE REQUISE</span>
              <BrainCircuit />
              <h3>{a.wasteLot?.title ?? "Lot"}</h3>
              <b>Confiance {(a.confidence * 100).toFixed(0)}% · Contamination {a.contaminationRisk}</b>
              <p>{a.rawResponse?.warnings?.[0] ?? "Diagnostic à confirmer par un opérateur."}</p>
              <button className="link" onClick={() => setOpenLot(a.wasteLotId)}>Voir le lot</button>
              <div>
                <button onClick={() => act.mutate({ id: a.id, action: "approve" })} disabled={act.isPending}><Check size={15} /> Approuver</button>
                <button className="danger" onClick={() => act.mutate({ id: a.id, action: "reject" })} disabled={act.isPending}><X size={15} /> Bloquer</button>
              </div>
            </article>
          ))}
        </div>
      )}
      <LotDetailModal lotId={openLot} onClose={() => setOpenLot(null)} />
    </main>
  );
}

/* ---------- Transactions ---------- */
export function Transactions() {
  const { data, isLoading } = useQuery<Distribution[]>({ queryKey: ["admin", "distributions"], queryFn: () => api.get("/admin/distributions") });
  if (isLoading) return <main className="dash"><Spinner /></main>;
  const xs = data ?? [];
  const total = xs.reduce((s, d) => s + Number(d.grossValue), 0);
  return (
    <main className="dash workspace">
      <div className="page-heading">
        <div>
          <div className="eyebrow">FINANCE SIMULÉE</div>
          <h1>Transactions et répartitions</h1>
          <p>Auditez la répartition transparente de la valeur créée.</p>
        </div>
      </div>
      <div className="kpis">
        <Kpi label="Valeur brute totale" value={fmtMoney(total)} hint="Cumulée" />
        <Kpi label="Répartitions" value={xs.length} hint="Opérations" />
        <Kpi label="Fonds de salubrité" value={fmtMoney(xs.reduce((s, d) => s + Number(d.sanitationFundAmount), 0))} hint="Collecté" />
        <Kpi label="Frais plateforme" value={fmtMoney(xs.reduce((s, d) => s + Number(d.platformFee), 0))} hint="Waste2Cash AI" />
      </div>
      <section className="panel data-panel">
        {xs.length === 0 ? (
          <EmptyState title="Aucune transaction" hint="Les répartitions apparaîtront après la première réception confirmée." />
        ) : (
          <div className="data-table">
            <div className="thead"><b>Date</b><b>Producteur</b><b>Collecteur</b><b>Valorisateur</b><b>Brut</b></div>
            {xs.map((d) => (
              <div key={d.id}>
                <strong>{fmtDate(d.createdAt)}</strong>
                <span className="num">{fmtMoney(d.producerAmount)}</span>
                <span className="num">{fmtMoney(d.collectorAmount)}</span>
                <span className="num">{fmtMoney(d.valorizerAmount)}</span>
                <span className="num tone-success">{fmtMoney(d.grossValue)}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

/* ---------- Impact & Prévisions ---------- */
const CHART_COLORS = ["#0b8d65", "#2563eb", "#d97706", "#dc2626", "#64748b", "#7c3aed"];

export function Impact() {
  const lots = useLots();
  if (lots.isLoading) return <main className="dash"><Spinner label="Calcul de l'impact…" /></main>;
  if (lots.error) return <main className="dash"><ErrorState error={lots.error} retry={() => lots.refetch()} /></main>;
  const xs = lots.data ?? [];
  const kg = (f: (l: Lot) => boolean) => xs.filter(f).reduce((s, l) => s + Number(l.quantity), 0);
  const declared = kg(() => true);
  const saved = kg((l) => ["MISSION_CREATED", "PICKED_UP", "DELIVERED", "VALORIZED", "CLOSED"].includes(l.status));
  const valorized = kg((l) => ["VALORIZED", "CLOSED"].includes(l.status));

  const byCommune = useMemo(() => {
    const m = new Map<string, { commune: string; kg: number; risque: number; n: number }>();
    for (const l of xs) {
      const c = l.producerOrganization?.commune ?? "Autre";
      const e = m.get(c) ?? { commune: c, kg: 0, risque: 0, n: 0 };
      e.kg += Number(l.quantity);
      if (l.riskScore != null) { e.risque += l.riskScore; e.n++; }
      m.set(c, e);
    }
    return [...m.values()].map((e) => ({ ...e, risque: e.n ? Math.round(e.risque / e.n) : 0 })).sort((a, b) => b.kg - a.kg);
  }, [xs]);

  const byStatus = useMemo(() => {
    const m = new Map<string, number>();
    for (const l of xs) m.set(l.status, (m.get(l.status) ?? 0) + 1);
    return [...m.entries()].map(([k, v]) => ({ name: LOT_STATUS[k]?.label ?? k, value: v }));
  }, [xs]);

  return (
    <main className="dash workspace">
      <div className="page-heading">
        <div>
          <div className="eyebrow">IMPACT TERRITORIAL</div>
          <h1>Impact et prévisions</h1>
          <p>Volumes sauvés, valorisés et zones à risque d'accumulation — calculés sur les données réelles de la plateforme.</p>
        </div>
      </div>
      <div className="kpis">
        <Kpi label="Kg déclarés" value={`${declared.toLocaleString("fr-FR")} kg`} hint={`${xs.length} lots`} />
        <Kpi label="Kg sauvés" value={`${saved.toLocaleString("fr-FR")} kg`} hint="Pris en charge" tone="info" />
        <Kpi label="Kg valorisés" value={`${valorized.toLocaleString("fr-FR")} kg`} hint="Aboutis" tone="success" />
        <Kpi label="Taux de détournement" value={`${declared ? Math.round((saved / declared) * 100) : 0}%`} hint="Détournés des dépôts" />
      </div>
      <div className="workspace-grid">
        <Panel title="Volumes par commune" subtitle="Kg déclarés sur la plateforme">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={byCommune}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e7eeea" />
              <XAxis dataKey="commune" fontSize={11} />
              <YAxis fontSize={11} />
              <Tooltip />
              <Bar dataKey="kg" name="Kg déclarés" fill="#0b8d65" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Panel>
        <Panel title="Répartition des statuts" subtitle="Cycle de vie des lots">
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie data={byStatus} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={3}>
                {byStatus.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
              </Pie>
              <Legend fontSize={11} />
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </Panel>
      </div>
      <Panel title="Risque d'accumulation par commune" subtitle="Score de risque moyen des lots actifs — prévision territoriale" className="forecast">
        {byCommune.map((c) => (
          <div key={c.commune}>
            <span>{c.commune}</span>
            <i><b style={{ width: `${c.risque}%` }} /></i>
            <strong>{c.risque}%</strong>
          </div>
        ))}
      </Panel>
    </main>
  );
}

/* ---------- Paramètres ---------- */
export function Settings() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const dash = useAdminDashboard();
  const { data: cfg, isLoading } = useQuery<Record<string, number>>({
    queryKey: ["admin", "settings"],
    queryFn: () => api.get("/admin/settings/value-distribution"),
  });
  const [form, setForm] = useState<Record<string, number> | null>(null);
  const value = form ?? cfg ?? { producerPercent: 25, valorizerPercent: 55, platformPercent: 8, sanitationFundPercent: 4 };
  const collectorShare = 100 - value.producerPercent! - value.valorizerPercent! - value.platformPercent! - value.sanitationFundPercent!;

  const save = useMutation({
    mutationFn: () => api.patch("/admin/settings/value-distribution", value),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin", "settings"] }); toast("Règles de répartition mises à jour"); },
    onError: (e) => toast(e instanceof Error ? e.message : "Échec", "error"),
  });

  if (isLoading) return <main className="dash"><Spinner /></main>;

  const FIELDS: [string, string][] = [
    ["producerPercent", "Producteur"],
    ["valorizerPercent", "Valorisateur"],
    ["platformPercent", "Waste2Cash AI"],
    ["sanitationFundPercent", "Fonds de salubrité"],
  ];

  return (
    <main className="dash workspace">
      <div className="page-heading">
        <div>
          <div className="eyebrow">CONFIGURATION</div>
          <h1>Paramètres de la plateforme</h1>
          <p>Règles de partage de valeur et moteur IA. Les changements s'appliquent aux prochaines répartitions.</p>
        </div>
      </div>
      <div className="settings-grid">
        <Panel title="Répartition de la valeur nette">
          {FIELDS.map(([k, label]) => (
            <label key={k}>
              {label}
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <input
                  type="number" min={0} max={100} value={value[k]}
                  onChange={(e) => setForm({ ...value, [k]: Number(e.target.value) })}
                  style={{ width: 80 }}
                />
                <span>%</span>
              </div>
            </label>
          ))}
          <label>
            Collecteur (reliquat automatique)
            <b className={collectorShare < 0 ? "tone-danger" : "tone-success"}>{collectorShare}%</b>
          </label>
          {collectorShare < 0 && <p className="warning-note">La somme dépasse 100% — réduisez un des pourcentages.</p>}
          <button onClick={() => save.mutate()} disabled={save.isPending || collectorShare < 0}>Enregistrer les règles</button>
        </Panel>
        <Panel title="Moteur IA" subtitle="État courant du service d'analyse">
          <div className="detail-grid">
            <div><small>MODE ACTIF</small><b>{dash.data?.aiMode === "openai" ? "OpenAI multimodal" : "IA simulée déterministe"}</b></div>
            <div><small>REPLI AUTOMATIQUE</small><b>Actif (mock si erreur/quota)</b></div>
            <div><small>SEUIL DE REVUE HUMAINE</small><b>Confiance &lt; 70%</b></div>
            <div><small>EXPIRATION DES PROPOSITIONS</small><b>24 heures</b></div>
          </div>
          <p className="muted">Le mode se configure via la variable d'environnement OPENAI_API_KEY du serveur.</p>
        </Panel>
      </div>
    </main>
  );
}
