import React, { useEffect } from "react";
import { Loader2, X, Inbox } from "lucide-react";
import type { Tone } from "../lib/format";

export function Panel({ title, subtitle, action, children, className = "" }: {
  title?: string; subtitle?: string; action?: React.ReactNode; children: React.ReactNode; className?: string;
}) {
  return (
    <section className={`panel ${className}`}>
      {(title || action) && (
        <div className="panel-title">
          <div>
            {title && <h3>{title}</h3>}
            {subtitle && <p>{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Kpi({ label, value, hint, tone }: { label: string; value: React.ReactNode; hint?: string; tone?: Tone }) {
  return (
    <div className="kpi">
      <span>{label}</span>
      <strong className={tone ? `tone-${tone}` : ""}>{value}</strong>
      {hint && <small>{hint}</small>}
    </div>
  );
}

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: React.ReactNode }) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="loading">
      <Loader2 className="spin" size={22} />
      {label && <span>{label}</span>}
    </div>
  );
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="empty">
      <Inbox size={30} />
      <b>{title}</b>
      {hint && <span>{hint}</span>}
    </div>
  );
}

export function ErrorState({ error, retry }: { error: unknown; retry?: () => void }) {
  const msg = error instanceof Error ? error.message : "Erreur inattendue";
  return (
    <div className="empty error-state">
      <b>Impossible de charger les données</b>
      <span>{msg}</span>
      {retry && <button className="ghost" onClick={retry}>Réessayer</button>}
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide }: {
  open: boolean; onClose: () => void; title: string; children: React.ReactNode; wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? "wide" : ""}`} role="dialog" aria-modal>
        <header>
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Fermer"><X size={17} /></button>
        </header>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

export function Progress({ value, tone = "success" }: { value: number; tone?: Tone }) {
  return (
    <div className="progress">
      <i className={`tone-bg-${tone}`} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}

/** Timeline verticale de suivi (statuts d'un lot ou d'une mission). */
export function Timeline({ steps, current }: { steps: { key: string; label: string }[]; current: string }) {
  const idx = steps.findIndex((s) => s.key === current);
  return (
    <div className="timeline">
      {steps.map((s, i) => (
        <div key={s.key} className={`tl-step ${i < idx ? "done" : i === idx ? "now" : ""}`}>
          <i />
          <span>{s.label}</span>
        </div>
      ))}
    </div>
  );
}

/** Cercle de score (risque / confiance). */
export function ScoreRing({ value, label, tone }: { value: number; label: string; tone: Tone }) {
  const deg = Math.round((value / 100) * 360);
  return (
    <div className={`ring ring-${tone}`} style={{ ["--deg" as string]: `${deg}deg` }}>
      <b>{value}</b>
      <span>{label}</span>
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder = "Rechercher…" }: {
  value: string; onChange: (v: string) => void; placeholder?: string;
}) {
  return <input className="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />;
}
