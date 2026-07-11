import { OpenAI } from "openai";
import { aiAnalysisSchema, AIAnalysisResult, AIAnalysisInput, AIProvider } from "./types.js";

const SYSTEM_PROMPT = `Tu es le moteur de diagnostic de Waste2Cash AI. Tu analyses un invendu alimentaire ou un déchet organique à partir des données déclarées et, si fournie, d'une photo.
Tu réponds UNIQUEMENT par un objet JSON valide correspondant exactement à ce schéma:
{
  "detectedProduct": string,
  "detectedCategory": "FRUIT_VEGETABLE" | "NEAR_EXPIRY_FOOD" | "ORGANIC_WASTE",
  "estimatedCondition": "FRESH" | "RIPE" | "VERY_RIPE" | "NEAR_EXPIRY" | "DEGRADED" | "SPOILED" | "UNKNOWN",
  "confidence": number entre 0 et 1,
  "edible": boolean,
  "transformable": boolean,
  "animalFeedEligible": boolean,
  "compostable": boolean,
  "contaminationRisk": "LOW" | "MEDIUM" | "HIGH",
  "estimatedRemainingHours": number,
  "warnings": string[]
}
Règles: ne JAMAIS déclarer qu'un produit est médicalement ou sanitairement sûr. En cas de doute sur l'état, baisse la confiance et ajoute un avertissement. Retourne uniquement le JSON, sans texte autour.`;

export class OpenAIProvider implements AIProvider {
  readonly mode = "openai" as const;
  private client: OpenAI;
  private model: string;
  private timeoutMs: number;

  constructor(apiKey?: string, opts?: { model?: string; timeoutMs?: number }) {
    this.client = new OpenAI({ apiKey: apiKey ?? process.env.OPENAI_API_KEY });
    // Modèle configurable via OPENAI_MODEL (ne plus coder le modèle en dur).
    this.model = opts?.model ?? process.env.OPENAI_MODEL ?? "gpt-4.1-mini";
    this.timeoutMs = opts?.timeoutMs ?? 20_000;
  }

  async analyze(input: AIAnalysisInput): Promise<AIAnalysisResult> {
    const declared = {
      declaredProduct: input.declaredProduct,
      category: input.category,
      quantity: input.quantity,
      declaredCondition: input.declaredCondition,
      remainingHours: input.remainingHours,
      storageConditions: input.storageConditions,
    };
    // Contenu multimodal: texte + image (URL ou data-URL base64) si disponible.
    const content: any[] = [
      { type: "text", text: `Données déclarées:\n${JSON.stringify(declared, null, 2)}` },
    ];
    const imageUrl = input.imageUrl ?? input.imageBase64;
    if (imageUrl) content.push({ type: "image_url", image_url: { url: imageUrl } });

    const resp: any = await this.client.chat.completions.create(
      {
        model: this.model,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content },
        ],
        response_format: { type: "json_object" },
        temperature: 0.2,
        max_tokens: 500,
      },
      { timeout: this.timeoutMs },
    );

    // Journaliser le coût logique (tokens) sans jamais enregistrer la clé.
    const usage = resp.usage;
    if (usage)
      console.log(
        JSON.stringify({
          level: "info",
          message: "ai.analyze",
          model: this.model,
          promptTokens: usage.prompt_tokens,
          completionTokens: usage.completion_tokens,
          totalTokens: usage.total_tokens,
          multimodal: Boolean(imageUrl),
        }),
      );

    const text = resp.choices?.[0]?.message?.content ?? "";
    const parsed = JSON.parse(text);
    return aiAnalysisSchema.parse(parsed);
  }
}
