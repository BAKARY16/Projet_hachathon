import { z } from "zod";

/** Résultat structuré de l'analyse multimodale (Module 1). Schéma strict validé côté backend. */
export const aiAnalysisSchema = z.object({
  detectedProduct: z.string(),
  detectedCategory: z.string(),
  estimatedCondition: z.string(),
  confidence: z.number().min(0).max(1),
  edible: z.boolean(),
  transformable: z.boolean(),
  animalFeedEligible: z.boolean(),
  compostable: z.boolean(),
  contaminationRisk: z.enum(["LOW", "MEDIUM", "HIGH"]),
  estimatedRemainingHours: z.number().nonnegative(),
  warnings: z.array(z.string()),
});
export type AIAnalysisResult = z.infer<typeof aiAnalysisSchema>;

/** Entrées de l'analyse. Toutes les données déclarées + image optionnelle (URL ou base64). */
export type AIAnalysisInput = {
  declaredProduct: string;
  category?: string;
  quantity: number;
  declaredCondition?: string;
  remainingHours?: number;
  storageConditions?: string;
  /** URL publique de l'image (http/https) transmise au modèle multimodal. */
  imageUrl?: string;
  /** Image encodée en base64 (data URL) si non hébergée. */
  imageBase64?: string;
};

export interface AIProvider {
  readonly mode: "openai" | "mock";
  analyze(input: AIAnalysisInput): Promise<AIAnalysisResult>;
}

/** Entrée du moteur de risque de perte (Module 2). */
export type RiskInput = {
  remainingHours: number;
  condition: string;
  quantity: number;
  storageConditions?: string;
  compatiblePartners?: number;
};

/** Contexte du lot fourni au moteur de valorisation (Module 3). */
export type ValorizationContext = {
  category: string;
  quantity: number;
  remainingHours: number;
  edible: boolean;
  transformable: boolean;
  animalFeedEligible: boolean;
  compostable: boolean;
  contaminationRisk: "LOW" | "MEDIUM" | "HIGH";
  /** Distance moyenne aux partenaires en km (défaut 8). */
  distanceKm?: number;
  /** Nombre de partenaires compatibles disponibles (influe sur la probabilité d'acceptation). */
  availablePartners?: number;
};

export type ScenarioKind =
  | "QUICK_SALE"
  | "DONATION"
  | "FOOD_TRANSFORMATION"
  | "ANIMAL_FEED"
  | "COMPOST"
  | "BIOGAS";

export type ScenarioEvaluation = {
  scenario: ScenarioKind;
  sanitaryCompatible: boolean;
  economicValue: number;
  acceptanceProbability: number;
  urgencyCompatibility: number;
  distanceScore: number;
  environmentalImpact: number;
  socialImpact: number;
  estimatedValue: number;
  estimatedCost: number;
  finalScore: number;
  reasons: string[];
};

/** Pondérations configurables du score final (Module 3). Somme = 1. */
export type ScenarioWeights = {
  economicValue: number;
  acceptanceProbability: number;
  urgencyCompatibility: number;
  distanceScore: number;
  environmentalImpact: number;
  socialImpact: number;
};

/** Pourcentages configurables de partage de valeur (section 7), pilotables depuis l'admin. */
export type DistributionConfig = {
  producerPercent: number;
  valorizerPercent: number;
  platformPercent: number;
  sanitationFundPercent: number;
};
