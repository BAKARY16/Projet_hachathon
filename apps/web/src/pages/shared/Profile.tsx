import React from "react";
import { ShieldCheck } from "lucide-react";
import { useMe } from "../../lib/queries";
import { ErrorState, Spinner } from "../../components/ui";
import { fmtDate, initials, ORG_TYPE_LABEL, ROLE_LABEL } from "../../lib/format";

/** Profil réel de l'utilisateur connecté et de son organisation. */
export default function ProfilePage() {
  const me = useMe();
  if (me.isLoading) return <main className="dash"><Spinner label="Chargement du profil…" /></main>;
  if (me.error || !me.data) return <main className="dash"><ErrorState error={me.error} retry={() => me.refetch()} /></main>;
  const u = me.data;
  const org = u.memberships[0]?.organization;

  return (
    <main className="dash workspace">
      <div className="page-heading">
        <div>
          <div className="eyebrow">MON COMPTE</div>
          <h1>Profil et organisation</h1>
          <p>Vos informations sur le réseau Waste2Cash AI.</p>
        </div>
      </div>
      <div className="profile-layout">
        <section className="panel profile-card">
          <div className="avatar">{initials(u.fullName)}</div>
          <h3>{u.fullName}</h3>
          <p>{ROLE_LABEL[u.role] ?? u.role}</p>
          <span className="verified">
            <ShieldCheck size={15} /> {u.status === "ACTIVE" ? "Compte actif" : u.status}
          </span>
          <p className="muted" style={{ marginTop: 12 }}>Membre depuis le {fmtDate(u.createdAt)}</p>
        </section>
        <section className="panel">
          <h3>Informations générales</h3>
          <div className="detail-grid">
            <div><small>NOM COMPLET</small><b>{u.fullName}</b></div>
            <div><small>ADRESSE E-MAIL</small><b>{u.email}</b></div>
            <div><small>TÉLÉPHONE</small><b>{u.phone ?? "Non renseigné"}</b></div>
            <div><small>RÔLE</small><b>{ROLE_LABEL[u.role]}</b></div>
          </div>
          {org ? (
            <>
              <h3 style={{ marginTop: 22 }}>Organisation</h3>
              <div className="detail-grid">
                <div><small>NOM</small><b>{org.name}</b></div>
                <div><small>TYPE</small><b>{ORG_TYPE_LABEL[org.type] ?? org.type}</b></div>
                <div><small>ADRESSE</small><b>{org.address}</b></div>
                <div><small>COMMUNE</small><b>{org.commune}</b></div>
                <div><small>STATUT</small><b>{org.verified ? "Vérifiée ✓" : "En attente de vérification"}</b></div>
              </div>
            </>
          ) : (
            <p className="warning-note">Aucune organisation rattachée à ce compte.</p>
          )}
        </section>
      </div>
    </main>
  );
}
