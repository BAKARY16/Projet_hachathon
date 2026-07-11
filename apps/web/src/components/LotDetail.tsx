import React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, BrainCircuit, KeyRound, RefreshCcw } from "lucide-react";
import { api } from "../lib/api";
import { useLot } from "../lib/queries";
import { useToast } from "../state/toast";
import {
  Badge, Modal, ScoreRing, Spinner, Timeline,
} from "./ui";
import MapView from "./MapView";
import {
  CATEGORY_LABEL, CONDITION_LABEL, fmtDateTime, fmtMoney, fmtQty,
  LOT_STATUS, LOT_TIMELINE, riskTone, SCENARIO_LABEL,
} from "../lib/format";

/** Fiche complète d'un lot: suivi, diagnostic IA, scénarios, journal des décisions. */
export default function LotDetailModal({ lotId, onClose, canRecalculate = false }: {
  lotId: string | null;
  onClose: () => void;
  canRecalculate?: boolean;
}) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data: lot, isLoading } = useLot(lotId ?? undefined);
  const recalc = useMutation({
    mutationFn: () => api.post(`/lots/${lotId}/recalculate`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["lots"] });
      toast("Nouveau diagnostic IA généré");
    },
    onError: (e) => toast(e instanceof Error ? e.message : "Échec de l'analyse", "error"),
  });

  const analysis = lot?.analyses?.[lot.analyses.length - 1];
  const mission = lot?.missions?.[0];
  const timelineSteps = LOT_TIMELINE.map((k) => ({ key: k, label: LOT_STATUS[k]?.label ?? k }));
  const currentStep = lot && LOT_TIMELINE.includes(lot.status as (typeof LOT_TIMELINE)[number]) ? lot.status : "DECLARED";

  return (
    <Modal open={!!lotId} onClose={onClose} title={lot?.title ?? "Détail du lot"} wide>
      {isLoading || !lot ? (
        <Spinner label="Chargement du lot…" />
      ) : (
        <div className="stack">
          <div className="row-between">
            <Badge tone={LOT_STATUS[lot.status]?.tone ?? "neutral"}>{LOT_STATUS[lot.status]?.label ?? lot.status}</Badge>
            {canRecalculate && (
              <button className="ghost" onClick={() => recalc.mutate()} disabled={recalc.isPending}>
                <RefreshCcw size={15} className={recalc.isPending ? "spin" : ""} />
                {recalc.isPending ? "Analyse en cours…" : "Relancer le diagnostic IA"}
              </button>
            )}
          </div>

          <div className="detail-grid">
            <div><small>PRODUIT DÉCLARÉ</small><b>{lot.declaredProduct}</b></div>
            <div><small>PRODUIT DÉTECTÉ (IA)</small><b>{lot.detectedProduct ?? "—"}</b></div>
            <div><small>CATÉGORIE</small><b>{CATEGORY_LABEL[lot.category] ?? lot.category}</b></div>
            <div><small>QUANTITÉ</small><b>{fmtQty(lot.quantity, lot.unit)}</b></div>
            <div><small>ÉTAT DÉCLARÉ</small><b>{CONDITION_LABEL[lot.declaredCondition] ?? lot.declaredCondition}</b></div>
            <div><small>ÉTAT ESTIMÉ (IA)</small><b>{lot.estimatedCondition ? CONDITION_LABEL[lot.estimatedCondition] : "—"}</b></div>
            <div><small>HEURES RESTANTES</small><b>{lot.remainingHours ?? "—"} h</b></div>
            <div><small>ADRESSE</small><b>{lot.address}</b></div>
          </div>

          {(lot.riskScore != null || analysis) && (
            <section className="panel">
              <div className="panel-title">
                <div>
                  <h3><BrainCircuit size={17} /> Diagnostic Waste2Cash AI</h3>
                  {analysis && <p>Confiance {(analysis.confidence * 100).toFixed(0)}% · Contamination {analysis.contaminationRisk}</p>}
                </div>
                {analysis?.requiresHumanReview && <Badge tone="warning">Revue humaine requise</Badge>}
              </div>
              <div style={{ display: "flex", gap: 24, alignItems: "center", flexWrap: "wrap" }}>
                {lot.riskScore != null && (
                  <ScoreRing value={lot.riskScore} label="risque de perte" tone={riskTone(lot.riskScore)} />
                )}
                {analysis && (
                  <div className="detail-grid" style={{ flex: 1, minWidth: 220 }}>
                    <div><small>CONSOMMABLE</small><b>{analysis.edible ? "Oui" : "Non"}</b></div>
                    <div><small>TRANSFORMABLE</small><b>{analysis.transformable ? "Oui" : "Non"}</b></div>
                    <div><small>ALIMENTATION ANIMALE</small><b>{analysis.animalFeedEligible ? "Oui" : "Non"}</b></div>
                    <div><small>COMPOSTABLE</small><b>{analysis.compostable ? "Oui" : "Non"}</b></div>
                  </div>
                )}
              </div>
              <p className="warning-note">
                <AlertTriangle size={16} />
                Le diagnostic est une aide à la décision et ne remplace pas un contrôle sanitaire humain.
              </p>
            </section>
          )}

          {(lot.scenarios?.length ?? 0) > 0 && (
            <section className="panel">
              <div className="panel-title"><div><h3>Scénarios de valorisation</h3><p>Classés par le moteur IA</p></div></div>
              {lot.scenarios!.map((s) => (
                <div key={s.id} className={`scenario-row ${s.rank === 1 ? "top" : ""}`}>
                  <span className="rank">#{s.rank}</span>
                  <div className="s-name">
                    <b>{SCENARIO_LABEL[s.type] ?? s.type}</b>
                    <span>
                      {s.partnerOrganization?.name ?? "Partenaire à identifier"} · valeur estimée {fmtMoney(s.estimatedValue)}
                    </span>
                  </div>
                  <Badge tone={s.status === "PROPOSED" ? "info" : s.status === "ACCEPTED" ? "success" : s.status === "REJECTED" ? "danger" : "neutral"}>
                    {s.status}
                  </Badge>
                  <span className="s-score">{Math.round(s.finalScore)}</span>
                </div>
              ))}
            </section>
          )}

          <div className="workspace-grid">
            <section className="panel">
              <div className="panel-title"><div><h3>Suivi du lot</h3></div></div>
              <Timeline steps={timelineSteps} current={currentStep} />
              {mission?.pickupCode && ["MISSION_CREATED", "COLLECTOR_EN_ROUTE"].includes(lot.status) && (
                <>
                  <p className="muted" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <KeyRound size={14} /> Code de collecte à remettre au collecteur :
                  </p>
                  <div className="code-box">
                    {mission.pickupCode.split("").map((c, i) => <b key={i}>{c}</b>)}
                  </div>
                </>
              )}
            </section>
            <section className="panel">
              <div className="panel-title"><div><h3>Localisation</h3></div></div>
              <MapView
                height={230}
                markers={[{ id: lot.id, lat: lot.latitude, lng: lot.longitude, tone: riskTone(lot.riskScore), label: lot.declaredProduct, popup: `<b>${lot.title}</b><br/>${lot.address}` }]}
              />
            </section>
          </div>

          {(lot.decisions?.length ?? 0) > 0 && (
            <section className="panel">
              <div className="panel-title"><div><h3>Journal des décisions</h3><p>Traçabilité complète du moteur IA</p></div></div>
              {lot.decisions!.map((d) => (
                <div key={d.id} className="scenario-row">
                  <span className="rank" style={{ fontSize: 10 }}>{d.action.split("_")[0]}</span>
                  <div className="s-name">
                    <b>{d.action.replaceAll("_", " ")}</b>
                    <span>{d.reason}</span>
                  </div>
                  <span className="muted">{fmtDateTime(d.createdAt)}</span>
                  <span />
                </div>
              ))}
            </section>
          )}
        </div>
      )}
    </Modal>
  );
}
