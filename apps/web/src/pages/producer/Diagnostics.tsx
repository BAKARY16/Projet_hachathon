import React, { useState } from "react";
import { BrainCircuit } from "lucide-react";
import { useMyLots } from "../../lib/queries";
import { Badge, EmptyState, ErrorState, ScoreRing, Spinner } from "../../components/ui";
import LotDetailModal from "../../components/LotDetail";
import { riskTone, SCENARIO_LABEL } from "../../lib/format";

/** Vue dédiée aux diagnostics IA de tous les lots du producteur. */
export default function Diagnostics() {
  const lots = useMyLots();
  const [openLot, setOpenLot] = useState<string | null>(null);

  if (lots.isLoading) return <main className="dash"><Spinner label="Chargement des diagnostics…" /></main>;
  if (lots.error) return <main className="dash"><ErrorState error={lots.error} retry={() => lots.refetch()} /></main>;

  const analyzed = (lots.data ?? []).filter((l) => l.riskScore != null);

  return (
    <main className="dash workspace">
      <div className="page-heading">
        <div>
          <div className="eyebrow">INTELLIGENCE ARTIFICIELLE</div>
          <h1>Diagnostics Waste2Cash AI</h1>
          <p>Comprenez le risque, l'urgence et les orientations recommandées pour chaque lot.</p>
        </div>
      </div>
      {analyzed.length === 0 ? (
        <section className="panel">
          <EmptyState title="Aucun diagnostic disponible" hint="Déclarez un lot : l'analyse IA est lancée automatiquement." />
        </section>
      ) : (
        <div className="review-grid">
          {analyzed.map((l) => {
            const top = l.scenarios?.[0];
            return (
              <article key={l.id} className="panel">
                <div className="row-between">
                  <Badge tone={riskTone(l.riskScore)}>
                    {l.riskScore! >= 80 ? "URGENT" : l.riskScore! >= 55 ? "À SURVEILLER" : "MAÎTRISÉ"}
                  </Badge>
                  <span className="muted">Confiance {(Number(l.aiConfidence ?? 0) * 100).toFixed(0)}%</span>
                </div>
                <ScoreRing value={l.riskScore!} label="risque de perte" tone={riskTone(l.riskScore)} />
                <h3>{l.title}</h3>
                {top && (
                  <div className="recommend">
                    <BrainCircuit />
                    <div>
                      <small>RECOMMANDATION</small>
                      <strong>{SCENARIO_LABEL[top.type] ?? top.type}</strong>
                    </div>
                  </div>
                )}
                <button onClick={() => setOpenLot(l.id)}>Diagnostic complet</button>
              </article>
            );
          })}
        </div>
      )}
      <LotDetailModal lotId={openLot} onClose={() => setOpenLot(null)} canRecalculate />
    </main>
  );
}
