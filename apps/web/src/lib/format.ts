/** Formatage et libellés français pour toutes les valeurs du backend. */
export const fmtMoney = (v: string | number) =>
  `${Math.round(Number(v)).toLocaleString("fr-FR")} FCFA`;

export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });

export const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

export const fmtQty = (q: string | number, unit: string) =>
  `${Number(q).toLocaleString("fr-FR")} ${({ KG: "kg", LITER: "L", UNIT: "unités", CRATE: "caisses" } as Record<string, string>)[unit] ?? unit.toLowerCase()}`;

export const LOT_STATUS: Record<string, { label: string; tone: Tone }> = {
  DECLARED: { label: "Déclaré", tone: "neutral" },
  ANALYZED: { label: "Analysé", tone: "info" },
  ORIENTED: { label: "Orienté", tone: "info" },
  PROPOSAL_SENT: { label: "Proposition envoyée", tone: "info" },
  MISSION_CREATED: { label: "Mission créée", tone: "success" },
  COLLECTOR_EN_ROUTE: { label: "Collecteur en route", tone: "warning" },
  PICKED_UP: { label: "Récupéré", tone: "warning" },
  DELIVERED: { label: "Livré", tone: "success" },
  VALORIZED: { label: "Valorisé", tone: "success" },
  CLOSED: { label: "Clôturé", tone: "neutral" },
  BLOCKED: { label: "Bloqué", tone: "danger" },
};

export const MISSION_STATUS: Record<string, { label: string; tone: Tone }> = {
  AVAILABLE: { label: "Disponible", tone: "info" },
  ACCEPTED: { label: "Acceptée", tone: "info" },
  STARTED: { label: "En route", tone: "warning" },
  ARRIVED: { label: "Sur place", tone: "warning" },
  PICKED_UP: { label: "Chargée", tone: "warning" },
  DELIVERED: { label: "Livrée", tone: "success" },
  COMPLETED: { label: "Terminée", tone: "success" },
  CANCELLED: { label: "Annulée", tone: "neutral" },
  INCIDENT: { label: "Incident", tone: "danger" },
};

export const PROPOSAL_STATUS: Record<string, { label: string; tone: Tone }> = {
  PENDING: { label: "En attente", tone: "warning" },
  ACCEPTED: { label: "Acceptée", tone: "success" },
  REJECTED: { label: "Refusée", tone: "danger" },
  EXPIRED: { label: "Expirée", tone: "neutral" },
  CANCELLED: { label: "Annulée", tone: "neutral" },
};

export const SCENARIO_LABEL: Record<string, string> = {
  QUICK_SALE: "Vente rapide",
  DONATION: "Don alimentaire",
  FOOD_TRANSFORMATION: "Transformation alimentaire",
  ANIMAL_FEED: "Alimentation animale",
  COMPOST: "Compostage",
  BIOGAS: "Biogaz",
};

export const CATEGORY_LABEL: Record<string, string> = {
  FRUIT_VEGETABLE: "Fruits et légumes",
  NEAR_EXPIRY_FOOD: "Proche péremption",
  ORGANIC_WASTE: "Déchet organique",
};

export const CONDITION_LABEL: Record<string, string> = {
  FRESH: "Frais",
  RIPE: "Mûr",
  VERY_RIPE: "Très mûr",
  NEAR_EXPIRY: "Proche péremption",
  DEGRADED: "Dégradé",
  SPOILED: "Avarié",
  UNKNOWN: "Inconnu",
};

export const ORG_TYPE_LABEL: Record<string, string> = {
  PRODUCER: "Producteur",
  TRANSFORMER: "Unité de transformation",
  CHARITY: "Association caritative",
  FARM: "Ferme d'élevage",
  COMPOSTER: "Composteur",
  BIOGAS: "Producteur de biogaz",
  PLATFORM: "Plateforme",
  AUTHORITY: "Autorité",
  LOGISTICS: "Logistique",
};

export const ROLE_LABEL: Record<string, string> = {
  PRODUCER: "Producteur",
  COLLECTOR: "Collecteur",
  VALORIZER: "Valorisateur",
  PLATFORM_ADMIN: "Administration",
  AUTHORITY: "Autorité",
};

export type Tone = "success" | "info" | "warning" | "danger" | "neutral";

export const riskTone = (score?: number | null): Tone =>
  score == null ? "neutral" : score >= 80 ? "danger" : score >= 55 ? "warning" : "success";

export const initials = (name: string) =>
  name.split(" ").map((x) => x[0]).slice(0, 2).join("").toUpperCase();

/** Étapes du cycle de vie d'un lot pour la timeline de suivi. */
export const LOT_TIMELINE = [
  "DECLARED", "ANALYZED", "PROPOSAL_SENT", "MISSION_CREATED",
  "PICKED_UP", "DELIVERED", "VALORIZED", "CLOSED",
] as const;
