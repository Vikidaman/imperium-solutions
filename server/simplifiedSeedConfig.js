import { US_STATES_CATALOG } from "../src/data/usStatesData.js";

export const SIMPLIFIED_60_GOODS = [
  // 1-8 Mining & Metals
  { id: 1, name: "Rare Earth Metals", sector: "Industry & Manufacturing GDP", era: "Semi-conductors", basePrice: 2400, inputs: ["Machine Tools & Machinery", "Chemicals & Explosives"] },
  { id: 2, name: "Iron Ore", sector: "Industry & Manufacturing GDP", era: "Iron Tools", basePrice: 450, inputs: ["Machine Tools & Machinery"] },
  { id: 3, name: "Copper", sector: "Industry & Manufacturing GDP", era: "Iron Tools", basePrice: 780, inputs: ["Machine Tools & Machinery"] },
  { id: 4, name: "Aluminium", sector: "Industry & Manufacturing GDP", era: "Tools", basePrice: 920, inputs: ["Machine Tools & Machinery", "Electricity & Grid"] },
  { id: 5, name: "Gold & Precious Metals", sector: "Industry & Manufacturing GDP", era: "Wooden Tools", basePrice: 3800, inputs: ["Machine Tools & Machinery"] },
  { id: 6, name: "Lead & Heavy Metals", sector: "Industry & Manufacturing GDP", era: "Iron Tools", basePrice: 520, inputs: ["Machine Tools & Machinery"] },
  { id: 7, name: "Lithium & Batteries", sector: "Industry & Manufacturing GDP", era: "Tools", basePrice: 1950, inputs: ["Rare Earth Metals", "Chemicals & Explosives"] },
  { id: 8, name: "Silicon & Quartz", sector: "Industry & Manufacturing GDP", era: "Semi-conductors", basePrice: 850, inputs: ["Machine Tools & Machinery", "Electricity & Grid"] },

  // 9-15 Energy & Fuels
  { id: 9, name: "Coal & Carbon", sector: "Industry & Manufacturing GDP", era: "Iron Tools", basePrice: 380, inputs: ["Machine Tools & Machinery"] },
  { id: 10, name: "Stone & Minerals", sector: "Industry & Manufacturing GDP", era: "Stone Tools", basePrice: 280, inputs: ["Machine Tools & Machinery"] },
  { id: 11, name: "Crude Oil", sector: "Industry & Manufacturing GDP", era: "Tools", basePrice: 950, inputs: ["Machine Tools & Machinery"] },
  { id: 12, name: "Refined Petroleum & Fuels", sector: "Industry & Manufacturing GDP", era: "Tools", basePrice: 1350, inputs: ["Crude Oil", "Chemicals & Explosives"] },
  { id: 13, name: "Natural Gas", sector: "Industry & Manufacturing GDP", era: "Tools", basePrice: 720, inputs: ["Machine Tools & Machinery"] },
  { id: 14, name: "Uranium & Nuclear", sector: "Industry & Manufacturing GDP", era: "Atomic", basePrice: 4200, inputs: ["Machine Tools & Machinery", "Chemicals & Explosives"] },
  { id: 15, name: "Electricity & Grid", sector: "Industry & Manufacturing GDP", era: "Tools", basePrice: 650, inputs: ["Coal & Carbon", "Refined Petroleum & Fuels", "Heavy Engines & Turbines"] },

  // 16-27 Agriculture, Food & Livestock
  { id: 16, name: "Water", sector: "Agricultural Sector GDP", era: "Wooden Tools", basePrice: 150, inputs: [] },
  { id: 17, name: "Grain", sector: "Agricultural Sector GDP", era: "Wooden Tools", basePrice: 320, inputs: ["Water", "Fertilizer & Agrochem"] },
  { id: 18, name: "Fresh Produce", sector: "Agricultural Sector GDP", era: "Wooden Tools", basePrice: 360, inputs: ["Water", "Fertilizer & Agrochem"] },
  { id: 19, name: "Fruit & Cash Crops", sector: "Agricultural Sector GDP", era: "Wooden Tools", basePrice: 480, inputs: ["Water", "Fertilizer & Agrochem"] },
  { id: 20, name: "Sugar & Confectionery", sector: "Agricultural Sector GDP", era: "Wooden Tools", basePrice: 410, inputs: ["Water", "Fertilizer & Agrochem"] },
  { id: 21, name: "Coffee & Tea", sector: "Agricultural Sector GDP", era: "Wooden Tools", basePrice: 560, inputs: ["Water"] },
  { id: 22, name: "Tobacco & Spirits", sector: "Agricultural Sector GDP", era: "Wooden Tools", basePrice: 680, inputs: ["Water", "Sugar & Confectionery"] },
  { id: 23, name: "Cotton & Natural Fibres", sector: "Agricultural Sector GDP", era: "Wooden Tools", basePrice: 440, inputs: ["Water", "Fertilizer & Agrochem"] },
  { id: 24, name: "Rubber & Polymers", sector: "Agricultural Sector GDP", era: "Tools", basePrice: 890, inputs: ["Refined Petroleum & Fuels"] },
  { id: 25, name: "Meat & Livestock", sector: "Agricultural Sector GDP", era: "Wooden Tools", basePrice: 750, inputs: ["Grain", "Water"] },
  { id: 26, name: "Fisheries & Seafood", sector: "Agricultural Sector GDP", era: "Wooden Tools", basePrice: 620, inputs: ["Ships & Marine Vessels"] },
  { id: 27, name: "Dairy Products", sector: "Agricultural Sector GDP", era: "Wooden Tools", basePrice: 490, inputs: ["Meat & Livestock"] },

  // 28-36 Heavy Industry, Materials & Metallurgy
  { id: 28, name: "Wood & Timber", sector: "Industry & Manufacturing GDP", era: "Wooden Tools", basePrice: 310, inputs: ["Machine Tools & Machinery"] },
  { id: 29, name: "Paper & Publishing", sector: "Industry & Manufacturing GDP", era: "Wooden Tools", basePrice: 540, inputs: ["Wood & Timber", "Chemicals & Explosives"] },
  { id: 30, name: "Steel & Iron", sector: "Industry & Manufacturing GDP", era: "Tools", basePrice: 1100, inputs: ["Iron Ore", "Coal & Carbon"] },
  { id: 31, name: "Construction Materials", sector: "Industry & Manufacturing GDP", era: "Stone Tools", basePrice: 680, inputs: ["Stone & Minerals", "Steel & Iron", "Wood & Timber"] },
  { id: 32, name: "Glass & Ceramics", sector: "Industry & Manufacturing GDP", era: "Stone Tools", basePrice: 510, inputs: ["Silicon & Quartz", "Coal & Carbon"] },
  { id: 33, name: "Industrial Hardware & Pipes", sector: "Industry & Manufacturing GDP", era: "Tools", basePrice: 840, inputs: ["Steel & Iron", "Copper"] },
  { id: 34, name: "Plastics & Synthetics", sector: "Industry & Manufacturing GDP", era: "Tools", basePrice: 970, inputs: ["Refined Petroleum & Fuels", "Chemicals & Explosives"] },
  { id: 35, name: "Machine Tools & Machinery", sector: "Industry & Manufacturing GDP", era: "Tools", basePrice: 1650, inputs: ["Steel & Iron", "Industrial Hardware & Pipes"] },
  { id: 36, name: "Heavy Engines & Turbines", sector: "Industry & Manufacturing GDP", era: "Tools", basePrice: 2200, inputs: ["Steel & Iron", "Copper", "Machine Tools & Machinery"] },

  // 37-46 High-Tech, Electronics & Transport
  { id: 37, name: "Semiconductors & Chips", sector: "Industry & Manufacturing GDP", era: "Semi-conductors", basePrice: 2800, inputs: ["Silicon & Quartz", "Rare Earth Metals", "Gold & Precious Metals"] },
  { id: 38, name: "Computers & Electronics", sector: "Industry & Manufacturing GDP", era: "Internet", basePrice: 2600, inputs: ["Semiconductors & Chips", "Lithium & Batteries", "Plastics & Synthetics"] },
  { id: 39, name: "Telecommunications & Optics", sector: "Office & Corporate Services GDP", era: "Internet", basePrice: 1850, inputs: ["Computers & Electronics", "Glass & Ceramics"] },
  { id: 40, name: "Electrical Consumer Appliances", sector: "Industry & Manufacturing GDP", era: "Tools", basePrice: 1200, inputs: ["Steel & Iron", "Copper", "Plastics & Synthetics"] },
  { id: 41, name: "Apparel & Footwear", sector: "Industry & Manufacturing GDP", era: "Wooden Tools", basePrice: 580, inputs: ["Cotton & Natural Fibres", "Rubber & Polymers"] },
  { id: 42, name: "Automobiles & Transport Equipment", sector: "Industry & Manufacturing GDP", era: "Tools", basePrice: 2400, inputs: ["Steel & Iron", "Heavy Engines & Turbines", "Rubber & Polymers", "Glass & Ceramics"] },
  { id: 43, name: "Railways & Rolling Stock", sector: "Industry & Manufacturing GDP", era: "Tools", basePrice: 2900, inputs: ["Steel & Iron", "Heavy Engines & Turbines"] },
  { id: 44, name: "Ships & Marine Vessels", sector: "Industry & Manufacturing GDP", era: "Wooden Tools", basePrice: 3200, inputs: ["Steel & Iron", "Heavy Engines & Turbines", "Wood & Timber"] },
  { id: 45, name: "Aerospace & Aviation", sector: "Industry & Manufacturing GDP", era: "Internet", basePrice: 4100, inputs: ["Aluminium", "Heavy Engines & Turbines", "Computers & Electronics"] },
  { id: 46, name: "Spacecraft & Propulsion", sector: "Industry & Manufacturing GDP", era: "Space Age", basePrice: 6500, inputs: ["Aluminium", "Rare Earth Metals", "Computers & Electronics", "Uranium & Nuclear"] },

  // 47-48 Defense & Armaments
  { id: 47, name: "Small Arms & Munitions", sector: "Industry & Manufacturing GDP", era: "Iron Tools", basePrice: 1100, inputs: ["Steel & Iron", "Chemicals & Explosives"] },
  { id: 48, name: "Heavy Armaments & Artillery", sector: "Industry & Manufacturing GDP", era: "Tools", basePrice: 3800, inputs: ["Steel & Iron", "Heavy Engines & Turbines", "Chemicals & Explosives", "Computers & Electronics"] },

  // 49-60 Health, Consumer & Public Services
  { id: 49, name: "Chemicals & Explosives", sector: "Industry & Manufacturing GDP", era: "Tools", basePrice: 920, inputs: ["Refined Petroleum & Fuels", "Stone & Minerals"] },
  { id: 50, name: "Fertilizer & Agrochem", sector: "Agricultural Sector GDP", era: "Tools", basePrice: 670, inputs: ["Chemicals & Explosives", "Natural Gas"] },
  { id: 51, name: "Solar & Clean Energy", sector: "Industry & Manufacturing GDP", era: "Internet", basePrice: 1750, inputs: ["Silicon & Quartz", "Aluminium", "Lithium & Batteries"] },
  { id: 52, name: "Pharmaceuticals & Medicine", sector: "Office & Corporate Services GDP", era: "Tools", basePrice: 2100, inputs: ["Chemicals & Explosives", "Water"] },
  { id: 53, name: "Medical Technology & Services", sector: "Hospitality & Tourist Services GDP", era: "Internet", basePrice: 2500, inputs: ["Pharmaceuticals & Medicine", "Computers & Electronics"] },
  { id: 54, name: "Processed Foods & Hospitality", sector: "Hospitality & Tourist Services GDP", era: "Wooden Tools", basePrice: 850, inputs: ["Grain", "Meat & Livestock", "Sugar & Confectionery"] },
  { id: 55, name: "Retail, Trade & Logistics", sector: "Office & Corporate Services GDP", era: "Wooden Tools", basePrice: 1100, inputs: ["Automobiles & Transport Equipment", "Paper & Publishing"] },
  { id: 56, name: "Housing & Real Estate", sector: "Hospitality & Tourist Services GDP", era: "Stone Tools", basePrice: 1800, inputs: ["Construction Materials", "Glass & Ceramics", "Electricity & Grid"] },
  { id: 57, name: "Media, Internet & Software", sector: "Office & Corporate Services GDP", era: "Internet", basePrice: 2300, inputs: ["Computers & Electronics", "Telecommunications & Optics"] },
  { id: 58, name: "Banking & Financial Services", sector: "Office & Corporate Services GDP", era: "Wooden Tools", basePrice: 2900, inputs: ["Media, Internet & Software", "Gold & Precious Metals"] },
  { id: 59, name: "Public Administration & Governance", sector: "Office & Corporate Services GDP", era: "Wooden Tools", basePrice: 1400, inputs: ["Paper & Publishing", "Banking & Financial Services"] },
  { id: 60, name: "Controlled & Illicit Goods", sector: "Hospitality & Tourist Services GDP", era: "Wooden Tools", basePrice: 3200, inputs: ["Chemicals & Explosives", "Water"] }
];

export const FUNDING_TIERS = {
  underfunded: {
    id: "underfunded",
    label: "Underfunded",
    budgetCostPct: -0.004,
    tierScore: 0,
  },
  standard: {
    id: "standard",
    label: "Standard",
    budgetCostPct: 0.0,
    tierScore: 1,
  },
  priority: {
    id: "priority",
    label: "Priority",
    budgetCostPct: 0.005,
    tierScore: 2,
  },
  landmark: {
    id: "landmark",
    label: "Landmark",
    budgetCostPct: 0.011,
    tierScore: 3,
  },
};

export const POLICY_CATALOG = [
  {
    id: "education",
    name: "Public Education & STEM Workforce Act",
    shortName: "Education & STEM",
    drives: ["Workforce Literacy & Education Rate", "Income Equality Index", "Total Factor Productivity"],
    description:
      "Federal funding for K-12 schools, Pell grants, vocational apprenticeships, and STEM university pipelines.",
  },
  {
    id: "infrastructure",
    name: "National Infrastructure & Logistics Act",
    shortName: "Infrastructure & Grid",
    drives: ["Infrastructure & Logistics Efficiency", "Urban Agglomeration Rate"],
    description:
      "Capital investment in interstate highways, deepwater ports, freight rail, and grid transmission.",
  },
  {
    id: "innovation",
    name: "Science, R&D & Industrial Innovation Act",
    shortName: "Science & R&D",
    drives: ["Total Factor Productivity (K-Factor)", "4-Sector Productivity"],
    description:
      "CHIPS, DARPA, NSF basic research grants, and advanced manufacturing capital incentives.",
  },
  {
    id: "governance",
    name: "Civic Governance & Healthcare Act",
    shortName: "Governance & Health",
    drives: ["Household Consumer Sentiment", "Income Equality Index", "Standard of Living"],
    description:
      "Public safety modernization, healthcare access, and municipal administrative reliability.",
  },
  {
    id: "civilRights",
    name: "Racial Equality, Fair Housing & Civil Rights Act",
    shortName: "Racial Equality & Civil Rights",
    drives: ["Racial Equality Index", "Workforce Participation", "Income Equality Index"],
    description:
      "Equal opportunity enforcement, fair lending/housing integration, and minority enterprise capital access.",
  },
  {
    id: "publicSafety",
    name: "Public Safety, Community Policing & Anti-Crime Act",
    shortName: "Crime Control & Justice",
    drives: ["Public Safety & Crime Control", "Household Consumer Sentiment", "Corruption Suppression"],
    description:
      "Modernized forensic policing, organized crime & graft prosecution, violence interruption, and judicial rehabilitation.",
  },
];

export const SOCIAL_POLICY_LEVELS = {
  low: { id: "low", label: "Restricted / Minimal", score: 0 },
  balanced: { id: "balanced", label: "Constitutional Standard", score: 1 },
  strong: { id: "strong", label: "Universal Charter", score: 2 },
};

export const SOCIAL_POLICY_CATALOG = [
  {
    id: "civilLibertiesCharter",
    category: "individual_freedom",
    shortName: "Expression, Press & Academic Freedom",
    articleRef: "UDHR Articles 18–19",
    drives: ["STEM & Research Openness", "Household Sentiment"],
    levels: {
      low: { label: "Restricted Speech", freedomPts: 0, obligationPts: 0, solBonus: -1.4, stemBonus: -0.10, eqBonus: 0, costPct: 0.0 },
      balanced: { label: "First Amendment Std.", freedomPts: 16, obligationPts: 0, solBonus: 0.0, stemBonus: 0.0, eqBonus: 0, costPct: 0.0 },
      strong: { label: "Open Charter Guarantee", freedomPts: 34, obligationPts: 0, solBonus: 1.1, stemBonus: 0.07, eqBonus: 0.005, costPct: 0.002 },
    },
  },
  {
    id: "privacyAndDueProcess",
    category: "individual_freedom",
    shortName: "Privacy, Due Process & Equal Protection",
    articleRef: "UDHR Articles 7–12",
    drives: ["Institutional Trust", "Standard of Living"],
    levels: {
      low: { label: "Mass Surveillance", freedomPts: 0, obligationPts: 0, solBonus: -1.2, stemBonus: -0.04, eqBonus: -0.01, costPct: -0.001 },
      balanced: { label: "Judicial Due Process", freedomPts: 16, obligationPts: 0, solBonus: 0.0, stemBonus: 0.0, eqBonus: 0, costPct: 0.0 },
      strong: { label: "Strict Data & Equal Rights", freedomPts: 33, obligationPts: 0, solBonus: 1.0, stemBonus: 0.03, eqBonus: 0.01, costPct: 0.002 },
    },
  },
  {
    id: "economicAndLaborRights",
    category: "individual_freedom",
    shortName: "Work, Union & Dignified Living Rights",
    articleRef: "UDHR Articles 23–25",
    drives: ["Income Equality Index", "Social Cohesion"],
    levels: {
      low: { label: "Deregulated At-Will", freedomPts: 8, obligationPts: 0, solBonus: -0.9, stemBonus: 0.02, eqBonus: -0.025, costPct: -0.003 },
      balanced: { label: "Statutory Labor Guard", freedomPts: 16, obligationPts: 0, solBonus: 0.0, stemBonus: 0.0, eqBonus: 0, costPct: 0.0 },
      strong: { label: "Full Bargaining Charter", freedomPts: 33, obligationPts: 0, solBonus: 1.2, stemBonus: 0.01, eqBonus: 0.028, costPct: 0.005 },
    },
  },
  {
    id: "nationalCivicService",
    category: "social_obligation",
    shortName: "National Civic & Community Service Duty",
    articleRef: "UDHR Article 29 Duty",
    drives: ["Infrastructure Upkeep", "Social Cohesion"],
    levels: {
      low: { label: "Purely Voluntary", freedomPts: 0, obligationPts: 8, solBonus: 0.0, stemBonus: 0.0, eqBonus: 0, costPct: 0.0 },
      balanced: { label: "Incentivized Service Corps", freedomPts: 0, obligationPts: 20, solBonus: 0.4, stemBonus: 0.02, eqBonus: 0.008, costPct: 0.003 },
      strong: { label: "Universal Civic Duty", freedomPts: 0, obligationPts: 34, solBonus: 0.7, stemBonus: 0.03, eqBonus: 0.015, costPct: 0.007 },
    },
  },
  {
    id: "environmentalStewardship",
    category: "social_obligation",
    shortName: "Ecological & Resource Stewardship",
    articleRef: "Intergenerational Duty",
    drives: ["Agricultural Resilience", "Public Health SoL"],
    levels: {
      low: { label: "Deregulated Extraction", freedomPts: 0, obligationPts: 6, solBonus: -0.6, stemBonus: -0.02, eqBonus: -0.005, costPct: -0.002 },
      balanced: { label: "Clean Grid Standards", freedomPts: 0, obligationPts: 18, solBonus: 0.0, stemBonus: 0.02, eqBonus: 0.004, costPct: 0.002 },
      strong: { label: "Zero-Carbon Covenant", freedomPts: 0, obligationPts: 33, solBonus: 0.9, stemBonus: 0.05, eqBonus: 0.010, costPct: 0.006 },
    },
  },
  {
    id: "corporateSocialObligation",
    category: "social_obligation",
    shortName: "Stakeholder & Living-Wage Fiduciary Duty",
    articleRef: "Civic Economic Compact",
    drives: ["Income Equality Index", "Household Wages"],
    levels: {
      low: { label: "Shareholder Primacy", freedomPts: 0, obligationPts: 6, solBonus: -0.4, stemBonus: 0.02, eqBonus: -0.015, costPct: -0.001 },
      balanced: { label: "Stakeholder Governance", freedomPts: 0, obligationPts: 18, solBonus: 0.2, stemBonus: 0.01, eqBonus: 0.010, costPct: 0.001 },
      strong: { label: "Mandatory Co-Determination", freedomPts: 0, obligationPts: 33, solBonus: 0.8, stemBonus: 0.0, eqBonus: 0.028, costPct: 0.003 },
    },
  },
  {
    id: "antiCorruptionAndEthics",
    category: "social_obligation",
    shortName: "Anti-Corruption, Deregulation & Fast-Track Permits",
    articleRef: "UNCAC & Public Integrity Compact",
    drives: ["Corruption Index", "Business Establishment Speed", "Institutional Trust", "Crime Rate"],
    levels: {
      low: {
        label: "Patronage & Fast-Track Permits",
        freedomPts: 0,
        obligationPts: 2,
        corruptionPts: 58,
        businessEstablishmentBoost: 0.22,
        trustBonus: -0.26,
        sentimentBonus: -11.0,
        crimeSurge: 0.042,
        solBonus: -3.2,
        stemBonus: -0.06,
        eqBonus: -0.035,
        costPct: -0.002,
      },
      balanced: {
        label: "Standard Ethics & Inspectorates",
        freedomPts: 0,
        obligationPts: 14,
        corruptionPts: 20,
        businessEstablishmentBoost: 0.0,
        trustBonus: 0.0,
        sentimentBonus: 0.0,
        crimeSurge: 0.0,
        solBonus: 0.0,
        stemBonus: 0.0,
        eqBonus: 0.0,
        costPct: 0.0,
      },
      strong: {
        label: "Zero-Tolerance ICAC & Sunshine",
        freedomPts: 0,
        obligationPts: 28,
        corruptionPts: 4,
        businessEstablishmentBoost: -0.06,
        trustBonus: 0.20,
        sentimentBonus: 7.5,
        crimeSurge: -0.018,
        solBonus: 2.5,
        stemBonus: 0.04,
        eqBonus: 0.025,
        costPct: 0.004,
      },
    },
  },
];

/**
 * Computes statutory Income Tax, Corporate Profit Tax, Capital Gains Tax, and Sales Tax
 * directly from Base Tax Level [0.00, 1.00] (0%–100% of national income) and Bell-Curve Modal Position [0.10, 0.90]:
 * - Lower Class Peak (m -> 0.15): Maximizes Sales & Consumption Tax.
 * - Middle Class Peak (m -> 0.50): Maximizes Federal Income Tax.
 * - Upper Income Peak (m -> 0.85): Maximizes Corporate Profit & Capital Gains Taxes.
 */
export function computeTaxRatesFromPosture(baseTaxLevel = 0.24, taxDistributionMode = 0.62) {
  const b = Math.max(0.0, Math.min(1.0, Number.isFinite(Number(baseTaxLevel)) ? Number(baseTaxLevel) : 0.24));
  const m = Math.max(0.10, Math.min(0.90, Number.isFinite(Number(taxDistributionMode)) ? Number(taxDistributionMode) : 0.62));

  const wLow = Math.exp(-Math.pow(m - 0.15, 2) / (2 * Math.pow(0.22, 2)));
  const wMid = Math.exp(-Math.pow(m - 0.50, 2) / (2 * Math.pow(0.22, 2)));
  const wUpper = Math.exp(-Math.pow(m - 0.85, 2) / (2 * Math.pow(0.22, 2)));

  const salesTax = b === 0 ? 0 : Number(Math.max(0.0, Math.min(0.85, b * (0.14 + 0.72 * wLow))).toFixed(4));
  const incomeTax = b === 0 ? 0 : Number(Math.max(0.0, Math.min(0.98, b * (0.55 + 0.82 * wMid))).toFixed(4));
  const corporateTax = b === 0 ? 0 : Number(Math.max(0.0, Math.min(0.98, b * (0.45 + 0.98 * wUpper))).toFixed(4));
  const capitalGainsTax = b === 0 ? 0 : Number(Math.max(0.0, Math.min(0.98, b * (0.35 + 1.08 * wUpper))).toFixed(4));

  return {
    baseTaxLevel: Number(b.toFixed(4)),
    taxDistributionMode: Number(m.toFixed(3)),
    incomeTax,
    corporateTax,
    capitalGainsTax,
    salesTax,
    classAffinityWeights: {
      lowerClassSalesPeak: Number(wLow.toFixed(3)),
      middleClassIncomePeak: Number(wMid.toFixed(3)),
      upperIncomeCapitalPeak: Number(wUpper.toFixed(3)),
    },
  };
}

function buildPartyWithTaxPosture(rawParty) {
  const derived = computeTaxRatesFromPosture(rawParty.baseTaxLevel, rawParty.taxDistributionMode);
  return {
    ...rawParty,
    incomeTaxPreference: derived.incomeTax,
    corporateTaxRate: derived.corporateTax,
    capitalGainsTaxRate: derived.capitalGainsTax,
    salesTaxPreference: derived.salesTax,
  };
}

export const FEDERALISM_POLICY_ORDER = ["pro_federalist", "moderate", "states_rights"];

export const FEDERALISM_POLICY_CATALOG = {
  pro_federalist: {
    id: "pro_federalist",
    shortLabel: "Pro-Federalist",
    label: "Pro-Federalist (Uniform National Standard)",
    adherenceRate: 0.90,
    description:
      "Close state adherence to federal tax, regulatory, and civil charter mandates even when state governments disagree; maximizes uniform national standards.",
  },
  moderate: {
    id: "moderate",
    shortLabel: "Moderate Cooperative",
    label: "Moderate (Cooperative Federalism)",
    adherenceRate: 0.68,
    description:
      "Aligns with core federal baselines while permitting targeted state discretion on controversial fiscal, policing, and social policies.",
  },
  states_rights: {
    id: "states_rights",
    shortLabel: "States' Rights",
    label: "States' Rights (Autonomous State Sovereignty)",
    adherenceRate: 0.35,
    description:
      "Significant state deviation from federal mandates; state legislatures and governors align regulation to regional resources and state party control.",
  },
};

export const STATE_FIPS_BY_NAME = {
  Alabama: "01",
  Alaska: "02",
  Arizona: "04",
  Arkansas: "05",
  California: "06",
  Colorado: "08",
  Connecticut: "09",
  Delaware: "10",
  "District of Columbia": "11",
  Florida: "12",
  Georgia: "13",
  Hawaii: "15",
  Idaho: "16",
  Illinois: "17",
  Indiana: "18",
  Iowa: "19",
  Kansas: "20",
  Kentucky: "21",
  Louisiana: "22",
  Maine: "23",
  Maryland: "24",
  Massachusetts: "25",
  Michigan: "26",
  Minnesota: "27",
  Mississippi: "28",
  Missouri: "29",
  Montana: "30",
  Nebraska: "31",
  Nevada: "32",
  "New Hampshire": "33",
  "New Jersey": "34",
  "New Mexico": "35",
  "New York": "36",
  "North Carolina": "37",
  "North Dakota": "38",
  Ohio: "39",
  Oklahoma: "40",
  Oregon: "41",
  Pennsylvania: "42",
  "Rhode Island": "44",
  "South Carolina": "45",
  "South Dakota": "46",
  Tennessee: "47",
  Texas: "48",
  Utah: "49",
  Vermont: "50",
  Virginia: "51",
  Washington: "53",
  "West Virginia": "54",
  Wisconsin: "55",
  Wyoming: "56",
};

export const US_STATE_ELECTORAL_DATA = {
  Alabama: { ev: 9, lean: -0.28 },
  Alaska: { ev: 3, lean: -0.11 },
  Arizona: { ev: 11, lean: -0.02 },
  Arkansas: { ev: 6, lean: -0.30 },
  California: { ev: 54, lean: 0.24 },
  Colorado: { ev: 10, lean: 0.12 },
  Connecticut: { ev: 7, lean: 0.17 },
  Delaware: { ev: 3, lean: 0.16 },
  "District of Columbia": { ev: 3, lean: 0.78 },
  Florida: { ev: 30, lean: -0.09 },
  Georgia: { ev: 16, lean: -0.01 },
  Hawaii: { ev: 4, lean: 0.26 },
  Idaho: { ev: 4, lean: -0.32 },
  Illinois: { ev: 19, lean: 0.14 },
  Indiana: { ev: 11, lean: -0.18 },
  Iowa: { ev: 6, lean: -0.11 },
  Kansas: { ev: 6, lean: -0.15 },
  Kentucky: { ev: 8, lean: -0.28 },
  Louisiana: { ev: 8, lean: -0.21 },
  Maine: { ev: 4, lean: 0.08 },
  Maryland: { ev: 10, lean: 0.28 },
  Massachusetts: { ev: 11, lean: 0.29 },
  Michigan: { ev: 15, lean: 0.01 },
  Minnesota: { ev: 10, lean: 0.06 },
  Mississippi: { ev: 6, lean: -0.20 },
  Missouri: { ev: 10, lean: -0.16 },
  Montana: { ev: 4, lean: -0.18 },
  Nebraska: { ev: 5, lean: -0.20 },
  Nevada: { ev: 6, lean: 0.00 },
  "New Hampshire": { ev: 4, lean: 0.05 },
  "New Jersey": { ev: 14, lean: 0.12 },
  "New Mexico": { ev: 5, lean: 0.09 },
  "New York": { ev: 28, lean: 0.18 },
  "North Carolina": { ev: 16, lean: -0.03 },
  "North Dakota": { ev: 3, lean: -0.33 },
  Ohio: { ev: 17, lean: -0.10 },
  Oklahoma: { ev: 7, lean: -0.34 },
  Oregon: { ev: 8, lean: 0.15 },
  Pennsylvania: { ev: 19, lean: 0.00 },
  "Rhode Island": { ev: 4, lean: 0.18 },
  "South Carolina": { ev: 9, lean: -0.14 },
  "South Dakota": { ev: 3, lean: -0.28 },
  Tennessee: { ev: 11, lean: -0.26 },
  Texas: { ev: 40, lean: -0.10 },
  Utah: { ev: 6, lean: -0.22 },
  Vermont: { ev: 3, lean: 0.32 },
  Virginia: { ev: 13, lean: 0.08 },
  Washington: { ev: 12, lean: 0.19 },
  "West Virginia": { ev: 4, lean: -0.40 },
  Wisconsin: { ev: 10, lean: 0.00 },
  Wyoming: { ev: 3, lean: -0.44 },
};

export const PRIMARY_SECTOR_CATALOG = {
  technology: {
    id: "technology",
    label: "Technology & Digital Capitals",
    shortLabel: "Technology Sector",
    color: "#38bdf8",
    description:
      "Cloud infrastructure, semiconductors, software & AI capitals (e.g. Silicon Valley, Seattle).",
  },
  research_stem: {
    id: "research_stem",
    label: "STEM, Universities & Bio-R&D",
    shortLabel: "STEM & Research",
    color: "#a855f7",
    description:
      "Research universities, life sciences, biotech corridors & high-skill laboratories.",
  },
  finance: {
    id: "finance",
    label: "Capital Markets & Finance",
    shortLabel: "Finance & Markets",
    color: "#10b981",
    description:
      "Wall Street banking, asset management, corporate headquarters & financial clearing hubs.",
  },
  energy_mining: {
    id: "energy_mining",
    label: "Energy, Oil/Gas & Mining",
    shortLabel: "Mining & Energy",
    color: "#f59e0b",
    description:
      "Hydrocarbon basins, critical minerals, coal/metals extraction & industrial energy.",
  },
  agriculture: {
    id: "agriculture",
    label: "Agriculture & Agribusiness",
    shortLabel: "Agriculture",
    color: "#84cc16",
    description:
      "Arable farmland, grain/livestock heartland & agricultural processing corridors.",
  },
  logistics_ports: {
    id: "logistics_ports",
    label: "Ports, Freight & Industrial Logistics",
    shortLabel: "Ports & Logistics",
    color: "#06b6d4",
    description:
      "Deepwater ports, inland waterways, rail/freight gateways & supply-chain hubs.",
  },
  hospitality_services: {
    id: "hospitality_services",
    label: "Hospitality, Tourism & Consumer Services",
    shortLabel: "Hospitality & Retail",
    color: "#ec4899",
    description:
      "Tourism gateways, leisure corridors, retail commerce & consumer amenity economies.",
  },
};

export const PRIMARY_SECTOR_ORDER = [
  "technology",
  "research_stem",
  "finance",
  "energy_mining",
  "agriculture",
  "logistics_ports",
  "hospitality_services",
];

export const DEFAULT_POLITICAL_PARTIES = [
  buildPartyWithTaxPosture({
    nation: "USA",
    name: "Democratic",
    color: "#3b82f6",
    currentSupport: 0.45,
    baseTaxLevel: 0.24,
    taxDistributionMode: 0.62,
    workerShareOfGdp: 0.55,
    infrastructureInvestmentShare: 0.038,
    educationGovernanceShare: 0.055,
    deficitTargetAsPercentOfGdp: -0.032,
    budgetAsPercentOfGdp: 0.22,
    localCrimePolicy: "Beat Cops",
    healthcarePolicy: "Subsidized Healthcare",
    politicalAlignment: "Centre-Left",
    federalismPolicy: "moderate",
    primarySector: "technology",
    platformSummary:
      "Progressive taxation, targeted infrastructure & STEM investment, and expanded social safety nets with moderate deficits.",
    defaultPolicies: {
      education: { enacted: true, funding: "priority" },
      infrastructure: { enacted: true, funding: "priority" },
      innovation: { enacted: true, funding: "standard" },
      governance: { enacted: true, funding: "priority" },
      civilRights: { enacted: true, funding: "priority" },
      publicSafety: { enacted: true, funding: "standard" },
    },
    socialPolicies: {
      civilLibertiesCharter: "balanced",
      privacyAndDueProcess: "balanced",
      economicAndLaborRights: "balanced",
      nationalCivicService: "low",
      environmentalStewardship: "balanced",
      corporateSocialObligation: "balanced",
      antiCorruptionAndEthics: "balanced",
    },
  }),
  buildPartyWithTaxPosture({
    nation: "USA",
    name: "Republican",
    color: "#ef4444",
    currentSupport: 0.45,
    baseTaxLevel: 0.20,
    taxDistributionMode: 0.38,
    workerShareOfGdp: 0.48,
    infrastructureInvestmentShare: 0.028,
    educationGovernanceShare: 0.042,
    deficitTargetAsPercentOfGdp: -0.024,
    budgetAsPercentOfGdp: 0.18,
    localCrimePolicy: "Profiling",
    healthcarePolicy: "Private Healthcare",
    politicalAlignment: "Centre-Right",
    federalismPolicy: "states_rights",
    primarySector: "energy_mining",
    platformSummary:
      "Lower income and corporate taxes to incentivize private investment, higher consumption reliance, and restrained social outlays.",
    defaultPolicies: {
      education: { enacted: true, funding: "standard" },
      infrastructure: { enacted: true, funding: "standard" },
      innovation: { enacted: true, funding: "priority" },
      governance: { enacted: true, funding: "standard" },
      civilRights: { enacted: true, funding: "standard" },
      publicSafety: { enacted: true, funding: "priority" },
    },
    socialPolicies: {
      civilLibertiesCharter: "balanced",
      privacyAndDueProcess: "balanced",
      economicAndLaborRights: "low",
      nationalCivicService: "balanced",
      environmentalStewardship: "low",
      corporateSocialObligation: "low",
      antiCorruptionAndEthics: "balanced",
    },
  }),
  buildPartyWithTaxPosture({
    nation: "USA",
    name: "Progressive Labor",
    color: "#10b981",
    currentSupport: 0.04,
    baseTaxLevel: 0.30,
    taxDistributionMode: 0.82,
    workerShareOfGdp: 0.62,
    infrastructureInvestmentShare: 0.048,
    educationGovernanceShare: 0.070,
    deficitTargetAsPercentOfGdp: -0.045,
    budgetAsPercentOfGdp: 0.26,
    localCrimePolicy: "Gentle Touch",
    healthcarePolicy: "State-run Healthcare",
    politicalAlignment: "Progressive",
    federalismPolicy: "pro_federalist",
    primarySector: "research_stem",
    platformSummary:
      "High top-end & corporate taxes funding landmark public education, green infrastructure, and universal human-rights charters.",
    defaultPolicies: {
      education: { enacted: true, funding: "landmark" },
      infrastructure: { enacted: true, funding: "landmark" },
      innovation: { enacted: true, funding: "priority" },
      governance: { enacted: true, funding: "landmark" },
      civilRights: { enacted: true, funding: "landmark" },
      publicSafety: { enacted: true, funding: "standard" },
    },
    socialPolicies: {
      civilLibertiesCharter: "strong",
      privacyAndDueProcess: "strong",
      economicAndLaborRights: "strong",
      nationalCivicService: "strong",
      environmentalStewardship: "strong",
      corporateSocialObligation: "strong",
      antiCorruptionAndEthics: "strong",
    },
  }),
  buildPartyWithTaxPosture({
    nation: "USA",
    name: "Libertarian Free-Market",
    color: "#f59e0b",
    currentSupport: 0.03,
    baseTaxLevel: 0.11,
    taxDistributionMode: 0.25,
    workerShareOfGdp: 0.50,
    infrastructureInvestmentShare: 0.016,
    educationGovernanceShare: 0.025,
    deficitTargetAsPercentOfGdp: 0.010,
    budgetAsPercentOfGdp: 0.12,
    localCrimePolicy: "Gentle Touch",
    healthcarePolicy: "Private Healthcare",
    politicalAlignment: "Libertarian",
    federalismPolicy: "states_rights",
    primarySector: "finance",
    platformSummary:
      "Minimal federal taxation, strict fiscal surplus targeting debt paydown, and deregulation over federally funded programs.",
    defaultPolicies: {
      education: { enacted: false, funding: "underfunded" },
      infrastructure: { enacted: true, funding: "underfunded" },
      innovation: { enacted: true, funding: "standard" },
      governance: { enacted: false, funding: "underfunded" },
      civilRights: { enacted: true, funding: "standard" },
      publicSafety: { enacted: true, funding: "underfunded" },
    },
    socialPolicies: {
      civilLibertiesCharter: "strong",
      privacyAndDueProcess: "strong",
      economicAndLaborRights: "low",
      nationalCivicService: "low",
      environmentalStewardship: "low",
      corporateSocialObligation: "low",
      antiCorruptionAndEthics: "low",
    },
  }),
  buildPartyWithTaxPosture({
    nation: "USA",
    name: "Centrist Technocrats",
    color: "#06b6d4",
    currentSupport: 0.03,
    baseTaxLevel: 0.22,
    taxDistributionMode: 0.52,
    workerShareOfGdp: 0.53,
    infrastructureInvestmentShare: 0.042,
    educationGovernanceShare: 0.060,
    deficitTargetAsPercentOfGdp: -0.010,
    budgetAsPercentOfGdp: 0.20,
    localCrimePolicy: "Beat Cops",
    healthcarePolicy: "Subsidized Healthcare",
    politicalAlignment: "Centrist",
    federalismPolicy: "moderate",
    primarySector: "logistics_ports",
    platformSummary:
      "Near-balanced budgets paired with evidence-based capital investment into R&D, grid infrastructure, and workforce STEM training.",
    defaultPolicies: {
      education: { enacted: true, funding: "priority" },
      infrastructure: { enacted: true, funding: "priority" },
      innovation: { enacted: true, funding: "landmark" },
      governance: { enacted: true, funding: "standard" },
      civilRights: { enacted: true, funding: "priority" },
      publicSafety: { enacted: true, funding: "priority" },
    },
    socialPolicies: {
      civilLibertiesCharter: "strong",
      privacyAndDueProcess: "balanced",
      economicAndLaborRights: "balanced",
      nationalCivicService: "balanced",
      environmentalStewardship: "balanced",
      corporateSocialObligation: "balanced",
      antiCorruptionAndEthics: "strong",
    },
  }),
];

export const PARTY_NAME_ALIASES = {
  Green: "Progressive Labor",
  Libertarian: "Libertarian Free-Market",
};

export function resolvePoliticalParty(partiesList, partyName) {
  const list =
    Array.isArray(partiesList) && partiesList.length > 0
      ? partiesList
      : DEFAULT_POLITICAL_PARTIES;
  const canonicalName = PARTY_NAME_ALIASES[partyName] || partyName || "Democratic";
  const found =
    list.find((p) => p.name === canonicalName) ||
    list.find((p) => p.name === partyName) ||
    DEFAULT_POLITICAL_PARTIES.find((p) => p.name === canonicalName);
  const template =
    DEFAULT_POLITICAL_PARTIES.find((p) => p.name === canonicalName) ||
    DEFAULT_POLITICAL_PARTIES[0];
  return found ? { ...template, ...found } : template;
}

export function cloneDefaultPolicies(partyName = "Democratic", partiesList = DEFAULT_POLITICAL_PARTIES) {
  const party = resolvePoliticalParty(partiesList, partyName);
  const src = party.defaultPolicies || DEFAULT_POLITICAL_PARTIES[0].defaultPolicies;
  const out = {};
  for (const spec of POLICY_CATALOG) {
    out[spec.id] = { ...(src[spec.id] || { enacted: true, funding: "standard" }) };
  }
  return out;
}

export function cloneDefaultSocialPolicies(partyName = "Democratic", partiesList = DEFAULT_POLITICAL_PARTIES) {
  const party = resolvePoliticalParty(partiesList, partyName);
  const src = party.socialPolicies || DEFAULT_POLITICAL_PARTIES[0].socialPolicies;
  const out = {};
  for (const spec of SOCIAL_POLICY_CATALOG) {
    out[spec.id] = src[spec.id] || "balanced";
  }
  return out;
}

export function buildSimplifiedSeed(originalSeed = {}) {
  const constituentStates = [];
  const unincorporatedTerritories = [];
  const territoryMap = { "United States of America": "usa", "United States": "usa" };
  const territoryStatusMap = {};

  for (const [stateName, meta] of Object.entries(US_STATES_CATALOG)) {
    const isTerritory = meta.status === "TERRITORY";
    territoryMap[stateName] = "usa";
    territoryStatusMap[stateName] = isTerritory ? "TERRITORY" : "STATE";
    const entry = {
      name: stateName,
      code: meta.code,
      capital: meta.capital,
      region: meta.region,
      role: meta.role,
      gdpShare: meta.gdpShare,
      popShare: meta.popShare,
      status: isTerritory ? "TERRITORY" : "STATE",
    };
    if (isTerritory) {
      unincorporatedTerritories.push(entry);
    } else {
      constituentStates.push(entry);
    }
  }

  const origUsa = (originalSeed.nations || []).find(
    (n) => n.id === "usa" || n.name === "USA" || n.name === "United States"
  ) || {};
  const existingMarketByGood = new Map(
    (origUsa.market || []).map((m) => [m.goodName, m])
  );

  const market = SIMPLIFIED_60_GOODS.map((g) => {
    const existing = existingMarketByGood.get(g.name);
    return {
      goodName: g.name,
      hype: existing ? existing.hype : 50,
      ddMultiplier: existing ? existing.ddMultiplier : 1.0,
      exportTariffRate: existing ? existing.exportTariffRate : 0.0,
      importTariffRate: existing ? existing.importTariffRate : 0.05,
      illegal: g.name === "Controlled & Illicit Goods" ? true : Boolean(existing?.illegal),
    };
  });

  const rulingParty = "Democratic";
  const initialParty = resolvePoliticalParty(DEFAULT_POLITICAL_PARTIES, rulingParty);

  return {
    timeManager: originalSeed.timeManager || {
      intervalDaysPerHour: 90,
      daysElapsed: 0,
      quarterNumber: 1,
      crisisStartDate: "2025-01-01",
      crisisDate: "2025-01-01",
      nextPaymentDate: "2025-04-01",
      isLive: false,
    },
    electionSchedule: originalSeed.electionSchedule || {
      enabled: true,
      nextElectionDate: "2028-11-07",
      cycleYears: 4,
      autoInaugurate: true,
      midtermEnabled: true,
      nextMidtermDate: "2026-11-03",
    },
    politicalParties: DEFAULT_POLITICAL_PARTIES.map((p) => ({
      ...p,
      federalismPolicy: p.federalismPolicy || "moderate",
      defaultPolicies: Object.fromEntries(
        POLICY_CATALOG.map((spec) => [
          spec.id,
          { ...(p.defaultPolicies?.[spec.id] || { enacted: true, funding: "standard" }) },
        ])
      ),
      socialPolicies: { ...p.socialPolicies },
    })),
    sectorsConfig: originalSeed.sectorsConfig || [
      { name: "Agricultural Sector GDP", sentiment: 55, kFactorBonus: 0.3, cbpf: 0 },
      { name: "Industry & Manufacturing GDP", sentiment: 80, kFactorBonus: 0.7, cbpf: 0 },
      { name: "Hospitality & Tourist Services GDP", sentiment: 68, kFactorBonus: 0.3, cbpf: 0 },
      { name: "Office & Corporate Services GDP", sentiment: 78, kFactorBonus: 0.9, cbpf: 0 },
    ],
    techEras: originalSeed.techEras || [
      { name: "Wooden Tools", unlocked: true },
      { name: "Stone Tools", unlocked: true },
      { name: "Iron Tools", unlocked: true },
      { name: "Tools", unlocked: true },
      { name: "Semi-conductors", unlocked: true },
      { name: "Atomic", unlocked: true },
      { name: "Internet", unlocked: true },
      { name: "AI", unlocked: false },
      { name: "Space Age", unlocked: false },
    ],
    goodsCatalog: SIMPLIFIED_60_GOODS.map((g) => ({
      id: g.id,
      name: g.name,
      sector: g.sector,
      goodType: g.name,
      era: g.era,
      inputs: g.inputs,
      basePrice: g.basePrice,
    })),
    nations: [
      {
        id: "usa",
        name: "United States",
        capital: "Washington D.C.",
        planet: "Earth",
        color: "#06b6d4",
        stockExchangeName: "New York Stock Exchange",
        consumerSentiment: 65,
        kFactorScaler: 1500,
        workingPops: 168000000,
        literacyRate: 0.92,
        urbanisationIndex: 0.83,
        infrastructureEfficiency: 0.82,
        racialEqualityIndex: 0.68,
        crimeControlIndex: 0.74,
        centralBankRate: 0.045,
        equalityDrift: 0,
        rulingParty,
        lastRulingParty: rulingParty,
        baseTaxLevel: initialParty.baseTaxLevel ?? 0.24,
        taxDistributionMode: initialParty.taxDistributionMode ?? 0.62,
        startingBaseline: {
          literacyRate: 0.92,
          infrastructureEfficiency: 0.82,
          urbanisationIndex: 0.83,
          consumerSentiment: 65,
          kFactorScaler: 1500,
          incomeEqualityIndex: 0.615,
          racialEqualityIndex: 0.68,
          crimeControlIndex: 0.74,
          publicDebt: 34500000000000,
        },
        enactedPolicies: cloneDefaultPolicies(rulingParty, DEFAULT_POLITICAL_PARTIES),
        socialPolicies: cloneDefaultSocialPolicies(rulingParty, DEFAULT_POLITICAL_PARTIES),
        electionHistory: [],
        federalCooperativity: 0.1,
        diplomaticExpenses: 0,
        treasuryBalance: 850000000000,
        publicDebt: 34500000000000,
        specializedIndustry: "No Specialization",
        crimePolicy: "Beat Cops",
        healthcarePolicy: "Subsidized Healthcare",
        highImmigration: true,
        companies: [],
        constituentStates,
        unincorporatedTerritories,
        market,
      },
    ],
    territoryMap,
    territoryStatusMap,
  };
}
