export const DISEASE_META = {
  tomato_early_blight: { cropKey: 'Tomato', healthy: false, pathogen: 'Alternaria solani' },
  tomato_late_blight: { cropKey: 'Tomato', healthy: false, pathogen: 'Phytophthora infestans' },
  tomato_healthy: { cropKey: 'Tomato', healthy: true, pathogen: '' },
  tomato_leaf_mold: { cropKey: 'Tomato', healthy: false, pathogen: 'Passalora fulva' },
  potato_early_blight: { cropKey: 'Potato', healthy: false, pathogen: 'Alternaria solani' },
  potato_healthy: { cropKey: 'Potato', healthy: true, pathogen: '' },
  corn_rust: { cropKey: 'Maize', healthy: false, pathogen: 'Puccinia sorghi' },
  corn_healthy: { cropKey: 'Maize', healthy: true, pathogen: '' },
  rice_blast: { cropKey: 'Rice', healthy: false, pathogen: 'Magnaporthe oryzae' },
  rice_brown_spot: { cropKey: 'Rice', healthy: false, pathogen: 'Bipolaris oryzae' },
  wheat_rust: { cropKey: 'Wheat', healthy: false, pathogen: 'Puccinia spp.' },
  mango_anthracnose: { cropKey: 'Mango', healthy: false, pathogen: 'Colletotrichum gloeosporioides' },
  mango_healthy: { cropKey: 'Mango', healthy: true, pathogen: '' },
  grape_black_rot: { cropKey: 'Grape', healthy: false, pathogen: 'Guignardia bidwellii' },
  apple_scab: { cropKey: 'Apple', healthy: false, pathogen: 'Venturia inaequalis' },
};

export const INDIAN_STATES = [
  'Andhra Pradesh',
  'Bihar',
  'Gujarat',
  'Haryana',
  'Karnataka',
  'Madhya Pradesh',
  'Maharashtra',
  'Punjab',
  'Rajasthan',
  'Tamil Nadu',
  'Telangana',
  'Uttar Pradesh',
  'West Bengal',
];

export const MANDI_DIRECTORY = {
  Maharashtra: {
    Nashik: ['Lasalgaon', 'Pimpalgaon', 'Nashik Main'],
    Pune: ['Gultekdi', 'Baramati'],
  },
  Punjab: {
    Ludhiana: ['Khanna', 'Jagraon'],
    Amritsar: ['Bhagtanwala', 'Rayya'],
  },
  'Madhya Pradesh': {
    Indore: ['Devi Ahilyabai Mandi', 'Mhow'],
    Bhopal: ['Karond Mandi'],
  },
  Karnataka: {
    Bagalkot: ['Bagalkot APMC', 'Hungund APMC', 'Mudhol APMC', 'Jamkhandi APMC', 'Badami APMC'],
    Belagavi: ['Belagavi APMC', 'Gokak APMC', 'Bailhongal APMC'],
    Vijayapura: ['Vijayapura APMC', 'Indi APMC'],
    Dharwad: ['Hubballi APMC', 'Dharwad APMC'],
    Gadag: ['Gadag APMC', 'Laxmeshwar APMC'],
    Koppal: ['Gangavathi APMC', 'Koppal APMC'],
    Bengaluru: ['Yeshwanthpur APMC', 'KR Market'],
    Kolar: ['Kolar APMC'],
    Mysuru: ['Bandipalya APMC'],
  },
  'Andhra Pradesh': {
    Guntur: ['Guntur Mirchi Yard', 'Tenali'],
  },
  'Uttar Pradesh': {
    Lucknow: ['Dubagga Mandi', 'Sitapur Road'],
  },
  Haryana: {
    Karnal: ['Karnal Grain Market', 'Gharaunda'],
  },
  Gujarat: {
    Rajkot: ['Gondal APMC', 'Rajkot Bedi'],
  },
  'Tamil Nadu': {
    Coimbatore: ['Mettupalayam', 'Pollachi'],
  },
  Telangana: {
    Hyderabad: ['Bowenpally', 'Gaddiannaram'],
  },
  Rajasthan: {
    Jaipur: ['Muhana Mandi', 'Kukerkheda'],
  },
  'West Bengal': {
    Hooghly: ['Singur', 'Tarakeswar'],
  },
  Bihar: {
    Patna: ['Musallahpur', 'Bihta'],
  },
};

export const DEMO_WEATHER_CITIES = [
  { name: 'Guntur', lat: 16.3067, lon: 80.4365 },
  { name: 'Bengaluru', lat: 12.9716, lon: 77.5946 },
  { name: 'Indore', lat: 22.7196, lon: 75.8577 },
  { name: 'Jaipur', lat: 26.9124, lon: 75.7873 },
  { name: 'Karnal', lat: 29.6857, lon: 76.9905 },
  { name: 'Lucknow', lat: 26.8467, lon: 80.9462 },
  { name: 'Ludhiana', lat: 30.901, lon: 75.8573 },
  { name: 'Nashik', lat: 19.9975, lon: 73.7898 },
  { name: 'Shimla', lat: 31.1048, lon: 77.1734 },
];

export const DEMO_WEATHER_PREVIEW = {
  location: 'Nashik, Maharashtra (Demo Preview)',
  temperature: 29,
  feelsLike: 31,
  humidity: 72,
  windSpeed: 11,
  rainProb: 35,
  sunrise: '06:34',
  sunset: '18:22',
  forecast: [
    { date: 'Day 1', tempMax: 30, tempMin: 21, rainProb: 35, windMax: 12 },
    { date: 'Day 2', tempMax: 29, tempMin: 20, rainProb: 60, windMax: 15 },
    { date: 'Day 3', tempMax: 28, tempMin: 20, rainProb: 45, windMax: 14 },
    { date: 'Day 4', tempMax: 31, tempMin: 21, rainProb: 20, windMax: 10 },
    { date: 'Day 5', tempMax: 32, tempMin: 22, rainProb: 15, windMax: 9 },
    { date: 'Day 6', tempMax: 31, tempMin: 21, rainProb: 25, windMax: 11 },
    { date: 'Day 7', tempMax: 30, tempMin: 20, rainProb: 30, windMax: 12 },
  ],
};

export const DEMO_MANDI_SNAPSHOT = [
  { id: 'm1', crop: 'Tomato', state: 'Maharashtra', district: 'Nashik', mandi: 'Lasalgaon', minPrice: 1200, maxPrice: 1850, modalPrice: 1550 },
  { id: 'm2', crop: 'Potato', state: 'Uttar Pradesh', district: 'Lucknow', mandi: 'Dubagga Mandi', minPrice: 1100, maxPrice: 1500, modalPrice: 1320 },
  { id: 'm3', crop: 'Wheat', state: 'Punjab', district: 'Ludhiana', mandi: 'Khanna', minPrice: 2275, maxPrice: 2450, modalPrice: 2350 },
  { id: 'm4', crop: 'Rice', state: 'Haryana', district: 'Karnal', mandi: 'Karnal Grain Market', minPrice: 2900, maxPrice: 3600, modalPrice: 3250 },
  { id: 'm5', crop: 'Maize', state: 'Karnataka', district: 'Bengaluru', mandi: 'Yeshwanthpur APMC', minPrice: 1850, maxPrice: 2200, modalPrice: 2040 },
  { id: 'm6', crop: 'Mango', state: 'Andhra Pradesh', district: 'Guntur', mandi: 'Tenali', minPrice: 3500, maxPrice: 5200, modalPrice: 4400 },
];

export const GOVT_SCHEMES = [
  {
    id: 'pm-kisan',
    nameKey: 'schPmKisanName',
    descKey: 'schPmKisanDesc',
    eligKey: 'schPmKisanElig',
    docsKey: 'schPmKisanDocs',
    benKey: 'schPmKisanBen',
    url: 'https://pmkisan.gov.in/',
    scope: 'Central',
    verifiedDate: '2026-04-01',
  },
  {
    id: 'pmfby',
    nameKey: 'schPmfbyName',
    descKey: 'schPmfbyDesc',
    eligKey: 'schPmfbyElig',
    docsKey: 'schPmfbyDocs',
    benKey: 'schPmfbyBen',
    url: 'https://pmfby.gov.in/',
    scope: 'Central',
    verifiedDate: '2026-04-01',
  },
  {
    id: 'kcc',
    nameKey: 'schKccName',
    descKey: 'schKccDesc',
    eligKey: 'schKccElig',
    docsKey: 'schKccDocs',
    benKey: 'schKccBen',
    url: 'https://www.myscheme.gov.in/schemes/kcc',
    scope: 'Central',
    verifiedDate: '2026-04-01',
  },
  {
    id: 'shc',
    nameKey: 'schShcName',
    descKey: 'schShcDesc',
    eligKey: 'schShcElig',
    docsKey: 'schShcDocs',
    benKey: 'schShcBen',
    url: 'https://soilhealth.dac.gov.in/',
    scope: 'Central',
    verifiedDate: '2026-04-01',
  },
  {
    id: 'pm-kusum',
    nameKey: 'schKusumName',
    descKey: 'schKusumDesc',
    eligKey: 'schKusumElig',
    docsKey: 'schKusumDocs',
    benKey: 'schKusumBen',
    url: 'https://pmkusum.mnre.gov.in/',
    scope: 'Central',
    verifiedDate: '2026-04-01',
  },
  {
    id: 'state-agri',
    nameKey: 'schStateName',
    descKey: 'schStateDesc',
    eligKey: 'schStateElig',
    docsKey: 'schStateDocs',
    benKey: 'schStateBen',
    url: 'https://www.myscheme.gov.in/search/category/Agriculture,Rural%20&%20Environment',
    scope: 'State',
    verifiedDate: '2026-04-01',
  },
];

export const STORE_CATEGORIES = [
  'seeds',
  'fertilizers',
  'cropProtection',
  'organic',
  'tools',
  'irrigation',
];

export const DEMO_STORE_PRODUCTS = [
  { id: 'p1', category: 'seeds', nameKey: 'prodSeedTomato', descKey: 'prodSeedTomatoDesc', price: 320, unitKey: 'unitPack' },
  { id: 'p2', category: 'seeds', nameKey: 'prodSeedWheat', descKey: 'prodSeedWheatDesc', price: 1450, unitKey: 'unitBag' },
  { id: 'p3', category: 'fertilizers', nameKey: 'prodFertNPK', descKey: 'prodFertNPKDesc', price: 480, unitKey: 'unitKg' },
  { id: 'p4', category: 'cropProtection', nameKey: 'prodProtNeem', descKey: 'prodProtNeemDesc', price: 390, unitKey: 'unitLitre' },
  { id: 'p5', category: 'organic', nameKey: 'prodOrgVermi', descKey: 'prodOrgVermiDesc', price: 350, unitKey: 'unitBag' },
  { id: 'p6', category: 'tools', nameKey: 'prodToolSprayer', descKey: 'prodToolSprayerDesc', price: 1650, unitKey: 'unitPiece' },
  { id: 'p7', category: 'irrigation', nameKey: 'prodIrrDrip', descKey: 'prodIrrDripDesc', price: 2400, unitKey: 'unitKit' },
  { id: 'p8', category: 'organic', nameKey: 'prodOrgTricho', descKey: 'prodOrgTrichoDesc', price: 260, unitKey: 'unitKg' },
];

export const EXPENSE_CATEGORIES = [
  'seeds',
  'fertilizers',
  'pesticides',
  'irrigation',
  'labour',
  'machinery',
  'transportation',
  'otherExpenses',
];
