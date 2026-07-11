/** Types miroir des réponses du backend (apps/api). */
export type Role = "PRODUCER" | "COLLECTOR" | "VALORIZER" | "PLATFORM_ADMIN" | "AUTHORITY";

export type SessionUser = { id: string; fullName: string; email: string; role: Role };

export type Organization = {
  id: string; name: string; type: string; address: string;
  latitude: number; longitude: number; commune: string; verified: boolean;
};

export type Me = SessionUser & {
  phone?: string | null; status: string; createdAt: string;
  memberships: { role: Role; organization: Organization }[];
};

export type Scenario = {
  id: string; wasteLotId: string; type: string; partnerOrganizationId?: string | null;
  partnerOrganization?: Organization | null;
  economicScore: number; logisticsScore: number; urgencyScore: number;
  environmentalScore: number; socialScore: number; acceptanceProbability: number;
  finalScore: number; estimatedValue: string; estimatedCost: string; rank: number; status: string;
};

export type Analysis = {
  id: string; wasteLotId: string; detectedCategory: string; estimatedCondition: string;
  edible: boolean; transformable: boolean; animalFeedEligible: boolean; compostable: boolean;
  contaminationRisk: string; confidence: number; requiresHumanReview: boolean; createdAt: string;
  rawResponse?: { warnings?: string[] };
  wasteLot?: Lot;
};

export type Lot = {
  id: string; title: string; declaredProduct: string; detectedProduct?: string | null;
  category: string; quantity: string; unit: string; declaredCondition: string;
  estimatedCondition?: string | null; remainingHours?: number | null;
  storageConditions?: string | null; donationAllowed: boolean;
  address: string; latitude: number; longitude: number; imageUrl?: string | null;
  status: string; aiConfidence?: number | null; riskScore?: number | null;
  createdAt: string; producerOrganizationId: string;
  producerOrganization?: Organization;
  scenarios?: Scenario[]; analyses?: Analysis[]; missions?: Mission[];
  proposals?: Proposal[]; decisions?: Decision[]; distributions?: Distribution[];
};

export type Proposal = {
  id: string; wasteLotId: string; scenarioId: string; valorizerOrganizationId: string;
  status: string; expiresAt: string; respondedAt?: string | null; createdAt: string;
  wasteLot?: Lot; scenario?: Scenario; valorizerOrganization?: Organization;
};

export type Mission = {
  id: string; wasteLotId: string; collectorId?: string | null;
  pickupAddress: string; destinationAddress: string;
  pickupLatitude: number; pickupLongitude: number;
  destinationLatitude: number; destinationLongitude: number;
  distanceKm: number; estimatedDurationMinutes: number; rewardAmount: string;
  pickupCode?: string | null; status: string;
  startedAt?: string | null; pickedUpAt?: string | null; deliveredAt?: string | null;
  createdAt: string; wasteLot?: Lot; collector?: SessionUser | null;
};

export type Distribution = {
  id: string; wasteLotId: string; grossValue: string; logisticsCost: string;
  producerAmount: string; collectorAmount: string; valorizerAmount: string;
  platformFee: string; sanitationFundAmount: string; currency: string; status: string; createdAt: string;
};

export type Wallet = {
  id: string; ownerType: string; ownerId: string; balance: string; currency: string;
  transactions: WalletTx[];
};

export type WalletTx = {
  id: string; type: string; amount: string; description: string;
  reference?: string | null; createdAt: string;
};

export type Notif = {
  id: string; title: string; message: string; type: "INFO" | "SUCCESS" | "WARNING" | "URGENT";
  read: boolean; createdAt: string;
};

export type Capacity = {
  id: string; organizationId: string; acceptedCategory: string;
  minimumQuantity: string; maximumDailyQuantity: string; availableQuantity: string;
  radiusKm: number; active: boolean; openingHours?: string | null;
  organization?: Organization;
};

export type Decision = {
  id: string; action: string; previousScenario?: string | null; selectedScenario?: string | null;
  reason: string; metadata?: Record<string, unknown> | null; createdAt: string;
};

export type AdminDashboard = {
  lots: number; missions: number; users: number; urgent: number;
  recoveredValue: number; aiMode: "openai" | "mock";
};

export type DistributionSettings = {
  producerPercent: number; valorizerPercent: number;
  platformPercent: number; sanitationFundPercent: number;
};
