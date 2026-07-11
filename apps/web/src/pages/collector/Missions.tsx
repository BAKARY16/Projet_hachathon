import React, { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, KeyRound, MapPin, Navigation, PackageCheck, Play, TriangleAlert, Truck } from "lucide-react";
import { api } from "../../lib/api";
import { useAuth } from "../../state/auth";
import { useToast } from "../../state/toast";
import { useAvailableMissions, useMissions } from "../../lib/queries";
import { Badge, EmptyState, ErrorState, Kpi, Modal, Panel, Spinner } from "../../components/ui";
import MapView from "../../components/MapView";
import { fmtMoney, fmtQty, MISSION_STATUS } from "../../lib/format";
import type { Mission } from "../../lib/types";

/** Carte + liste des missions disponibles, acceptation en un clic. */
export function MissionsMap() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const missions = useAvailableMissions();
  const accept = useMutation({
    mutationFn: (id: string) => api.post(`/missions/${id}/accept`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["missions"] });
      toast("Mission acceptée — elle vous attend dans « Mes missions »");
    },
    onError: (e) => toast(e instanceof Error ? e.message : "Échec", "error"),
  });

  if (missions.isLoading) return <main className="dash"><Spinner label="Recherche des missions…" /></main>;
  if (missions.error) return <main className="dash"><ErrorState error={missions.error} retry={() => missions.refetch()} /></main>;
  const data = missions.data ?? [];

  return (
    <main className="dash workspace">
      <div className="page-heading">
        <div>
          <div className="eyebrow">MISSIONS DE COLLECTE</div>
          <h1>Missions disponibles autour de vous</h1>
          <p>Visualisez les collectes prioritaires, leur destination et leur rémunération.</p>
        </div>
      </div>
      <div className="workspace-grid">
        <Panel className="map-panel" title="Carte des collectes" subtitle="Point vert : enlèvement · Point bleu : destination">
          <MapView
            height={520}
            markers={data.flatMap((m) => [
              { id: `${m.id}-p`, lat: m.pickupLatitude, lng: m.pickupLongitude, tone: "success" as const, label: m.wasteLot?.declaredProduct, popup: `<b>Collecte</b><br/>${m.pickupAddress}<br/>${fmtMoney(m.rewardAmount)}` },
              { id: `${m.id}-d`, lat: m.destinationLatitude, lng: m.destinationLongitude, tone: "info" as const, popup: `<b>Destination</b><br/>${m.destinationAddress}` },
            ])}
            lines={data.map((m) => ({ from: [m.pickupLatitude, m.pickupLongitude] as [number, number], to: [m.destinationLatitude, m.destinationLongitude] as [number, number] }))}
          />
        </Panel>
        <aside className="panel mission-list">
          <h3>{data.length} mission(s) disponible(s)</h3>
          {data.length === 0 && <EmptyState title="Aucune mission" hint="Revenez un peu plus tard, la carte se met à jour automatiquement." />}
          {data.map((m) => (
            <article key={m.id}>
              <MapPin />
              <div>
                <b>{m.wasteLot?.title ?? "Lot"}</b>
                <span>{m.pickupAddress} → {m.destinationAddress} · {m.distanceKm} km</span>
              </div>
              <div style={{ alignItems: "end" }}>
                <strong>{fmtMoney(m.rewardAmount)}</strong>
                <button className="row-action" onClick={() => accept.mutate(m.id)} disabled={accept.isPending}>
                  Accepter
                </button>
              </div>
            </article>
          ))}
        </aside>
      </div>
    </main>
  );
}

const NEXT_ACTION: Record<string, { label: string; icon: React.ComponentType<{ size?: number }>; endpoint: string } | undefined> = {
  ACCEPTED: { label: "Démarrer la mission", icon: Play, endpoint: "start" },
  STARTED: { label: "Confirmer la récupération", icon: KeyRound, endpoint: "confirm-pickup" },
  PICKED_UP: { label: "Confirmer la livraison", icon: PackageCheck, endpoint: "confirm-delivery" },
};

function MissionCard({ m, onAction }: { m: Mission; onAction: (m: Mission, endpoint: string) => void }) {
  const action = NEXT_ACTION[m.status];
  const st = MISSION_STATUS[m.status];
  return (
    <div className="mission-card">
      <div className="row-between">
        <b>{m.wasteLot?.title ?? "Mission"}</b>
        <Badge tone={st?.tone ?? "neutral"}>{st?.label ?? m.status}</Badge>
      </div>
      <div className="mc-route"><Navigation size={15} /> {m.pickupAddress}</div>
      <div className="mc-route"><ArrowRight size={15} /> {m.destinationAddress}</div>
      <div className="muted">
        {m.distanceKm} km · ~{m.estimatedDurationMinutes} min · {m.wasteLot ? fmtQty(m.wasteLot.quantity, m.wasteLot.unit) : ""}
      </div>
      <footer>
        <strong className="tone-success">{fmtMoney(m.rewardAmount)}</strong>
        <div style={{ display: "flex", gap: 8 }}>
          {["STARTED", "PICKED_UP"].includes(m.status) && (
            <button className="ghost" onClick={() => onAction(m, "report-incident")}>
              <TriangleAlert size={15} />
            </button>
          )}
          {action && (
            <button onClick={() => onAction(m, action.endpoint)}>
              <action.icon size={15} /> {action.label}
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}

/** Mes missions actives + cycle complet (démarrage, code de collecte, livraison, incident). */
export function MyMissions({ history = false }: { history?: boolean }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { toast } = useToast();
  const missions = useMissions();
  const [codeFor, setCodeFor] = useState<Mission | null>(null);
  const [code, setCode] = useState("");
  const [incidentFor, setIncidentFor] = useState<Mission | null>(null);
  const [incident, setIncident] = useState({ type: "DELAY", description: "" });

  const act = useMutation({
    mutationFn: ({ id, endpoint, body }: { id: string; endpoint: string; body?: unknown }) =>
      api.post(`/missions/${id}/${endpoint}`, body),
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ["missions"] });
      qc.invalidateQueries({ queryKey: ["lots"] });
      toast(
        v.endpoint === "start" ? "Mission démarrée — bonne route !"
        : v.endpoint === "confirm-pickup" ? "Récupération confirmée"
        : v.endpoint === "confirm-delivery" ? "Livraison confirmée — le valorisateur est notifié"
        : "Incident déclaré",
      );
      setCodeFor(null); setCode(""); setIncidentFor(null);
    },
    onError: (e) => toast(e instanceof Error ? e.message : "Action impossible", "error"),
  });

  if (missions.isLoading) return <main className="dash"><Spinner label="Chargement de vos missions…" /></main>;
  if (missions.error) return <main className="dash"><ErrorState error={missions.error} retry={() => missions.refetch()} /></main>;

  const mine = (missions.data ?? []).filter((m) => m.collectorId === user?.id);
  const done = ["DELIVERED", "COMPLETED", "CANCELLED"];
  const shown = mine.filter((m) => (history ? done.includes(m.status) : !done.includes(m.status)));
  const gains = mine.filter((m) => done.includes(m.status) && m.status !== "CANCELLED").reduce((s, m) => s + Number(m.rewardAmount), 0);

  const onAction = (m: Mission, endpoint: string) => {
    if (endpoint === "confirm-pickup") return setCodeFor(m);
    if (endpoint === "report-incident") return setIncidentFor(m);
    act.mutate({ id: m.id, endpoint });
  };

  return (
    <main className="dash workspace">
      <div className="page-heading">
        <div>
          <div className="eyebrow">ESPACE COLLECTEUR</div>
          <h1>{history ? "Historique des missions" : "Mes missions"}</h1>
          <p>{history ? "Retrouvez l'ensemble de vos collectes clôturées." : "Pilotez vos collectes acceptées, étape par étape."}</p>
        </div>
      </div>
      {!history && (
        <div className="kpis">
          <Kpi label="Missions actives" value={shown.length} hint="En cours" />
          <Kpi label="Missions terminées" value={mine.filter((m) => done.includes(m.status)).length} hint="Au total" />
          <Kpi label="Gains cumulés" value={fmtMoney(gains)} hint="Simulé" />
          <Kpi label="Kg transportés" value={`${mine.filter((m) => done.includes(m.status)).reduce((s, m) => s + Number(m.wasteLot?.quantity ?? 0), 0)} kg`} hint="Livrés" />
        </div>
      )}
      {shown.length === 0 ? (
        <section className="panel">
          <EmptyState
            title={history ? "Aucune mission clôturée" : "Aucune mission active"}
            hint={history ? "Vos livraisons terminées apparaîtront ici." : "Acceptez une mission depuis la carte des missions."}
          />
        </section>
      ) : (
        <div className="mission-grid">
          {shown.map((m) => <MissionCard key={m.id} m={m} onAction={onAction} />)}
        </div>
      )}

      <Modal open={!!codeFor} onClose={() => setCodeFor(null)} title="Code de collecte">
        <p className="muted">Saisissez le code à 6 chiffres remis par le producteur pour confirmer la récupération du lot.</p>
        <input
          className="code-input"
          maxLength={6}
          inputMode="numeric"
          autoFocus
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          placeholder="000000"
        />
        <div className="form-row">
          <button className="ghost" onClick={() => setCodeFor(null)}>Annuler</button>
          <button
            disabled={code.length !== 6 || act.isPending}
            onClick={() => codeFor && act.mutate({ id: codeFor.id, endpoint: "confirm-pickup", body: { code } })}
          >
            <Truck size={16} /> Confirmer la récupération
          </button>
        </div>
      </Modal>

      <Modal open={!!incidentFor} onClose={() => setIncidentFor(null)} title="Déclarer un incident">
        <label style={{ display: "flex", flexDirection: "column", gap: 8, fontWeight: 700 }}>
          Type d'incident
          <select value={incident.type} onChange={(e) => setIncident((x) => ({ ...x, type: e.target.value }))} style={{ padding: 12, border: "1px solid #cfddd6", borderRadius: 9 }}>
            <option value="DELAY">Retard</option>
            <option value="ACCIDENT">Accident</option>
            <option value="QUALITY_MISMATCH">Qualité non conforme</option>
            <option value="ADDRESS_UNREACHABLE">Adresse introuvable</option>
            <option value="CODE_INVALID">Code invalide</option>
            <option value="OTHER">Autre</option>
          </select>
        </label>
        <label style={{ display: "flex", flexDirection: "column", gap: 8, fontWeight: 700, marginTop: 14 }}>
          Description
          <textarea
            rows={3}
            value={incident.description}
            onChange={(e) => setIncident((x) => ({ ...x, description: e.target.value }))}
            style={{ padding: 12, border: "1px solid #cfddd6", borderRadius: 9, font: "inherit" }}
          />
        </label>
        <div className="form-row">
          <button className="ghost" onClick={() => setIncidentFor(null)}>Annuler</button>
          <button
            className="danger"
            disabled={!incident.description || act.isPending}
            onClick={() => incidentFor && act.mutate({ id: incidentFor.id, endpoint: "report-incident", body: incident })}
          >
            <TriangleAlert size={16} /> Envoyer
          </button>
        </div>
      </Modal>
    </main>
  );
}

/** Vue d'ensemble collecteur. */
export function CollectorOverview() {
  const { user } = useAuth();
  const missions = useMissions();
  const available = useAvailableMissions();
  if (missions.isLoading) return <main className="dash"><Spinner label="Chargement…" /></main>;
  if (missions.error) return <main className="dash"><ErrorState error={missions.error} retry={() => missions.refetch()} /></main>;
  const mine = (missions.data ?? []).filter((m) => m.collectorId === user?.id);
  const active = mine.filter((m) => !["DELIVERED", "COMPLETED", "CANCELLED"].includes(m.status));
  const doneOk = mine.filter((m) => ["DELIVERED", "COMPLETED"].includes(m.status));
  return (
    <main className="dash">
      <div className="kpis">
        <Kpi label="Missions disponibles" value={available.data?.length ?? 0} hint="À proximité" tone="info" />
        <Kpi label="Missions actives" value={active.length} hint="En cours" />
        <Kpi label="Gains" value={fmtMoney(doneOk.reduce((s, m) => s + Number(m.rewardAmount), 0))} hint="Simulé" />
        <Kpi label="Km parcourus" value={`${doneOk.reduce((s, m) => s + m.distanceKm, 0).toFixed(1)} km`} hint="Missions livrées" />
      </div>
      <div className="grid" style={{ gridTemplateColumns: "1fr" }}>
        <Panel title="Missions en cours" subtitle="Vos prochaines actions">
          {active.length === 0 ? (
            <EmptyState title="Aucune mission active" hint="Consultez la carte des missions pour accepter une collecte." />
          ) : (
            <div className="mission-grid">
              {active.map((m) => (
                <div key={m.id} className="mission-card">
                  <div className="row-between">
                    <b>{m.wasteLot?.title}</b>
                    <Badge tone={MISSION_STATUS[m.status]?.tone ?? "neutral"}>{MISSION_STATUS[m.status]?.label}</Badge>
                  </div>
                  <div className="muted">{m.pickupAddress} → {m.destinationAddress}</div>
                  <strong className="tone-success">{fmtMoney(m.rewardAmount)}</strong>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </main>
  );
}
