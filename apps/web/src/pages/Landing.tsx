import React from "react";
import { Link } from "react-router-dom";
import {
  Activity, ArrowRight, BrainCircuit, CheckCircle2, Factory, Package,
  Recycle, Route, ShieldCheck, Sparkles, Truck, Wallet,
} from "lucide-react";

function Metric({ n, l }: { n: string; l: string }) {
  return (
    <div>
      <strong>{n}</strong>
      <span>{l}</span>
    </div>
  );
}

function Actor({ i: Icon, t, d }: { i: React.ComponentType<{ size?: number }>; t: string; d: string }) {
  return (
    <article>
      <Icon />
      <h3>{t}</h3>
      <p>{d}</p>
      <Link to="/login">
        Découvrir <ArrowRight size={15} />
      </Link>
    </article>
  );
}

export default function Landing() {
  return (
    <>
      <header className="top">
        <div className="brand">
          <span><Recycle size={21} /></span>
          Waste2Cash <b>AI</b>
        </div>
        <nav>
          <a href="#process">Fonctionnement</a>
          <a href="#actors">Acteurs</a>
          <a href="#impact">Impact</a>
        </nav>
        <Link to="/login"><button className="ghost">Se connecter</button></Link>
      </header>
      <main className="landing">
        <section className="hero">
          <div>
            <div className="eyebrow">
              <Sparkles size={16} /> L'intelligence au service du zéro déchet
            </div>
            <h1>
              Transformons chaque invendu <em>en valeur.</em>
            </h1>
            <p>
              Waste2Cash AI analyse les surplus, choisit leur meilleure destination
              et organise leur valorisation avant qu'ils ne deviennent une source de pollution.
            </p>
            <div className="actions">
              <Link to="/login">
                <button>
                  Déclarer une ressource <ArrowRight size={18} />
                </button>
              </Link>
              <a href="#process">Découvrir le fonctionnement</a>
            </div>
            <div className="trust">
              <ShieldCheck /> Diagnostic explicable · Traçabilité complète · Paiements simulés
            </div>
          </div>
          <div className="hero-card">
            <div className="scan">
              <BrainCircuit />
              <span>DIAGNOSTIC IA</span>
              <b>91%</b>
            </div>
            <h3>Tomates très mûres</h3>
            <p>50 kg · Marcory · Action sous 24h</p>
            <div className="recommend">
              <CheckCircle2 />
              <div>
                <small>MEILLEURE ORIENTATION</small>
                <strong>Transformation en sauce</strong>
              </div>
            </div>
            <div className="flow">
              <span>Déclaré</span>
              <i />
              <span>Analysé</span>
              <i />
              <span>Orienté</span>
            </div>
          </div>
        </section>
        <section id="impact" className="metrics">
          <Metric n="12,4 t" l="valorisées" />
          <Metric n="2,8 M" l="FCFA récupérés" />
          <Metric n="380" l="missions générées" />
          <Metric n="26" l="partenaires actifs" />
        </section>
        <small className="simulated">Données de démonstration simulées</small>
        <section id="process" className="section">
          <div className="eyebrow">LE CYCLE WASTE2CASH</div>
          <h2>De l'invendu à l'impact, sans friction.</h2>
          <div className="steps">
            {([
              [Package, "Déclarer"],
              [BrainCircuit, "Analyser"],
              [Route, "Orienter"],
              [Truck, "Collecter"],
              [Factory, "Valoriser"],
              [Wallet, "Répartir"],
            ] as const).map(([Icon, t], i) => (
              <div className="step" key={t}>
                <b>0{i + 1}</b>
                <Icon />
                <span>{t}</span>
              </div>
            ))}
          </div>
        </section>
        <section id="actors" className="section">
          <div className="eyebrow">UN ÉCOSYSTÈME GAGNANT</div>
          <h2>Une plateforme, quatre leviers d'action.</h2>
          <div className="actor-grid">
            <Actor i={Package} t="Producteurs" d="Déclarez vos surplus et récupérez de la valeur." />
            <Actor i={Truck} t="Collecteurs" d="Accédez aux missions et développez vos revenus." />
            <Actor i={Factory} t="Valorisateurs" d="Sécurisez des ressources adaptées à vos capacités." />
            <Actor i={Activity} t="Autorités" d="Pilotez la salubrité grâce aux données territoriales." />
          </div>
        </section>
      </main>
      <footer>
        <div className="brand">
          <span><Recycle size={20} /></span>
          Waste2Cash AI
        </div>
        <p>Infrastructure numérique de valorisation circulaire · Abidjan, Côte d'Ivoire</p>
      </footer>
    </>
  );
}
