import {
  aiAnalysisSchema,
  AIProvider,
  AIAnalysisResult,
  AIAnalysisInput,
  RiskInput,
  ValorizationContext,
  ScenarioEvaluation,
  ScenarioKind,
  ScenarioWeights,
  DistributionConfig,
} from "./types.js";

export type {
  RiskInput,
  AIAnalysisInput,
  ValorizationContext,
  ScenarioEvaluation,
  ScenarioKind,
  ScenarioWeights,
  DistributionConfig,
} from "./types.js";
export { aiAnalysisSchema } from "./types.js";
export type { AIAnalysisResult, AIProvider } from "./types.js";
export { OpenAIProvider } from "./openai.js";

/* ------------------------------------------------------------------ *
 * MODULE 1 — Fallback simulé déterministe (aucune clé OpenAI requise) *
 * ------------------------------------------------------------------ */
export class MockAIProvider implements AIProvider {
  readonly mode = "mock" as const;
  async analyze(input: AIAnalysisInput): Promise<AIAnalysisResult> {
    const product = input.declaredProduct.toLowerCase();
    const hours = input.remainingHours ?? 24;
    const isWaste = product.includes("reste") || input.category === "ORGANIC_WASTE";
    const isTomato = product.includes("tomate");
    const degraded = /dégrad|degrad|pourri|abîm|abim/.test(product);
    const condition = isTomato
      ? "VERY_RIPE"
      : degraded
        ? "DEGRADED"
        : isWaste
          ? "DEGRADED"
          : "NEAR_EXPIRY";
    const contaminationRisk = isWaste || degraded ? "MEDIUM" : "LOW";
    const warnings: string[] = [];
    if (contaminationRisk !== "LOW") warnings.push("État dégradé: contrôle sanitaire humain recommandé.");
    return aiAnalysisSchema.parse({
      detectedProduct: product,
      detectedCategory: isWaste ? "ORGANIC_WASTE" : "FRUIT_VEGETABLE",
      estimatedCondition: condition,
      confidence: isTomato ? 0.89 : degraded ? 0.68 : 0.82,
      edible: !isWaste && !degraded,
      transformable: !isWaste && !degraded,
      animalFeedEligible: !isWaste && degraded === false ? false : true,
      compostable: true,
      contaminationRisk,
      estimatedRemainingHours: hours,
      warnings,
    });
  }
}

/**
 * Wrapper résilient (section 13): tente OpenAI puis bascule sur le fallback simulé
 * en cas d'erreur, de timeout ou de réponse invalide. Ne jette jamais.
 */
export async function resilientAnalyze(
  primary: AIProvider,
  input: AIAnalysisInput,
  fallback: AIProvider = new MockAIProvider(),
): Promise<{ result: AIAnalysisResult; usedFallback: boolean; mode: string }> {
  try {
    return { result: await primary.analyze(input), usedFallback: false, mode: primary.mode };
  } catch (err) {
    console.log(
      JSON.stringify({ level: "warn", message: "ai.fallback", reason: String(err instanceof Error ? err.message : err) }),
    );
    return { result: await fallback.analyze(input), usedFallback: true, mode: fallback.mode };
  }
}

/* ------------------------------------------------------------------ *
 * MODULE 2 — Score de risque de perte (0..100) + explication          *
 * ------------------------------------------------------------------ */
export function calculateRisk(i: RiskInput) {
  const reasons: string[] = [];
  let score = 20;
  if (i.remainingHours < 12) {
    score += 38;
    reasons.push("Durée restante critique (< 12 heures)");
  } else if (i.remainingHours < 24) {
    score += 30;
    reasons.push("Durée restante inférieure à 24 heures");
  } else if (i.remainingHours < 48) {
    score += 18;
  }
  if (i.condition === "VERY_RIPE" || i.condition === "DEGRADED" || i.condition === "SPOILED") {
    score += 25;
    reasons.push("Produit très périssable");
  }
  if (i.quantity > 40) {
    score += 10;
    reasons.push("Quantité supérieure à la demande locale immédiate");
  }
  if ((i.storageConditions ?? "").toLowerCase().includes("ambiante")) {
    score += 8;
    reasons.push("Conservation à température ambiante");
  }
  if ((i.compatiblePartners ?? 0) < 2) {
    score += 7;
    reasons.push("Peu de valorisateurs compatibles à proximité");
  }
  return { score: Math.min(100, score), reasons };
}

/* ------------------------------------------------------------------ *
 * MODULE 3 — Moteur de valorisation dynamique                         *
 * ------------------------------------------------------------------ */
export const DEFAULT_WEIGHTS: ScenarioWeights = {
  economicValue: 0.25,
  acceptanceProbability: 0.2,
  urgencyCompatibility: 0.2,
  distanceScore: 0.15,
  environmentalImpact: 0.1,
  socialImpact: 0.1,
};

type Profile = {
  valuePerKg: number;
  econ: number;
  env: number;
  soc: number;
  baseAccept: number;
  speed: number;
  baseCost: number;
};

const PROFILES: Record<ScenarioKind, Profile> = {
  QUICK_SALE: { valuePerKg: 400, econ: 78, env: 55, soc: 45, baseAccept: 62, speed: 90, baseCost: 1500 },
  FOOD_TRANSFORMATION: { valuePerKg: 640, econ: 95, env: 82, soc: 70, baseAccept: 88, speed: 80, baseCost: 1800 },
  DONATION: { valuePerKg: 150, econ: 40, env: 72, soc: 100, baseAccept: 85, speed: 85, baseCost: 1600 },
  ANIMAL_FEED: { valuePerKg: 120, econ: 45, env: 78, soc: 60, baseAccept: 70, speed: 75, baseCost: 1400 },
  COMPOST: { valuePerKg: 55, econ: 22, env: 95, soc: 50, baseAccept: 95, speed: 70, baseCost: 1200 },
  BIOGAS: { valuePerKg: 80, econ: 30, env: 92, soc: 55, baseAccept: 80, speed: 65, baseCost: 1300 },
};

const clamp = (n: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, n));

/** Porte de compatibilité sanitaire par scénario, à partir des drapeaux d'analyse. */
function sanitaryGate(k: ScenarioKind, c: ValorizationContext): boolean {
  const highRisk = c.contaminationRisk === "HIGH";
  switch (k) {
    case "QUICK_SALE":
      return c.edible && c.contaminationRisk === "LOW";
    case "FOOD_TRANSFORMATION":
      return c.edible && c.transformable && !highRisk;
    case "DONATION":
      return c.edible && c.contaminationRisk === "LOW";
    case "ANIMAL_FEED":
      return c.animalFeedEligible && !highRisk;
    case "COMPOST":
      return c.compostable;
    case "BIOGAS":
      return c.compostable;
    default:
      return false;
  }
}

/**
 * Évalue les 6 scénarios pour un lot donné et retourne la liste triée par score final
 * décroissant. Chaque score est dérivé du contexte (état, urgence, quantité, distance,
 * partenaires disponibles) — plus aucune valeur codée en dur.
 */
export function evaluateScenarios(
  ctx: ValorizationContext,
  weights: ScenarioWeights = DEFAULT_WEIGHTS,
): ScenarioEvaluation[] {
  const distanceKm = ctx.distanceKm ?? 8;
  const partners = ctx.availablePartners ?? 1;
  const urgent = ctx.remainingHours < 24;
  const distanceScore = clamp(100 - distanceKm * 2, 20, 100);

  const evals = (Object.keys(PROFILES) as ScenarioKind[]).map((k): ScenarioEvaluation => {
    const p = PROFILES[k]!;
    const compatible = sanitaryGate(k, ctx);
    const reasons: string[] = [];

    // Valeur économique estimée: valeur/kg pondérée par l'état du produit.
    const conditionFactor = ctx.contaminationRisk === "MEDIUM" ? 0.85 : 1;
    const estimatedValue = Math.round(p.valuePerKg * ctx.quantity * conditionFactor);
    const estimatedCost = Math.round(p.baseCost + distanceKm * 90);

    // Urgence: les filières rapides sont favorisées quand il reste peu de temps.
    const urgencyCompatibility = clamp(urgent ? p.speed : p.speed * 0.9 + 8);
    // Acceptation: profil de base ajusté par la disponibilité des partenaires.
    let acceptanceProbability = p.baseAccept / 100;
    if (partners <= 0) acceptanceProbability *= 0.4;
    else if (partners === 1) acceptanceProbability *= 0.9;
    acceptanceProbability = Math.min(0.98, acceptanceProbability);

    const economicValue = clamp(p.econ * conditionFactor);
    const finalScore = compatible
      ? Math.round(
          economicValue * weights.economicValue +
            acceptanceProbability * 100 * weights.acceptanceProbability +
            urgencyCompatibility * weights.urgencyCompatibility +
            distanceScore * weights.distanceScore +
            p.env * weights.environmentalImpact +
            p.soc * weights.socialImpact,
        )
      : 0;

    if (compatible) {
      if (k === "FOOD_TRANSFORMATION") reasons.push("Le produit reste transformable et conserve un maximum de valeur");
      if (k === "DONATION") reasons.push("Produit encore consommable: fort impact social");
      if (k === "ANIMAL_FEED") reasons.push("Éligible à l'alimentation animale");
      if (k === "COMPOST" || k === "BIOGAS") reasons.push("Filière de sécurité toujours disponible");
      if (urgent) reasons.push("Compatible avec une action sous 24 heures");
    } else {
      reasons.push("Écarté: incompatibilité sanitaire ou état du produit");
    }

    return {
      scenario: k,
      sanitaryCompatible: compatible,
      economicValue,
      acceptanceProbability,
      urgencyCompatibility,
      distanceScore,
      environmentalImpact: p.env,
      socialImpact: p.soc,
      estimatedValue,
      estimatedCost,
      finalScore,
      reasons,
    };
  });

  return evals.sort((a, b) => b.finalScore - a.finalScore);
}

/**
 * MODULE 4 — Cascade de réorientation. Retourne le prochain scénario compatible
 * après échec/refus/expiration du scénario courant, en suivant l'ordre de priorité
 * FOOD_TRANSFORMATION → DONATION → ANIMAL_FEED → COMPOST → BIOGAS.
 */
export function nextFallbackScenario(
  current: ScenarioKind,
  evaluations: ScenarioEvaluation[],
): ScenarioEvaluation | undefined {
  return evaluations
    .filter((e) => e.sanitaryCompatible && e.scenario !== current && e.finalScore > 0)
    .sort((a, b) => b.finalScore - a.finalScore)[0];
}

/** Compat rétro: scoring simple à partir de métriques déjà calculées. */
export type Scenario = {
  scenario: string;
  economicValue: number;
  acceptanceProbability: number;
  urgencyCompatibility: number;
  distanceScore: number;
  environmentalImpact: number;
  socialImpact: number;
};
export function scoreScenarios(items: Scenario[]) {
  return items
    .map((x) => ({
      ...x,
      score: Math.round(
        x.economicValue * 0.25 +
          x.acceptanceProbability * 0.2 +
          x.urgencyCompatibility * 0.2 +
          x.distanceScore * 0.15 +
          x.environmentalImpact * 0.1 +
          x.socialImpact * 0.1,
      ),
    }))
    .sort((a, b) => b.score - a.score);
}

/* ------------------------------------------------------------------ *
 * SECTION 7 — Partage de valeur configurable                          *
 * ------------------------------------------------------------------ */
export const DEFAULT_DISTRIBUTION: DistributionConfig = {
  producerPercent: 25,
  valorizerPercent: 55,
  platformPercent: 8,
  sanitationFundPercent: 4,
};

/**
 * Répartit la valeur nette (gross - logistique) selon les pourcentages configurables.
 * Le collecteur reçoit le reliquat de la valeur nette (part laissée par les autres
 * pourcentages), ce qui garantit l'invariant: somme des parts === net.
 */
export function distributeValue(
  gross: number,
  logistics: number,
  config: DistributionConfig = DEFAULT_DISTRIBUTION,
) {
  const net = Math.max(0, gross - logistics);
  const producer = Math.round((net * config.producerPercent) / 100);
  const valorizer = Math.round((net * config.valorizerPercent) / 100);
  const platform = Math.round((net * config.platformPercent) / 100);
  const sanitation = Math.round((net * config.sanitationFundPercent) / 100);
  const collector = net - producer - valorizer - platform - sanitation;
  return { net, producer, collector, valorizer, platform, sanitation };
}
