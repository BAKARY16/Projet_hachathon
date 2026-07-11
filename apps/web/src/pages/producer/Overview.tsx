import React, { useState } from "react";
import { Link } from "react-router-dom";
import { BrainCircuit, PackagePlus } from "lucide-react";
import { useMyLots, useWallets } from "../../lib/queries";
import { Badge, EmptyState, ErrorState, Kpi, Panel, Spinner } from "../../components/ui";
import LotDetailModal from "../../components/LotDetail";
import MapView from "../../components/MapView";
import { fmtMoney, fmtQty, LOT_STATUS, riskTone } from "../../lib/format";

export default function ProducerOverview() {
  const lots = useMyLots();
  const wallets = useWallets();
  const [openLot, setOpenLot] = useState<string | null>(null);

  if (lots.isLoading) return <main className="dash"><Spinner label="Chargement de vos lots…" /></main>;
  if (lots.error) return <main className="dash"><ErrorState error={lots.error} retry={() => lots.refetch()} /></main>;

  const data = lots.data ?? [];
  const urgent = data.filter((l) => (l.riskScore ?? 0) >= 80 && !["VALORIZED", "CLOSED"].includes(l.status));
  const valorized = data.filter((l) => l.status === "VALORIZED");
  const totalKg = valorized.reduce((s, l) => s + Number(l.quantity), 0);
  const balance = (wallets.data ?? []).reduce((s, w) => s + Number(w.balance), 0);
  const recent = [...data].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6);

  return (
    <main className="dash">
      <div className="kpis">
        <Kpi label="Lots déclarés" value={data.length} hint={`${data.filter((l) => l.status === "DECLARED").length} en attente d'analyse`} />
        <Kpi label="Lots urgents" value={urgent.length} tone={urgent.length ? "danger" : "success"} hint="Risque ≥ 80/100" />
        <Kpi label="Quantité valorisée" value={`${totalKg.toLocaleString("fr-FR")} kg`} hint={`${valorized.length} lots aboutis`} />
        <Kpi label="Revenus simulés" value={fmtMoney(balance)} hint="Portefeuille" />
      </div>
      <div className="grid">
        <Panel
          title="Mes derniers lots"
          subtitle="Cliquez sur un lot pour son suivi détaillé"
          action={<Link to="/app/declare"><button><PackagePlus size={16} /> Déclarer</button></Link>}
          className="wide"
        >
          {recent.length === 0 ? (
            <EmptyState title="Aucun lot déclaré" hint="Commencez par déclarer votre premier invendu." />
          ) : (
            <div className="data-table">
              {recent.map((l) => (
                <div key={l.id} className="clickable" onClick={() => setOpenLot(l.id)}>
                  <strong>{l.title}</strong>
                  <span>{fmtQty(l.quantity, l.unit)}</span>
                  <span>{l.riskScore != null ? `Risque ${l.riskScore}/100` : "—"}</span>
                  <Badge tone={LOT_STATUS[l.status]?.tone ?? "neutral"}>{LOT_STATUS[l.status]?.label ?? l.status}</Badge>
                  <button className="row-action">Ouvrir</button>
                </div>
              ))}
            </div>
          )}
        </Panel>
        {urgent[0] ? (
          <Panel title="Diagnostic prioritaire" subtitle={urgent[0].title} action={<span className="badge badge-danger">URGENT</span>}>
            <div className="score"><b>{urgent[0].riskScore}</b><span>/100<br />risque de perte</span></div>
            <div className="recommend">
              <BrainCircuit />
              <div>
                <small>ORIENTATION IA</small>
                <strong>{urgent[0].scenarios?.[0]?.type ?? "En cours d'analyse"}</strong>
              </div>
            </div>
            <button onClick={() => setOpenLot(urgent[0]!.id)}>Voir le diagnostic</button>
          </Panel>
        ) : (
          <Panel title="Situation saine" subtitle="Aucun lot urgent">
            <EmptyState title="Tout est sous contrôle" hint="Aucun de vos lots ne dépasse le seuil de risque critique." />
          </Panel>
        )}
        <Panel title="Carte de mes lots" subtitle="Localisation en temps réel" className="wide">
          <MapView
            height={280}
            markers={data.map((l) => ({
              id: l.id, lat: l.latitude, lng: l.longitude,
              tone: riskTone(l.riskScore), label: l.declaredProduct,
              popup: `<b>${l.title}</b><br/>${LOT_STATUS[l.status]?.label ?? l.status}`,
            }))}
          />
        </Panel>
      </div>
      <LotDetailModal lotId={openLot} onClose={() => setOpenLot(null)} canRecalculate />
    </main>
  );
}
