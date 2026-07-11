import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useMyLots } from "../../lib/queries";
import { Badge, EmptyState, ErrorState, SearchInput, Spinner } from "../../components/ui";
import LotDetailModal from "../../components/LotDetail";
import { CATEGORY_LABEL, fmtDate, fmtQty, LOT_STATUS } from "../../lib/format";

export default function MyLots() {
  const lots = useMyLots();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [openLot, setOpenLot] = useState<string | null>(null);

  const filtered = useMemo(() => {
    let xs = lots.data ?? [];
    if (q) xs = xs.filter((l) => `${l.title} ${l.declaredProduct}`.toLowerCase().includes(q.toLowerCase()));
    if (status) xs = xs.filter((l) => l.status === status);
    return [...xs].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [lots.data, q, status]);

  if (lots.isLoading) return <main className="dash"><Spinner label="Chargement…" /></main>;
  if (lots.error) return <main className="dash"><ErrorState error={lots.error} retry={() => lots.refetch()} /></main>;

  return (
    <main className="dash workspace">
      <div className="page-heading">
        <div>
          <div className="eyebrow">ESPACE PRODUCTEUR</div>
          <h1>Mes lots déclarés</h1>
          <p>Suivez chaque ressource, de la déclaration à la valorisation.</p>
        </div>
        <Link to="/app/declare"><button>+ Déclarer un lot</button></Link>
      </div>
      <section className="panel data-panel">
        <div className="table-tools">
          <SearchInput value={q} onChange={setQ} />
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Tous les statuts</option>
            {Object.entries(LOT_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
          <span className="muted" style={{ alignSelf: "center" }}>{filtered.length} lot(s)</span>
        </div>
        {filtered.length === 0 ? (
          <EmptyState title="Aucun lot trouvé" hint="Modifiez vos filtres ou déclarez une nouvelle ressource." />
        ) : (
          <div className="data-table">
            <div className="thead">
              <b>Ressource</b>
              <b>Catégorie</b>
              <b>Déclaré le</b>
              <b>Statut</b>
              <b>Action</b>
            </div>
            {filtered.map((l) => (
              <div key={l.id} className="clickable" onClick={() => setOpenLot(l.id)}>
                <strong>{l.title}<br /><span className="muted">{fmtQty(l.quantity, l.unit)}</span></strong>
                <span>{CATEGORY_LABEL[l.category] ?? l.category}</span>
                <span>{fmtDate(l.createdAt)}</span>
                <Badge tone={LOT_STATUS[l.status]?.tone ?? "neutral"}>{LOT_STATUS[l.status]?.label ?? l.status}</Badge>
                <button className="row-action">Ouvrir</button>
              </div>
            ))}
          </div>
        )}
      </section>
      <LotDetailModal lotId={openLot} onClose={() => setOpenLot(null)} canRecalculate />
    </main>
  );
}
