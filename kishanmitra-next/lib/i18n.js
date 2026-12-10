import { uiEntriesPart1 } from './locales/uiPart1.js';
import { uiEntriesPart2 } from './locales/uiPart2.js';
import { uiEntriesPart3 } from './locales/uiPart3.js';
import { uiEntriesPart4 } from './locales/uiPart4.js';
import { domainEntries } from './locales/domain.js';
import { diseaseDetails } from './locales/diseases.js';
import { v3UiEntries } from './locales/v3Ui.js';
import { v3SchemeEntries } from './locales/v3Schemes.js';
import { v3ProductEntries } from './locales/v3Products.js';
import { v4Entries } from './locales/v4Branding.js';
import { v5DecisionEntries } from './locales/v5Decision.js';
import { v5SprintEntries } from './locales/v5Sprint.js';

export const languageNames = {
  en: 'English',
  hi: 'हिन्दी',
  mr: 'मराठी',
  pa: 'ਪੰਜਾਬੀ',
  ta: 'தமிழ்',
  te: 'తెలుగు',
  kn: 'ಕನ್ನಡ',
  bn: 'বাংলা',
  gu: 'ગુજરાતી',
};

export const speechLangMap = {
  en: 'en-IN',
  hi: 'hi-IN',
  mr: 'mr-IN',
  pa: 'pa-IN',
  ta: 'ta-IN',
  te: 'te-IN',
  kn: 'kn-IN',
  bn: 'bn-IN',
  gu: 'gu-IN',
};

const langs = Object.keys(languageNames);
export const dict = Object.fromEntries(langs.map((l) => [l, {}]));

const merged = {
  ...uiEntriesPart1,
  ...uiEntriesPart2,
  ...uiEntriesPart3,
  ...uiEntriesPart4,
  ...domainEntries,
  ...v3UiEntries,
  ...v3SchemeEntries,
  ...v3ProductEntries,
  ...v4Entries,
  ...v5DecisionEntries,
  ...v5SprintEntries,
};

for (const [key, translations] of Object.entries(merged)) {
  for (const l of langs) {
    dict[l][key] = translations[l] ?? translations.en;
  }
}

for (const [diseaseId, fields] of Object.entries(diseaseDetails)) {
  for (const [fieldKey, translations] of Object.entries(fields)) {
    const fullKey = `dis_${diseaseId}_${fieldKey}`;
    for (const l of langs) {
      dict[l][fullKey] = translations[l] ?? translations.en;
    }
  }
}

export const db = [
  'tomato_early_blight',
  'tomato_late_blight',
  'tomato_healthy',
  'tomato_leaf_mold',
  'potato_early_blight',
  'potato_healthy',
  'corn_rust',
  'corn_healthy',
  'rice_blast',
  'rice_brown_spot',
  'wheat_rust',
  'mango_anthracnose',
  'mango_healthy',
  'grape_black_rot',
  'apple_scab',
];

export const primaryPages = [
  'home',
  'detect',
  'dashboard',
  'decision',
  'weather',
  'mandi',
  'crop-calendar',
  'farm-economics',
  'farmer-support',
];

export const secondaryPages = [
  'live',
  'profit-tracker',
  'sell-strategy',
  'govt-schemes',
  'experts',
  'store',
  'chatbot',
  'login',
  'profile',
  'settings',
  'alerts',
  'admin',
];

export const pages = [...primaryPages, ...secondaryPages];

export const answer = {
  en: 'KrishiMitra AI backend is not connected yet. For accurate diagnosis or chemical dosage, consult a local agricultural officer or call Kisan Call Centre (1800-180-1551).',
  hi: 'कृषिमित्र एआई बैकएंड अभी कनेक्ट नहीं है। सटीक रोग पहचान या दवा खुराक के लिए स्थानीय कृषि अधिकारी से मिलें या किसान कॉल सेंटर (1800-180-1551) पर कॉल करें।',
  mr: 'कृषिमित्र एआय बॅकएंड अद्याप जोडलेले नाही. अचूक निदान व मात्रेसाठी स्थानिक कृषी अधिकाऱ्यांशी किंवा किसान कॉल सेंटर (1800-180-1551) शी संपर्क साधा.',
  pa: 'ਕ੍ਰਿਸ਼ੀਮਿੱਤਰ AI ਬੈਕਐਂਡ ਅਜੇ ਜੁੜਿਆ ਨਹੀਂ ਹੈ। ਸਹੀ ਜਾਂਚ ਜਾਂ ਦਵਾਈ ਦੀ ਖੁਰਾਕ ਲਈ ਸਥਾਨਕ ਖੇਤੀ ਅਧਿਕਾਰੀ ਜਾਂ ਕਿਸਾਨ ਕਾਲ ਸੈਂਟਰ (1800-180-1551) ਨਾਲ ਸੰਪਰਕ ਕਰੋ।',
  ta: 'கிருஷிமித்ரா AI பின்தளம் இன்னும் இணைக்கப்படவில்லை. சரியான ஆலோசனைக்கு உள்ளூர் வேளாண் அதிகாரி அல்லது கிசான் அழைப்பு மையத்தை (1800-180-1551) தொடர்பு கொள்ளவும்.',
  te: 'కృషిమిత్ర AI బ్యాకెండ్ ఇంకా కనెక్ట్ కాలేదు. ఖచ్చితమైన సలహా కోసం స్థానిక వ్యవసాయ అధికారిని లేదా కిసాన్ కాల్ సెంటర్ (1800-180-1551) ను సంప్రదించండి.',
  kn: 'ಕೃಷಿಮಿತ್ರ AI ಬ್ಯಾಕೆಂಡ್ ಇನ್ನೂ ಸಂಪರ್ಕಗೊಂಡಿಲ್ಲ. ನಿಖರ ಸಲಹೆಗಾಗಿ ಸ್ಥಳೀಯ ಕೃಷಿ ಅಧಿಕಾರಿ ಅಥವಾ ಕಿಸಾನ್ ಕಾಲ್ ಸೆಂಟರ್ (1800-180-1551) ಸಂಪರ್ಕಿಸಿ.',
  bn: 'কৃষিমিত্র এআই ব্যাকএন্ড এখনও যুক্ত নয়। সঠিক পরামর্শের জন্য স্থানীয় কৃষি কর্মকর্তা বা কিষাণ কল সেন্টারে (1800-180-1551) যোগাযোগ করুন।',
  gu: 'કૃષિમિત્ર AI બેકએન્ડ હજી જોડાયેલું નથી. ચોક્કસ સલાહ માટે સ્થાનિક કૃષિ અધિકારી અથવા કિસાન કોલ સેન્ટર (1800-180-1551) નો સંપર્ક કરો.',
};

export function getDiseaseText(lang, diseaseId, field) {
  const key = `dis_${diseaseId}_${field}`;
  return dict[lang]?.[key] ?? dict.en?.[key] ?? '';
}
