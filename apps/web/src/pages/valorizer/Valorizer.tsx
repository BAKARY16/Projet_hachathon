import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Factory, PackageCheck, Recycle, X } from "lucide-react";
import { api } from "../../lib/api";
import { useToast } from "../../state/toast";
import { useCapacities, useMissions, useMyOrg, useProposals } from "../../lib/queries";
import { Badge, EmptyState, ErrorState, Kpi, Modal, Panel, Progress, Spinner } from "../../components/ui";
import LotDetailModal from "../../components/LotDetail";
import {
  CATEGORY_LABEL, fmtDateTime, fmtMoney, fmtQty, MISSION_STATUS, PROPOSAL_STATUS, SCENARIO_LABEL,
} from "../../lib/format";
import type { Mission, Proposal } from "../../lib/types";

type Reception = {
  id: string; receivedQuantity: string; acceptedQuantity: string; rejectedQuantity: string;
  rejectionReason?: string | null; confirmedAt: string;
  mission?: Mission & { wasteLot?: { title: string } };
};

const useReceptions = () =>
  useQuery<Reception[]>({ queryKey: ["receptions"], queryFn: () => api.get("/receptions") });

/** Lots proposés au valorisateur: accepter (→ mission) ou refuser (→ cascade IA). */
export function ValorizerProposals() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { org } = useMyOrg();
  const proposals = useProposals();
  const [openLot, setOpenLot] = useState<string | null>(null);

  const respond = useMutation({
    mutationFn: ({ id, action }: { id: string; action: "accept" | "reject" }) => api.post<{ rerouted?: boolean; newScenario?: string }>(`/proposals/${id}/${action}`),
    onSuccess: (d, v) => {
      qc.invalidateQueries();
      if (v.action === "accept") toast("Proposition acceptée — mission de collecte générée");
      else toast(d?.rerouted ? `Refusée — l'IA a réorienté le lot vers ${SCENARIO_LABEL[d.newScenario ?? ""] ?? d.newScenario}` : "Proposition refusée", "info");
    },
    onError: (e) => toast(e instanceof Error ? e.message : "Action impossible", "error"),
  });

  if (proposals.isLoading) return <main className="dash"><Spinner label="Chargement des propositions…" /></main>;
  if (proposals.error) return <main className="dash"><ErrorState error={proposals.error} retry={() => proposals.refetch()} /></main>;

  const mine = (proposals.data ?? []).filter((p) => !org || p.valorizerOrganizationId === org.id);
  const pending = mine.filter((p) => p.status === "PENDING");
  const past = mine.filter((p) => p.status !== "PENDING");

  const Card = ({ p }: { p: Proposal }) => (
    <article className="panel">
      <div className="row-between">
        <Badge tone={PROPOSAL_STATUS[p.status]?.tone ?? "neutral"}>{PROPOSAL_STATUS[p.status]?.label}</Badge>
        <span className="muted">Expire {fmtDateTime(p.expiresAt)}</span>
      </div>
      <h3>{p.wasteLot?.title}</h3>
      <p className="muted">
        {p.wasteLot ? `${fmtQty(p.wasteLot.quantity, p.wasteLot.unit)} · ${CATEGORY_LABEL[p.wasteLot.category] ?? ""}` : ""}
      </p>
      <div className="recommend">
        <Recycle />
        <div>
          <small>SCÉNARIO PROPOSÉ</small>
          <strong>{p.scenario ? SCENARIO_LABEL[p.scenario.type] ?? p.scenario.type : "—"}</strong>
        </div>
      </div>
      <div className="detail-grid">
        <div><small>VALEUR ESTIMÉE</small><b>{p.scenario ? fmtMoney(p.scenario.estimatedValue) : "—"}</b></div>
        <div><small>SCORE IA</small><b>{p.scenario ? `${Math.round(p.scenario.finalScore)}/100` : "—"}</b></div>
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
        <button className="link" onClick={() => setOpenLot(p.wasteLotId)} style={{ marginRight: "auto" }}>Détail du lot</button>
        {p.status === "PENDING" && (
          <>
            <button className="danger" onClick={() => respond.mutate({ id: p.id, action: "reject" })} disabled={respond.isPending}>
              <X size={15} /> Refuser
            </button>
            <button onClick={() => respond.mutate({ id: p.id, action: "accept" })} disabled={respond.isPending}>
              <Check size={15} /> Accepter
            </button>
          </>
        )}
      </div>
    </article>
  );

  return (
    <main className="dash workspace">
      <div className="page-heading">
        <div>
          <div className="eyebrow">ESPACE VALORISATEUR</div>
          <h1>Lots proposés</h1>
          <p>Répondez aux ressources orientées vers vous par le moteur IA. Un refus déclenche une réorientation automatique.</p>
        </div>
      </div>
      {pending.length === 0 ? (
        <section className="panel"><EmptyState title="Aucune proposition en attente" hint="Les nouveaux lots compatibles avec vos capacités apparaîtront ici." /></section>
      ) : (
        <div className="review-grid">{pending.map((p) => <Card key={p.id} p={p} />)}</div>
      )}
      {past.length > 0 && (
        <Panel title="Historique des propositions">
          <div className="data-table">
            {past.slice(0, 10).map((p) => (
              <div key={p.id}>
                <strong>{p.wasteLot?.title}</strong>
                <span>{p.scenario ? SCENARIO_LABEL[p.scenario.type] : ""}</span>
                <span>{fmtDateTime(p.createdAt)}</span>
                <Badge tone={PROPOSAL_STATUS[p.status]?.tone ?? "neutral"}>{PROPOSAL_STATUS[p.status]?.label}</Badge>
                <button className="row-action" onClick={() => setOpenLot(p.wasteLotId)}>Voir</button>
              </div>
            ))}
          </div>
        </Panel>
      )}
      <LotDetailModal lotId={openLot} onClose={() => setOpenLot(null)} />
    </main>
  );
}

/** Arrivages: missions en route / livrées à contrôler, avec formulaire de réception. */
export function Arrivals() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const missions = useMissions();
  const receptions = useReceptions();
  const [receiving, setReceiving] = useState<Mission | null>(null);
  const [form, setForm] = useState({ receivedQuantity: 0, acceptedQuantity: 0, rejectedQuantity: 0, rejectionReason: "" });

  const confirm = useMutation({
    mutationFn: () =>
      api.post("/receptions", {
        missionId: receiving!.id,
        receivedQuantity: Number(form.receivedQuantity),
        acceptedQuantity: Number(form.acceptedQuantity),
        rejectedQuantity: Number(form.rejectedQuantity),
        rejectionReason: form.rejectionReason || undefined,
      }),
    onSuccess: () => {
      qc.invalidateQueries();
      toast("Réception confirmée — la valeur a été répartie entre les acteurs");
      setReceiving(null);
    },
    onError: (e) => toast(e instanceof Error ? e.message : "Échec de la confirmation", "error"),
  });

  if (missions.isLoading) return <main className="dash"><Spinner label="Chargement des arrivages…" /></main>;
  if (missions.error) return <main className="dash"><ErrorState error={missions.error} retry={() => missions.refetch()} /></main>;

  const receivedMissionIds = new Set((receptions.data ?? []).map((r) => r.mission?.id));
  const incoming = (missions.data ?? []).filter(
    (m) => ["ACCEPTED", "STARTED", "PICKED_UP", "DELIVERED"].includes(m.status) && !receivedMissionIds.has(m.id),
  );

  const openReception = (m: Mission) => {
    const q = Number(m.wasteLot?.quantity ?? 0);
    setForm({ receivedQuantity: q, acceptedQuantity: q, rejectedQuantity: 0, rejectionReason: "" });
    setReceiving(m);
  };

  return (
    <main className="dash workspace">
      <div className="page-heading">
        <div>
          <div className="eyebrow">CONTRÔLE QUALITÉ</div>
          <h1>Arrivages</h1>
          <p>Contrôlez les quantités reçues, utilisables et rejetées. Les rejets sont réorientés automatiquement.</p>
        </div>
      </div>
      {incoming.length === 0 ? (
        <section className="panel"><EmptyState title="Aucun arrivage en cours" hint="Les missions acceptées par un collecteur apparaîtront ici." /></section>
      ) : (
        <div className="mission-grid">
          {incoming.map((m) => (
            <div key={m.id} className="mission-card">
              <div className="row-between">
                <b>{m.wasteLot?.title}</b>
                <Badge tone={MISSION_STATUS[m.status]?.tone ?? "neutral"}>{MISSION_STATUS[m.status]?.label}</Badge>
              </div>
              <div className="muted">
                {m.wasteLot ? fmtQty(m.wasteLot.quantity, m.wasteLot.unit) : ""} · collecteur {m.collector?.fullName ?? "en attente"}
              </div>
              <footer>
                <span className="muted">{m.pickupAddress}</span>
                <button onClick={() => openReception(m)} disabled={m.status !== "DELIVERED"}>
                  <PackageCheck size={15} /> {m.status === "DELIVERED" ? "Contrôler la réception" : "En route…"}
                </button>
              </footer>
            </div>
          ))}
        </div>
      )}

      <Modal open={!!receiving} onClose={() => setReceiving(null)} title={`Réception — ${receiving?.wasteLot?.title ?? ""}`}>
        <div className="fields">
          <label>
            Quantité reçue (kg)
            <input type="number" min={0} value={form.receivedQuantity} onChange={(e) => setForm((f) => ({ ...f, receivedQuantity: Number(e.target.value) }))} />
          </label>
          <label>
            Quantité utilisable (kg)
            <input
              type="number" min={0} value={form.acceptedQuantity}
              onChange={(e) => {
                const accepted = Number(e.target.value);
                setForm((f) => ({ ...f, acceptedQuantity: accepted, rejectedQuantity: Math.max(0, f.receivedQuantity - accepted) }));
              }}
            />
          </label>
          <label>
            Quantité rejetée (kg)
            <input type="number" min={0} value={form.rejectedQuantity} onChange={(e) => setForm((f) => ({ ...f, rejectedQuantity: Number(e.target.value) }))} />
          </label>
          <label>
            Motif du rejet
            <input value={form.rejectionReason} onChange={(e) => setForm((f) => ({ ...f, rejectionReason: e.target.value }))} placeholder="Ex. fruits écrasés" />
          </label>
        </div>
        {form.rejectedQuantity > 0 && (
          <p className="warning-note">Les {form.rejectedQuantity} kg rejetés seront réorientés automatiquement vers le compostage.</p>
        )}
        <div className="form-row">
          <button className="ghost" onClick={() => setReceiving(null)}>Annuler</button>
          <button onClick={() => confirm.mutate()} disabled={confirm.isPending}>
            <Check size={16} /> Confirmer et répartir la valeur
          </button>
        </div>
      </Modal>
    </main>
  );
}

/** Profil de capacité: matières acceptées, seuils, disponibilité. */
export function Capacities() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { org } = useMyOrg();
  const capacities = useCapacities();
  const [form, setForm] = useState({ acceptedCategory: "FRUIT_VEGETABLE", minimumQuantity: 5, maximumDailyQuantity: 500, availableQuantity: 300, radiusKm: 35, openingHours: "07:00-18:00" });

  const save = useMutation({
    mutationFn: () => api.post("/valorizer/capacities", { ...form, minimumQuantity: Number(form.minimumQuantity), maximumDailyQuantity: Number(form.maximumDailyQuantity), availableQuantity: Number(form.availableQuantity), radiusKm: Number(form.radiusKm), active: true }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["capacities"] }); toast("Capacité enregistrée"); },
    onError: (e) => toast(e instanceof Error ? e.message : "Échec", "error"),
  });
  const toggle = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) => api.patch(`/valorizer/capacities/${id}`, { active }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["capacities"] }),
  });

  const mine = (capacities.data ?? []).filter((c) => !org || c.organizationId === org.id);

  return (
    <main className="dash workspace">
      <div className="page-heading">
        <div>
          <div className="eyebrow">PROFIL DE CAPACITÉ</div>
          <h1>Mes capacités</h1>
          <p>Définissez les matières acceptées et vos disponibilités quotidiennes — le moteur IA s'en sert pour vous proposer des lots.</p>
        </div>
      </div>
      <div className="capacity-grid">
        <Panel title="Capacités actives">
          {capacities.isLoading ? <Spinner /> : mine.length === 0 ? (
            <EmptyState title="Aucune capacité déclarée" hint="Ajoutez votre première capacité de réception." />
          ) : (
            <div className="stack">
              {mine.map((c) => (
                <div key={c.id} className="mission-card">
                  <div className="row-between">
                    <b>{CATEGORY_LABEL[c.acceptedCategory] ?? c.acceptedCategory}</b>
                    <Badge tone={c.active ? "success" : "neutral"}>{c.active ? "Active" : "Suspendue"}</Badge>
                  </div>
                  <Progress value={(Number(c.availableQuantity) / Math.max(1, Number(c.maximumDailyQuantity))) * 100} />
                  <div className="muted">
                    {Number(c.availableQuantity)} kg disponibles / {Number(c.maximumDailyQuantity)} kg par jour · rayon {c.radiusKm} km
                  </div>
                  <button className="ghost" onClick={() => toggle.mutate({ id: c.id, active: !c.active })}>
                    {c.active ? "Suspendre" : "Réactiver"}
                  </button>
                </div>
              ))}
            </div>
          )}
        </Panel>
        <Panel title="Nouvelle capacité" subtitle="Paramètres de réception">
          <div className="fields">
            <label>
              Catégorie
              <select value={form.acceptedCategory} onChange={(e) => setForm((f) => ({ ...f, acceptedCategory: e.target.value }))} style={{ padding: 12, border: "1px solid #cfddd6", borderRadius: 9 }}>
                <option value="FRUIT_VEGETABLE">Fruits et légumes</option>
                <option value="NEAR_EXPIRY_FOOD">Proche péremption</option>
                <option value="ORGANIC_WASTE">Déchet organique</option>
              </select>
            </label>
            <label>Quantité minimale (kg)<input type="number" value={form.minimumQuantity} onChange={(e) => setForm((f) => ({ ...f, minimumQuantity: Number(e.target.value) }))} /></label>
            <label>Capacité quotidienne (kg)<input type="number" value={form.maximumDailyQuantity} onChange={(e) => setForm((f) => ({ ...f, maximumDailyQuantity: Number(e.target.value) }))} /></label>
            <label>Disponible aujourd'hui (kg)<input type="number" value={form.availableQuantity} onChange={(e) => setForm((f) => ({ ...f, availableQuantity: Number(e.target.value) }))} /></label>
            <label>Rayon d'intervention (km)<input type="number" value={form.radiusKm} onChange={(e) => setForm((f) => ({ ...f, radiusKm: Number(e.target.value) }))} /></label>
            <label>Horaires<input value={form.openingHours} onChange={(e) => setForm((f) => ({ ...f, openingHours: e.target.value }))} /></label>
          </div>
          <div className="form-row">
            <button onClick={() => save.mutate()} disabled={save.isPending}><Factory size={16} /> Enregistrer la capacité</button>
          </div>
        </Panel>
      </div>
    </main>
  );
}

/** Historique de valorisation: réceptions confirmées + valeur créée. */
export function Valorization() {
  const receptions = useReceptions();
  if (receptions.isLoading) return <main className="dash"><Spinner label="Chargement…" /></main>;
  if (receptions.error) return <main className="dash"><ErrorState error={receptions.error} retry={() => receptions.refetch()} /></main>;
  const data = receptions.data ?? [];
  const totalAccepted = data.reduce((s, r) => s + Number(r.acceptedQuantity), 0);
  return (
    <main className="dash workspace">
      <div className="page-heading">
        <div>
          <div className="eyebrow">RÉSULTATS</div>
          <h1>Déclarations de valorisation</h1>
          <p>Le résultat final de chaque réception et la valeur effectivement créée.</p>
        </div>
      </div>
      <div className="kpis">
        <Kpi label="Réceptions" value={data.length} hint="Confirmées" />
        <Kpi label="Quantité utilisable" value={`${totalAccepted} kg`} hint="Acceptée" />
        <Kpi label="Quantité rejetée" value={`${data.reduce((s, r) => s + Number(r.rejectedQuantity), 0)} kg`} hint="Réorientée compost" tone="warning" />
        <Kpi label="Taux d'acceptation" value={`${data.length ? Math.round((totalAccepted / Math.max(1, data.reduce((s, r) => s + Number(r.receivedQuantity), 0))) * 100) : 0}%`} hint="Global" />
      </div>
      <section className="panel data-panel">
        {data.length === 0 ? (
          <EmptyState title="Aucune valorisation" hint="Confirmez un arrivage pour enregistrer votre première valorisation." />
        ) : (
          <div className="data-table">
            <div className="thead"><b>Lot</b><b>Reçu</b><b>Utilisable</b><b>Rejeté</b><b>Date</b></div>
            {data.map((r) => (
              <div key={r.id}>
                <strong>{r.mission?.wasteLot?.title ?? "—"}</strong>
                <span className="num">{Number(r.receivedQuantity)} kg</span>
                <span className="num tone-success">{Number(r.acceptedQuantity)} kg</span>
                <span className="num tone-warning">{Number(r.rejectedQuantity)} kg</span>
                <span>{fmtDateTime(r.confirmedAt)}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

/** Vue d'ensemble valorisateur. */
export function ValorizerOverview() {
  const { org } = useMyOrg();
  const proposals = useProposals();
  const missions = useMissions();
  const receptions = useReceptions();
  const capacities = useCapacities();
  if (proposals.isLoading || missions.isLoading) return <main className="dash"><Spinner label="Chargement…" /></main>;
  const pending = (proposals.data ?? []).filter((p) => p.status === "PENDING" && (!org || p.valorizerOrganizationId === org.id));
  const incoming = (missions.data ?? []).filter((m) => ["ACCEPTED", "STARTED", "PICKED_UP", "DELIVERED"].includes(m.status));
  const myCaps = (capacities.data ?? []).filter((c) => !org || c.organizationId === org.id);
  const available = myCaps.reduce((s, c) => s + Number(c.availableQuantity), 0);
  return (
    <main className="dash">
      <div className="kpis">
        <Kpi label="Lots proposés" value={pending.length} hint="En attente de réponse" tone={pending.length ? "warning" : "neutral"} />
        <Kpi label="Arrivages" value={incoming.length} hint="Missions en cours" />
        <Kpi label="Capacité restante" value={`${available} kg`} hint="Aujourd'hui" />
        <Kpi label="Réceptions" value={receptions.data?.length ?? 0} hint="Total confirmé" />
      </div>
      <div className="grid" style={{ gridTemplateColumns: "1fr" }}>
        <Panel title="Propositions en attente" subtitle="Réagissez vite : les lots sont périssables">
          {pending.length === 0 ? (
            <EmptyState title="Aucune proposition" hint="Le moteur IA vous notifiera dès qu'un lot correspond à vos capacités." />
          ) : (
            <div className="data-table">
              {pending.map((p) => (
                <div key={p.id}>
                  <strong>{p.wasteLot?.title}</strong>
                  <span>{p.scenario ? SCENARIO_LABEL[p.scenario.type] : ""}</span>
                  <span>{p.scenario ? fmtMoney(p.scenario.estimatedValue) : ""}</span>
                  <Badge tone="warning">En attente</Badge>
                  <span />
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </main>
  );
}
