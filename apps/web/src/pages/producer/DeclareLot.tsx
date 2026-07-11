import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BrainCircuit, LocateFixed } from "lucide-react";
import { api } from "../../lib/api";
import { useToast } from "../../state/toast";
import type { Lot } from "../../lib/types";
import LotDetailModal from "../../components/LotDetail";

const COMMUNES: Record<string, [number, number]> = {
  Marcory: [5.3027, -3.9827],
  Treichville: [5.2922, -4.0017],
  Cocody: [5.3548, -3.9875],
  Yopougon: [5.3316, -4.1028],
  Abobo: [5.43, -4.045],
  Adjamé: [5.37, -4.02],
  "Port-Bouët": [5.255, -3.998],
};

export default function DeclareLot() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { toast } = useToast();
  const [analyzedLot, setAnalyzedLot] = useState<string | null>(null);
  const [form, setForm] = useState({
    title: "",
    declaredProduct: "",
    category: "FRUIT_VEGETABLE",
    quantity: 50,
    unit: "KG",
    declaredCondition: "VERY_RIPE",
    remainingHours: 24,
    storageConditions: "Température ambiante, zone ventilée",
    donationAllowed: true,
    address: "",
    commune: "Marcory",
  });
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  const declare = useMutation({
    mutationFn: async () => {
      const [latitude, longitude] = COMMUNES[form.commune] ?? COMMUNES.Marcory!;
      const lot = await api.post<Lot>("/lots", {
        title: form.title || `${form.quantity} ${form.unit.toLowerCase()} de ${form.declaredProduct}`,
        declaredProduct: form.declaredProduct,
        category: form.category,
        quantity: Number(form.quantity),
        unit: form.unit,
        declaredCondition: form.declaredCondition,
        remainingHours: Number(form.remainingHours),
        storageConditions: form.storageConditions,
        donationAllowed: form.donationAllowed,
        address: form.address || `${form.commune}, Abidjan`,
        latitude,
        longitude,
      });
      // Enchaîner immédiatement le diagnostic IA (cœur du parcours métier).
      return api.post<Lot>(`/lots/${lot.id}/analyze`);
    },
    onSuccess: (lot) => {
      qc.invalidateQueries({ queryKey: ["lots"] });
      qc.invalidateQueries({ queryKey: ["notifications"] });
      toast("Lot déclaré et analysé par l'IA");
      setAnalyzedLot(lot.id);
    },
    onError: (e) => toast(e instanceof Error ? e.message : "Échec de la déclaration", "error"),
  });

  return (
    <main className="dash">
      <div className="form-head">
        <div className="eyebrow">NOUVELLE RESSOURCE</div>
        <h2>Déclarer un lot</h2>
        <p>Les informations permettront au moteur IA de déterminer la meilleure voie de valorisation.</p>
      </div>
      <form
        className="lot-form"
        onSubmit={(e) => { e.preventDefault(); declare.mutate(); }}
      >
        <section>
          <h3>1. Identification</h3>
          <div className="fields">
            <label>
              Nom du produit *
              <input required minLength={2} value={form.declaredProduct} onChange={(e) => set("declaredProduct", e.target.value)} placeholder="Ex. tomates très mûres" />
            </label>
            <label>
              Catégorie
              <select value={form.category} onChange={(e) => set("category", e.target.value)}>
                <option value="FRUIT_VEGETABLE">Fruits et légumes</option>
                <option value="NEAR_EXPIRY_FOOD">Proche de la péremption</option>
                <option value="ORGANIC_WASTE">Déchet organique</option>
              </select>
            </label>
            <label>
              Quantité *
              <input type="number" required min={1} value={form.quantity} onChange={(e) => set("quantity", Number(e.target.value))} />
            </label>
            <label>
              Unité
              <select value={form.unit} onChange={(e) => set("unit", e.target.value)}>
                <option value="KG">kg</option>
                <option value="LITER">litre</option>
                <option value="UNIT">unité</option>
                <option value="CRATE">caisse</option>
              </select>
            </label>
          </div>
        </section>
        <section>
          <h3>2. État et conservation</h3>
          <div className="fields">
            <label>
              État apparent
              <select value={form.declaredCondition} onChange={(e) => set("declaredCondition", e.target.value)}>
                <option value="FRESH">Frais</option>
                <option value="RIPE">Mûr</option>
                <option value="VERY_RIPE">Très mûr</option>
                <option value="NEAR_EXPIRY">Proche péremption</option>
                <option value="DEGRADED">Dégradé</option>
                <option value="UNKNOWN">Inconnu</option>
              </select>
            </label>
            <label>
              Heures restantes estimées
              <input type="number" min={1} value={form.remainingHours} onChange={(e) => set("remainingHours", Number(e.target.value))} />
            </label>
            <label className="full">
              Conditions de conservation
              <input value={form.storageConditions} onChange={(e) => set("storageConditions", e.target.value)} />
            </label>
            <label className="full" style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <input type="checkbox" checked={form.donationAllowed} onChange={(e) => set("donationAllowed", e.target.checked)} style={{ width: 18, height: 18 }} />
              Ce produit peut être donné (associations, banques alimentaires)
            </label>
          </div>
        </section>
        <section>
          <h3>3. Localisation</h3>
          <div className="fields">
            <label>
              Commune
              <select value={form.commune} onChange={(e) => set("commune", e.target.value)}>
                {Object.keys(COMMUNES).map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
            <label>
              Adresse précise
              <input value={form.address} onChange={(e) => set("address", e.target.value)} placeholder={`Marché de ${form.commune}, Abidjan`} />
            </label>
          </div>
          <p className="muted" style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <LocateFixed size={14} /> La géolocalisation est déduite de la commune sélectionnée.
          </p>
        </section>
        <button disabled={declare.isPending}>
          {declare.isPending ? "Analyse IA en cours…" : "Enregistrer et analyser avec l'IA"}
          <BrainCircuit size={18} className={declare.isPending ? "spin" : ""} />
        </button>
      </form>
      <LotDetailModal
        lotId={analyzedLot}
        onClose={() => { setAnalyzedLot(null); navigate("/app/lots"); }}
        canRecalculate
      />
    </main>
  );
}
