import { PrismaClient, OrganizationType, UserRole, WasteCategory, WasteCondition, QuantityUnit, WasteLotStatus, ScenarioType, ScenarioStatus } from "@prisma/client";
import bcrypt from "bcryptjs";
const prisma = new PrismaClient();
const people = [
  ["Awa Koné","producer@waste2cash.demo",UserRole.PRODUCER], ["Moussa Traoré","collector@waste2cash.demo",UserRole.COLLECTOR],
  ["Fatou Diarra","valorizer@waste2cash.demo",UserRole.VALORIZER], ["Koffi N'Guessan","admin@waste2cash.demo",UserRole.PLATFORM_ADMIN],
  ["Aminata Coulibaly","authority@waste2cash.demo",UserRole.AUTHORITY]
] as const;
const orgs = [
  ["Marché Frais Marcory",OrganizationType.PRODUCER,"Marché de Marcory",5.3027,-3.9827,"Marcory"],
  ["Sauces d'Abidjan",OrganizationType.TRANSFORMER,"Zone 3, Treichville",5.2922,-4.0017,"Treichville"],
  ["Cœur Solidaire",OrganizationType.CHARITY,"Riviera 2",5.3548,-3.9875,"Cocody"],
  ["Ferme Espoir",OrganizationType.FARM,"Niangon",5.3316,-4.1028,"Yopougon"],
  ["Compost Vert",OrganizationType.COMPOSTER,"PK 18",5.4300,-4.0450,"Abobo"],
  ["BioGaz Ivoire",OrganizationType.BIOGAS,"Vridi",5.2550,-3.9980,"Port-Bouët"],
  ["Mairie d'Adjamé",OrganizationType.AUTHORITY,"Boulevard Nangui Abrogoua",5.3700,-4.0200,"Adjamé"]
] as const;
async function main(){
  const passwordHash = await bcrypt.hash("Password123!", 12);
  await prisma.walletTransaction.deleteMany(); await prisma.wallet.deleteMany(); await prisma.incident.deleteMany(); await prisma.reception.deleteMany(); await prisma.collectionMission.deleteMany(); await prisma.valueDistribution.deleteMany(); await prisma.decisionLog.deleteMany(); await prisma.proposal.deleteMany(); await prisma.valorizationScenario.deleteMany(); await prisma.aIAnalysis.deleteMany(); await prisma.wasteLot.deleteMany(); await prisma.partnerCapacity.deleteMany(); await prisma.organizationMember.deleteMany(); await prisma.organization.deleteMany(); await prisma.refreshToken.deleteMany(); await prisma.notification.deleteMany(); await prisma.user.deleteMany(); await prisma.platformSetting.deleteMany();
  const users = new Map<string,string>(); for(const [fullName,email,role] of people){ const u=await prisma.user.create({data:{fullName,email,passwordHash,role}}); users.set(email,u.id); }
  const organizations = new Map<string,string>(); for(const [name,type,address,latitude,longitude,commune] of orgs){ const o=await prisma.organization.create({data:{name,type,address,latitude,longitude,commune,verified:true}}); organizations.set(name,o.id); }
  await prisma.organizationMember.createMany({data:[{userId:users.get("producer@waste2cash.demo")!,organizationId:organizations.get("Marché Frais Marcory")!,role:UserRole.PRODUCER},{userId:users.get("valorizer@waste2cash.demo")!,organizationId:organizations.get("Sauces d'Abidjan")!,role:UserRole.VALORIZER}]});
  for(const name of ["Sauces d'Abidjan","Cœur Solidaire","Ferme Espoir","Compost Vert","BioGaz Ivoire"]){ await prisma.partnerCapacity.create({data:{organizationId:organizations.get(name)!,acceptedCategory:WasteCategory.FRUIT_VEGETABLE,minimumQuantity:5,maximumDailyQuantity:500,availableQuantity:name==="Sauces d'Abidjan"?320:200,radiusKm:35,openingHours:"07:00-18:00",active:true}}); }
  const lotData = [["50 kg de tomates très mûres","tomates",50,WasteCondition.VERY_RIPE,20],["Bananes proches de la perte","bananes",80,WasteCondition.NEAR_EXPIRY,36],["Mangues invendues","mangues",120,WasteCondition.RIPE,48],["Restes végétaux du restaurant","restes végétaux",35,WasteCondition.DEGRADED,12],["Pommes de terre dégradées","pommes de terre",60,WasteCondition.DEGRADED,24]] as const;
  let tomatoId=""; for(const [title,product,quantity,condition,hours] of lotData){ const lot=await prisma.wasteLot.create({data:{producerOrganizationId:organizations.get("Marché Frais Marcory")!,title,declaredProduct:product,detectedProduct:product,category:product==="restes végétaux"?WasteCategory.ORGANIC_WASTE:WasteCategory.FRUIT_VEGETABLE,quantity,unit:QuantityUnit.KG,declaredCondition:condition,estimatedCondition:condition,remainingHours:hours,storageConditions:"Température ambiante, zone ventilée",donationAllowed:true,address:"Marché de Marcory, Abidjan",latitude:5.3027,longitude:-3.9827,status:product==="tomates"?WasteLotStatus.ANALYZED:WasteLotStatus.DECLARED,aiConfidence:product==="tomates"?0.89:null,riskScore:product==="tomates"?91:null}}); if(product==="tomates") tomatoId=lot.id; }
  await prisma.aIAnalysis.create({data:{wasteLotId:tomatoId,rawResponse:{detectedProduct:"tomates",estimatedRemainingHours:20,warnings:[]},detectedCategory:WasteCategory.FRUIT_VEGETABLE,estimatedCondition:WasteCondition.VERY_RIPE,edible:true,transformable:true,animalFeedEligible:false,compostable:true,contaminationRisk:"LOW",confidence:0.89,requiresHumanReview:false}});
  const scenarios=[[ScenarioType.FOOD_TRANSFORMATION,92,32000,2500,"Sauces d'Abidjan"],[ScenarioType.DONATION,78,8000,2200,"Cœur Solidaire"],[ScenarioType.COMPOST,42,2500,1800,"Compost Vert"]] as const; let rank=1,recommendedScenarioId=""; for(const [type,score,value,cost,partner] of scenarios){ const created=await prisma.valorizationScenario.create({data:{wasteLotId:tomatoId,type,partnerOrganizationId:organizations.get(partner),economicScore:type===ScenarioType.FOOD_TRANSFORMATION?95:45,logisticsScore:85,urgencyScore:94,environmentalScore:88,socialScore:80,acceptanceProbability:type===ScenarioType.FOOD_TRANSFORMATION?.93:.8,finalScore:score,estimatedValue:value,estimatedCost:cost,rank,status:rank===1?ScenarioStatus.RECOMMENDED:ScenarioStatus.CANDIDATE}}); if(rank===1)recommendedScenarioId=created.id; rank++; }
  await prisma.proposal.create({data:{wasteLotId:tomatoId,scenarioId:recommendedScenarioId,valorizerOrganizationId:organizations.get("Sauces d'Abidjan")!,status:"PENDING",expiresAt:new Date(Date.now()+24*60*60*1000)}});
  await prisma.platformSetting.create({data:{key:"value_distribution",value:{producerPercent:25,valorizerPercent:55,platformPercent:8,sanitationFundPercent:4,collectorMode:"fixed_or_calculated"}}});
  console.log(`Seed terminé: ${people.length} utilisateurs, ${orgs.length} organisations, ${lotData.length} lots.`);
}
main().catch(console.error).finally(()=>prisma.$disconnect());
