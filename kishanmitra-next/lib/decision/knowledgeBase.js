/**
 * Verified Agricultural Knowledge Base for KrishiMitra AI Hybrid Decision Engine.
 * All entries strictly cite ICAR, UAS Bengaluru, UAS Dharwad, and Karnataka Agriculture sources
 * verified via official portals. Unsupported crops return insufficient-knowledge status honestly.
 */

export const SUPPORTED_DECISION_CROPS = [
  { id: 'tomato', en: 'Tomato', region: 'Karnataka & All-India' },
  { id: 'rice', en: 'Rice (Paddy)', region: 'Karnataka & All-India' },
  { id: 'mango', en: 'Mango', region: 'Karnataka & All-India Orchards' },
  { id: 'maize', en: 'Maize', region: 'Karnataka Kharif/Rabi Zones' },
  { id: 'potato', en: 'Potato', region: 'Southern Karnataka & Cool Plains' },
  { id: 'ragi', en: 'Ragi (Finger Millet)', region: 'Southern Karnataka Red Soils' },
];

export const VERIFIED_KNOWLEDGE_ENTRIES = [
  // ================= TOMATO =================
  {
    id: 'tom-seedling',
    crop: 'tomato',
    applicableRegion: 'Karnataka and irrigated vegetable belts across India',
    growthStage: 'nursery_sowing',
    topic: 'irrigation_and_establishment',
    recommendation:
      'Establish tomato seedlings on raised beds or broad-bed furrows spaced 100-120 cm between rows (60-75 cm plant-to-plant for hybrids; 100x50 cm for open-pollinated cultivars) to prevent waterlogging. Provide light immediate irrigation after transplanting for root contact.',
    conditionsOfApplicability: 'Irrigated raised-bed or ridge-and-furrow cultivation; avoid standing water.',
    sourceTitle: 'ICAR-IIHR Tomato Package of Practices',
    sourceUrl: 'https://www.iihr.res.in/',
    publicationOrRetrievalDate: '2026-12-09',
    limitations: 'Exact hybrid spacing varies by cultivar canopy vigor and soil fertility.',
  },
  {
    id: 'tom-vegetative-drip',
    crop: 'tomato',
    applicableRegion: 'Karnataka and semi-arid vegetable tracts',
    growthStage: 'vegetative',
    topic: 'irrigation_method',
    recommendation:
      'Prefer drip irrigation and fertigation over surface flood irrigation to keep foliage dry, minimize soil-splash foliar disease pressure, and optimize water efficiency.',
    conditionsOfApplicability: 'Applicable where pressurized micro-irrigation infrastructure is available.',
    sourceTitle: 'ICAR-IIHR Integrated Vegetable Cultivation Guidelines',
    sourceUrl: 'https://www.iihr.res.in/',
    publicationOrRetrievalDate: '2026-12-09',
    limitations: 'Requires clean filtration and pressure checks to prevent emitter clogging.',
  },
  {
    id: 'tom-flowering',
    crop: 'tomato',
    applicableRegion: 'All agro-climatic zones growing tomato',
    growthStage: 'flowering',
    topic: 'moisture_stress',
    recommendation:
      'Maintain uniform, non-erratic soil moisture during flowering and early fruit set. Avoid acute dry spells followed by sudden heavy watering, which trigger flower drop, poor fruit set, and blossom-end rot.',
    conditionsOfApplicability: 'Critical during flowering and initial fruit initiation.',
    sourceTitle: 'ICAR-IIHR Crop Water Management Advisory',
    sourceUrl: 'https://www.iihr.res.in/',
    publicationOrRetrievalDate: '2026-12-09',
    limitations: 'Exact irrigation interval depends on ambient evaporation, mulch cover, and soil texture.',
  },
  {
    id: 'tom-maturity',
    crop: 'tomato',
    applicableRegion: 'Karnataka and All-India horticultural regions',
    growthStage: 'maturity_harvest',
    topic: 'harvest_regulation',
    recommendation:
      'Regulate moisture cautiously as fruits ripen to preserve firmness and reduce skin cracking. Harvest at mature-green/breaker stage for long-distance transport or red-ripe stage for immediate local market sale, packing in ventilated crates.',
    conditionsOfApplicability: 'Fruit maturation and harvest phase.',
    sourceTitle: 'ICAR-IIHR Post-Harvest & Tomato Production Practices',
    sourceUrl: 'https://www.iihr.res.in/',
    publicationOrRetrievalDate: '2026-12-09',
    limitations: 'Market preference dictates breaker vs. full-ripe picking stage.',
  },

  // ================= RICE (PADDY) =================
  {
    id: 'rice-establishment',
    crop: 'rice',
    applicableRegion: 'Karnataka irrigated commands, coastal belts & aerobic rice zones',
    growthStage: 'nursery_sowing',
    topic: 'establishment_water',
    recommendation:
      'Select establishment method matching water availability: transplanted 20-25 day seedlings on leveled puddled clay-loam fields where water is adequate; Direct Seeded Rice (DSR) or SRI (14-18 day single seedlings at 25x25 cm) where irrigation water is limited.',
    conditionsOfApplicability: 'Clay to clay-loam soil (ideal pH 5.5-6.5); adjust land leveling before sowing/transplanting.',
    sourceTitle: 'UAS Dharwad / UAS Bangalore & ICAR-NRRI Paddy Cultivation Guidelines',
    sourceUrl: 'https://icar-nrri.in/',
    publicationOrRetrievalDate: '2026-12-09',
    limitations: 'Direct-seeded and aerobic systems require stricter early weed management.',
  },
  {
    id: 'rice-vegetative-water',
    crop: 'rice',
    applicableRegion: 'Irrigated lowland and intermittent-water paddy fields',
    growthStage: 'vegetative',
    topic: 'irrigation_and_inm',
    recommendation:
      'Maintain shallow 2-5 cm water depth under standard lowland culture, or practice Alternate Wetting and Drying (AWD) under moderate/limited water. Drain field water before nitrogen top-dressing at active tillering to minimize runoff/leaching, and re-irrigate 24 hours later. Check leaves for Zinc deficiency (Khaira symptoms).',
    conditionsOfApplicability: 'Transplanted or AWD paddy systems; soil-test-based basal + split N-P-K.',
    sourceTitle: 'ICAR-NRRI / Karnataka PoP Integrated Nutrient & Water Management',
    sourceUrl: 'https://raitamitra.karnataka.gov.in/',
    publicationOrRetrievalDate: '2026-12-09',
    limitations: 'Do not apply nitrogen top-dressing while heavy rainfall is forecasted or fields are overflowing.',
  },
  {
    id: 'rice-harvest',
    crop: 'rice',
    applicableRegion: 'All paddy growing zones',
    growthStage: 'maturity_harvest',
    topic: 'drainage_and_drying',
    recommendation:
      'Drain standing water completely 7-10 days prior to harvest to promote uniform grain ripening and safe harvesting. Harvest when 80-85% of panicles turn golden yellow and sun-dry cleaned grain to ~14% moisture before bagged storage.',
    conditionsOfApplicability: 'Grain ripening and harvest readiness.',
    sourceTitle: 'ICAR-NRRI Harvest & Post-Harvest Moisture Standard',
    sourceUrl: 'https://icar-nrri.in/',
    publicationOrRetrievalDate: '2026-12-09',
    limitations: 'Harvest delay beyond 85% golden panicles increases grain shattering.',
  },

  // ================= MANGO =================
  {
    id: 'mango-pre-flowering',
    crop: 'mango',
    applicableRegion: 'Karnataka mango belts (Kolar, Ramanagara, Dharwad, Srinivaspur) & Indian orchards',
    growthStage: 'vegetative',
    topic: 'pre_flowering_stress',
    recommendation:
      'In mature bearing mango orchards, avoid excessive irrigation prior to expected flowering to check unwanted vegetative flush and support floral bud differentiation. Apply organic FYM/compost and microbial consortia in basin trenches after harvest.',
    conditionsOfApplicability: 'Bearing trees (> 4-5 years) entering pre-flowering phase.',
    sourceTitle: 'ICAR-IIHR / UAS Bengaluru Mango Orchard Management Practices',
    sourceUrl: 'https://www.iihr.res.in/',
    publicationOrRetrievalDate: '2026-12-09',
    limitations: 'Young non-bearing saplings require regular light moisture rather than drought stress.',
  },
  {
    id: 'mango-flowering-fruitset',
    crop: 'mango',
    applicableRegion: 'Karnataka and semi-arid mango orchards',
    growthStage: 'flowering',
    topic: 'fruit_retention_and_micro',
    recommendation:
      'Resume regular micro-irrigation (drip or micro-sprinkler) immediately once flowering advances to fruit set to reduce immature fruit drop and support uniform fruit sizing. Evaluate foliar multi-micronutrient sprays only against local horticulture advisories.',
    conditionsOfApplicability: 'Fruit set through marble/egg-stage enlargement.',
    sourceTitle: 'ICAR-IIHR Mango Water & Micronutrient Advisory',
    sourceUrl: 'https://www.iihr.res.in/',
    publicationOrRetrievalDate: '2026-12-09',
    limitations: 'Avoid overhead wetting of panicles under high humidity, which increases anthracnose/powdery mildew susceptibility.',
  },
  {
    id: 'mango-harvest',
    crop: 'mango',
    applicableRegion: 'Karnataka & All-India mango orchards',
    growthStage: 'maturity_harvest',
    topic: 'harvest_and_sap_safety',
    recommendation:
      'Verify physiological maturity (tapering/flattening shoulders and sink-in-water specific gravity check) before picking. Harvest with a small stalk attached to prevent acidic sap burn on fruit skin; use ventilated plastic crates and hot-water quarantine/post-harvest sanitization where market channels require.',
    conditionsOfApplicability: 'Mature orchard harvest.',
    sourceTitle: 'ICAR Post-Harvest & Export Handling Guidelines',
    sourceUrl: 'https://icar.org.in/',
    publicationOrRetrievalDate: '2026-12-09',
    limitations: 'Maturity appearance differs by variety (Alphonso, Banganapalli, Totapuri, Mallika).',
  },

  // ================= MAIZE =================
  {
    id: 'maize-sowing',
    crop: 'maize',
    applicableRegion: 'Karnataka Kharif & Rabi maize districts',
    growthStage: 'nursery_sowing',
    topic: 'spacing_and_drainage',
    recommendation:
      'Sow treated seed at 60x20 cm or 75x20 cm spacing in well-drained loamy to clay-loam soils (pH 5.5-7.5). Ensure surface drainage channels because maize is sensitive to prolonged waterlogging during emergence.',
    conditionsOfApplicability: 'Kharif monsoon onset (June-July) or irrigated Rabi.',
    sourceTitle: 'UAS Bengaluru / ICAR-IIMR Maize Production Practices',
    sourceUrl: 'https://www.iimr.res.in/',
    publicationOrRetrievalDate: '2026-12-09',
    limitations: 'Recommended hybrid spacing varies slightly for rainfed vs. irrigated plots.',
  },
  {
    id: 'maize-vegetative',
    crop: 'maize',
    applicableRegion: 'Karnataka & All-India maize belts',
    growthStage: 'vegetative',
    topic: 'split_nitrogen_and_ipm',
    recommendation:
      'Scout whorls twice weekly for Fall Armyworm (whorl feeding) and practice Integrated Pest Management (pheromone traps/bird perches) before considering any label-approved control. Top-dress nitrogen in splits at knee-high and tasseling strictly per Soil Health Card.',
    conditionsOfApplicability: 'Vegetative whorl through pre-tasseling.',
    sourceTitle: 'ICAR-IIMR / UASB Maize Advisory',
    sourceUrl: 'https://www.iimr.res.in/',
    publicationOrRetrievalDate: '2026-12-09',
    limitations: 'Fertilizer split totals depend on soil nitrogen test and target moisture regime.',
  },

  // ================= POTATO =================
  {
    id: 'potato-planting',
    crop: 'potato',
    applicableRegion: 'Hassan, Chikkaballapur, Kolar & northern plains',
    growthStage: 'nursery_sowing',
    topic: 'seed_tuber_health',
    recommendation:
      'Use certified disease-indexed seed tubers or Apical Rooted Cuttings (ARC) planted at roughly 60x20 cm in well-drained sandy-loam/red soils (pH 5.2-6.4). Earth up ridges cleanly for tuber protection.',
    conditionsOfApplicability: 'Cool-season or moderate highland zones (ideal ~20-24 °C).',
    sourceTitle: 'UAS Bengaluru / ICAR-CPRI Potato Cultivation Advisory',
    sourceUrl: 'https://cpri.icar.gov.in/',
    publicationOrRetrievalDate: '2026-12-09',
    limitations: 'High soil temperatures > 30 °C impair tuber bulking.',
  },
  {
    id: 'potato-blight-watch',
    crop: 'potato',
    applicableRegion: 'All potato growing areas',
    growthStage: 'fruiting_grain_fill',
    topic: 'moisture_and_scouting',
    recommendation:
      'Maintain even moisture during tuber bulking without waterlogging ridges. During prolonged cool, humid, cloudy weather (high humidity > 80%), inspect lower leaves daily for blight lesions and consult local agricultural officers before preventive interventions.',
    conditionsOfApplicability: 'Tuber bulking / humid cool spells.',
    sourceTitle: 'ICAR-CPRI Blight Advisory Framework',
    sourceUrl: 'https://cpri.icar.gov.in/',
    publicationOrRetrievalDate: '2026-12-09',
    limitations: 'Weather humidity signals warrant physical inspection, not automatic pesticide dosing.',
  },

  // ================= RAGI (FINGER MILLET) =================
  {
    id: 'ragi-establishment',
    crop: 'ragi',
    applicableRegion: 'Southern Karnataka Dry Zone red soils',
    growthStage: 'nursery_sowing',
    topic: 'sowing_and_intercrop',
    recommendation:
      'Use drought-resilient UASB varieties (e.g., GPU-28, GPU-48, ML-365). Sow via line drilling (10 kg/ha seed) or transplant 21-25 day seedlings at 22.5-25x10 cm (7.5 kg/ha). Intercropping Ragi + Pigeon pea (8:1 or 10:2) improves nitrogen balance and buffers rainfall risk.',
    conditionsOfApplicability: 'Rainfed or supplemental-irrigated red sandy-loam soils.',
    sourceTitle: 'UAS Bengaluru Package of Practices — Finger Millet (Ragi)',
    sourceUrl: 'https://www.uasbangalore.edu.in/',
    publicationOrRetrievalDate: '2026-12-09',
    limitations: 'Avoid waterlogging; thin/gap-fill seedlings within 20 days of sowing.',
  },

  // ================= GENERAL SOIL HEALTH REFERENCE =================
  {
    id: 'general-soil-shc',
    crop: 'general',
    applicableRegion: 'All Indian States & Districts',
    growthStage: 'general',
    topic: 'soil_health_card',
    recommendation:
      'Apply synthetic NPK and micronutrients based on a laboratory Soil Health Card (pH, EC, Organic Carbon, N, P, K, Zn, B, Fe, S) following Soil Test Crop Response (STCR) correlations rather than blanket urea application.',
    conditionsOfApplicability: 'All seasonal crops.',
    sourceTitle: 'Soil Health Card Portal — Dept. of Agriculture & Farmers Welfare',
    sourceUrl: 'https://soilhealth.dac.gov.in/',
    publicationOrRetrievalDate: '2026-12-09',
    limitations: 'Laboratory soil analysis is required for exact crop-specific nutrient rates.',
  },
];

export function normalizeDecisionCropId(rawCrop) {
  const txt = String(rawCrop || '').trim().toLowerCase();
  if (!txt || txt === 'unknown' || txt === 'other') return 'unknown';
  if (txt.includes('tomato')) return 'tomato';
  if (txt.includes('rice') || txt.includes('paddy')) return 'rice';
  if (txt.includes('mango')) return 'mango';
  if (txt.includes('maize') || txt.includes('corn')) return 'maize';
  if (txt.includes('potato')) return 'potato';
  if (txt.includes('ragi') || txt.includes('millet')) return 'ragi';
  return txt;
}

export function retrieveVerifiedKnowledge({ crop, growthStage }) {
  const cropId = normalizeDecisionCropId(crop);
  const cropMeta = SUPPORTED_DECISION_CROPS.find((c) => c.id === cropId) || null;
  const isSupported = Boolean(cropMeta);

  const stageNorm = String(growthStage || 'unknown').toLowerCase();
  const cropEntries = VERIFIED_KNOWLEDGE_ENTRIES.filter((e) => e.crop === cropId);
  const generalEntries = VERIFIED_KNOWLEDGE_ENTRIES.filter((e) => e.crop === 'general');

  // Prioritize stage-matched entries first while keeping other verified crop guidance accessible
  const sortedCropEntries = [...cropEntries].sort((a, b) => {
    const aMatch = a.growthStage === stageNorm ? 0 : 1;
    const bMatch = b.growthStage === stageNorm ? 0 : 1;
    return aMatch - bMatch;
  });

  const matchedEntries = [...sortedCropEntries, ...generalEntries];

  return {
    cropId,
    cropSupported: isSupported,
    cropMeta,
    knowledgeStatus: isSupported
      ? 'verified_supported'
      : 'unsupported_crop_general_only',
    entries: matchedEntries,
    sources: Array.from(
      new Map(
        matchedEntries.map((e) => [
          e.sourceUrl,
          {
            title: e.sourceTitle,
            url: e.sourceUrl,
            retrievedAt: e.publicationOrRetrievalDate,
            limitations: e.limitations,
          },
        ])
      ).values()
    ),
  };
}
