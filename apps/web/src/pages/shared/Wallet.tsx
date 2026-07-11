import React from "react";
import { Wallet as WalletIcon } from "lucide-react";
import { useWallets } from "../../lib/queries";
import { EmptyState, ErrorState, Kpi, Spinner } from "../../components/ui";
import { fmtDateTime, fmtMoney } from "../../lib/format";

/** Portefeuille simulé: soldes réels (user + organisations) et historique des transactions. */
export default function WalletPage() {
  const wallets = useWallets();
  if (wallets.isLoading) return <main className="dash"><Spinner label="Chargement du portefeuille…" /></main>;
  if (wallets.error) return <main className="dash"><ErrorState error={wallets.error} retry={() => wallets.refetch()} /></main>;

  const xs = wallets.data ?? [];
  const balance = xs.reduce((s, w) => s + Number(w.balance), 0);
  const txs = xs.flatMap((w) => w.transactions).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const credits = txs.filter((t) => t.type === "CREDIT" || t.type === "BONUS");

  return (
    <main className="dash workspace">
      <div className="wallet-hero">
        <div>
          <small>SOLDE DISPONIBLE · SIMULÉ</small>
          <strong>{Math.round(balance).toLocaleString("fr-FR")} <em>FCFA</em></strong>
          <span>{txs.length} transaction(s) enregistrée(s)</span>
        </div>
        <WalletIcon size={54} />
      </div>
      <div className="kpis">
        <Kpi label="Gains cumulés" value={fmtMoney(credits.reduce((s, t) => s + Number(t.amount), 0))} hint="Crédits + primes" />
        <Kpi label="Opérations" value={txs.length} hint="Historique complet" />
        <Kpi label="Portefeuilles" value={xs.length} hint="Personnel + organisation" />
        <Kpi label="Devise" value="XOF" hint="Franc CFA" />
      </div>
      <section className="panel data-panel">
        {txs.length === 0 ? (
          <EmptyState title="Aucune transaction" hint="Vos gains apparaîtront après la première valorisation aboutie." />
        ) : (
          <div className="data-table">
            <div className="thead"><b>Description</b><b>Référence</b><b>Date</b><b>Type</b><b>Montant</b></div>
            {txs.map((t) => (
              <div key={t.id}>
                <strong>{t.description}</strong>
                <span className="muted">{t.reference?.slice(-8) ?? "—"}</span>
                <span>{fmtDateTime(t.createdAt)}</span>
                <span>{t.type === "CREDIT" ? "Crédit" : t.type === "BONUS" ? "Prime" : t.type}</span>
                <span className={`num ${t.type === "DEBIT" ? "tone-danger" : "tone-success"}`}>
                  {t.type === "DEBIT" ? "−" : "+"}{fmtMoney(t.amount)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
