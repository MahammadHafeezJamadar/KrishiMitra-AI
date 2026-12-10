/**
 * Multilingual localization layer for Hybrid Farm Decision Plans.
 * Supports all 9 KrishiMitra AI languages: en, hi, kn, te, ta, mr, pa, bn, gu.
 * Prioritizes Kannada (kn) and Hindi (hi), preserves exact numbers, units,
 * URLs, chemical names, and safety boundaries, and transparently discloses
 * untranslated verbatim references.
 */

export const SUPPORTED_PLAN_LANGS = ['en', 'hi', 'kn', 'te', 'ta', 'mr', 'pa', 'bn', 'gu'];

const SECTION_LABELS = {
  en: {
    A: 'A. Farm Overview',
    B: 'B. Immediate Actions',
    C: 'C. Irrigation Management',
    D: 'D. Nutrient Management',
    E: 'E. Weather-Based Precautions',
    F: 'F. Disease Prevention',
    G: 'G. Seven-Day Farming Action Plan',
    H: 'H. Budget Management',
    I: 'I. Harvest & Storage Planning',
    J: 'J. Sources & Limitations',
  },
  kn: {
    A: 'A. ಕೃಷಿ ಕ್ಷೇತ್ರದ ಸಾರಾಂಶ',
    B: 'B. ತಕ್ಷಣದ ಕ್ರಮಗಳು',
    C: 'C. ನೀರಾವರಿ ನಿರ್ವಹಣೆ',
    D: 'D. ಪೋಷಕಾಂಶ ನಿರ್ವಹಣೆ',
    E: 'E. ಹವಾಮಾನ ಆಧಾರಿತ ಮುನ್ನೆಚ್ಚರಿಕೆಗಳು',
    F: 'F. ರೋಗ ತಡೆಗಟ್ಟುವಿಕೆ',
    G: 'G. ಏಳು ದಿನಗಳ ಕೃಷಿ ಕಾರ್ಯಯೋಜನೆ',
    H: 'H. ಬಜೆಟ್ ಮತ್ತು ವೆಚ್ಚ ನಿರ್ವಹಣೆ',
    I: 'I. ಕೊಯ್ಲು ಮತ್ತು ಸಂಗ್ರಹಣೆ ಯೋಜನೆ',
    J: 'J. ಮೂಲಗಳು ಮತ್ತು ಮಿತಿಗಳು',
  },
  hi: {
    A: 'A. खेत का अवलोकन',
    B: 'B. तत्काल आवश्यक कार्य',
    C: 'C. सिंचाई प्रबंधन',
    D: 'D. पोषक तत्व प्रबंधन',
    E: 'E. मौसम आधारित सावधानियां',
    F: 'F. रोग रोकथाम मार्गदर्शन',
    G: 'G. 7-दिवसीय कृषि कार्य योजना',
    H: 'H. बजट प्रबंधन',
    I: 'I. कटाई और भंडारण योजना',
    J: 'J. स्रोत और सीमाएं',
  },
  te: {
    A: 'A. పొలం అవలోకనం',
    B: 'B. తక్షణ చర్యలు',
    C: 'C. నీటిపారుదల నిర్వహణ',
    D: 'D. పోషక నిర్వహణ',
    E: 'E. వాతావరణ జాగ్రత్తలు',
    F: 'F. వ్యాధి నివారణ',
    G: 'G. ఏడు రోజుల వ్యవసాయ ప్రణాళిక',
    H: 'H. బడ్జెట్ నిర్వహణ',
    I: 'I. కోత & నిల్వ ప్రణాళిక',
    J: 'J. ఆధారాలు & పరిమితులు',
  },
  ta: {
    A: 'A. பண்ணை மேலோட்டம்',
    B: 'B. உடனடி நடவடிக்கைகள்',
    C: 'C. நீர்ப்பாசன மேலாண்மை',
    D: 'D. ஊட்டச்சத்து மேலாண்மை',
    E: 'E. வானிலை முன்னெச்சரிக்கைகள்',
    F: 'F. நோய் தடுப்பு',
    G: 'G. ஏழு நாள் விவசாய செயல் திட்டம்',
    H: 'H. பட்ஜெட் மேலாண்மை',
    I: 'I. அறுவடை & சேமிப்பு திட்டமிடல்',
    J: 'J. ஆதாரங்கள் & வரம்புகள்',
  },
  mr: {
    A: 'A. शेताचा आढावा',
    B: 'B. तात्काळ करायची कामे',
    C: 'C. सिंचन व्यवस्थापन',
    D: 'D. अन्नद्रव्य व्यवस्थापन',
    E: 'E. हवामानानुसार खबरदारी',
    F: 'F. रोग प्रतिबंधक उपाय',
    G: 'G. ७ दिवसांचा शेती कृती आराखडा',
    H: 'H. बजेट व्यवस्थापन',
    I: 'I. काढणी आणि साठवणूक नियोजन',
    J: 'J. स्रोत आणि मर्यादा',
  },
  pa: {
    A: 'A. ਖੇਤ ਦਾ ਵੇਰਵਾ',
    B: 'B. ਤੁਰੰਤ ਕਰਨ ਯੋਗ ਕੰਮ',
    C: 'C. ਸਿੰਚਾਈ ਪ੍ਰਬੰਧਨ',
    D: 'D. ਖਾਦ ਅਤੇ ਪੋਸ਼ਕ ਤੱਤ ਪ੍ਰਬੰਧਨ',
    E: 'E. ਮੌਸਮ ਅਧਾਰਿਤ ਸਾਵਧਾਨੀਆਂ',
    F: 'F. ਰੋਗ ਰੋਕਥਾਮ ਸਲਾਹ',
    G: 'G. 7-ਦਿਨਾਂ ਦੀ ਖੇਤੀ ਕਾਰਜ ਯੋਜਨਾ',
    H: 'H. ਬਜਟ ਪ੍ਰਬੰਧਨ',
    I: 'I. ਕਟਾਈ ਅਤੇ ਭੰਡਾਰਨ ਯੋਜਨਾ',
    J: 'J. ਸਰੋਤ ਅਤੇ ਸੀਮਾਵਾਂ',
  },
  bn: {
    A: 'A. খামারের সংক্ষিপ্ত বিবরণ',
    B: 'B. জরুরি পদক্ষেপ',
    C: 'C. সেচ ব্যবস্থাপনা',
    D: 'D. পুষ্টি ব্যবস্থাপনা',
    E: 'E. আবহাওয়া-ভিত্তিক সতর্কতা',
    F: 'F. রোগ প্রতিরোধ',
    G: 'G. ৭-দিনের কৃষি কর্মপরিকল্পনা',
    H: 'H. বাজেট ব্যবস্থাপনা',
    I: 'I. ফসল কাটা ও সংরক্ষণ পরিকল্পনা',
    J: 'J. তথ্যসূত্র ও সীমাবদ্ধতা',
  },
  gu: {
    A: 'A. ખેતરની ઝાંખી',
    B: 'B. તાત્કાલિક પગલાં',
    C: 'C. સિંચાઈ વ્યવસ્થાપન',
    D: 'D. પોષક તત્વોનું વ્યવસ્થાપન',
    E: 'E. હવામાન આધારિત સાવચેતીઓ',
    F: 'F. રોગ નિવારણ',
    G: 'G. ૭-દિવસીય ખેતી કાર્ય યોજના',
    H: 'H. બજેટ વ્યવસ્થાપન',
    I: 'I. લણણી અને સંગ્રહ આયોજન',
    J: 'J. સ્ત્રોતો અને મર્યાદાઓ',
  },
};

const PRIORITY_LABELS = {
  en: { urgent: 'Urgent', high: 'High Priority', recommended: 'Recommended', optional: 'Optional' },
  kn: { urgent: 'ತುರ್ತು', high: 'ಹೆಚ್ಚಿನ ಆದ್ಯತೆ', recommended: 'ಶಿಫಾರಸು ಮಾಡಲಾಗಿದೆ', optional: 'ಐಚ್ಛಿಕ' },
  hi: { urgent: 'तत्काल', high: 'उच्च प्राथमिकता', recommended: 'अनुशंसित', optional: 'वैकल्पिक' },
  te: { urgent: 'అత్యవసరం', high: 'అధిక ప్రాధాన్యత', recommended: 'సిఫార్సు చేయబడింది', optional: 'ఐచ్ఛికం' },
  ta: { urgent: 'அவசரம்', high: 'உயர் முன்னுரிமை', recommended: 'பரிந்துரைக்கப்பட்டது', optional: 'விருப்பத்தேர்வு' },
  mr: { urgent: 'तातडीचे', high: 'उच्च प्राधान्य', recommended: 'शिफारस केलेले', optional: 'पर्यायी' },
  pa: { urgent: 'ਤੁਰੰਤ', high: 'ਉੱਚ ਤਰਜੀਹ', recommended: 'ਸਿਫ਼ਾਰਸ਼ ਕੀਤੀ', optional: 'ਵਿਕਲਪਿਕ' },
  bn: { urgent: 'জরুরি', high: 'উচ্চ অগ্রাধিকার', recommended: 'সুপারিশকৃত', optional: 'ঐচ্ছিক' },
  gu: { urgent: 'તાત્કાલિક', high: 'ઉચ્ચ પ્રાથમિકતા', recommended: 'ભલામણ કરેલ', optional: 'વૈકલ્પિક' },
};

const TERM_TRANSLATIONS = {
  kn: {
    crop: 'ಬೆಳೆ', acres: 'ಎಕರೆ', stage: 'ಹಂತ', soil: 'ಮಣ್ಣು', water: 'ನೀರು', budget: 'ಬಜೆಟ್',
    cropAge: 'ಬೆಳೆಯ ವಯಸ್ಸು', days: 'ದಿನಗಳು', notEntered: 'ನಮೂದಿಸಲಾಗಿಲ್ಲ',
    disclaimer: 'ಎಚ್ಚರಿಕೆ: ಇದು AI ಮತ್ತು ಪರಿಶೀಲಿಸಿದ ಕೃಷಿ ನಿಯಮಗಳ ಆಧಾರಿತ ಯೋಜನೆಯಾಗಿದೆ. ಯಾವುದೇ ರಾಸಾಯನಿಕ ಸಿಂಪಡಣೆ ಅಥವಾ ರಸಗೊಬ್ಬರ ಬಳಸುವ ಮೊದಲು ರೈತ ಸಂಪರ್ಕ ಕೇಂದ್ರ (RSK) / ಕೃಷಿ ವಿಜ್ಞಾನ ಕೇಂದ್ರ (KVK) ಅಧಿಕಾರಿಗಳನ್ನು ಸಂಪರ್ಕಿಸಿ.',
    experimentalGuard: 'ಪ್ರಾಯೋಗಿಕ ರೋಗ ಪತ್ತೆ ಮಾದರಿ (V1) ಫಲಿತಾಂಶವು ಕೇವಲ ಅರಿವಿಗಾಗಿ ಮಾತ್ರ; ಕ್ಷೇತ್ರ ಪರಿಶೀಲನೆ ಮುಗಿಯುವವರೆಗೆ ಕೀಟನಾಶಕ ಶಿಫಾರಸು ಮಾಡಲಾಗುವುದಿಲ್ಲ.',
    unsupportedCropNote: 'ಈ ಬೆಳೆಗೆ ಪರಿಶೀಲಿಸಿದ ಜ್ಞಾನಕೋಶ ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ. ಸಾಮಾನ್ಯ ಮಣ್ಣು ಮತ್ತು ನೀರಿನ ಮಾರ್ಗದರ್ಶನ ಮಾತ್ರ ನೀಡಲಾಗಿದೆ.',
    weatherUnavailable: 'ಈ ಸ್ಥಳಕ್ಕೆ ನೇರ ಹವಾಮಾನ ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ. ಕೆಲಸ ಪ್ರಾರಂಭಿಸುವ ಮೊದಲು ಸ್ಥಳೀಯ ಮಳೆ ಮತ್ತು ಮಣ್ಣಿನ ತೇವಾಂಶ ಪರಿಶೀಲಿಸಿ.',
    disclosure: 'ಸೂಚನೆ: ಮೂಲ ಸಂಸ್ಥೆಗಳ ಹೆಸರುಗಳು (ICAR/UAS), URLಗಳು, ಸಂಖ್ಯೆಗಳು, ದಿನಾಂಕಗಳು ಮತ್ತು ಬಳಕೆದಾರರ ಮುಕ್ತ ಟಿಪ್ಪಣಿಗಳು ನಿಖರತೆಗಾಗಿ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿಯೇ ಉಳಿಸಲಾಗಿದೆ.',
    ruleModeLabel: 'ಪರಿಶೀಲಿಸಿದ ನಿಯಮ ಆಧಾರಿತ ಯೋಜನೆ (AI ಒದಗಿಸುವವರು ಸಂಪರ್ಕಗೊಂಡಿಲ್ಲ)',
    soilFingerCheck: 'ನೀರಾವರಿ ಪ್ರಾರಂಭಿಸುವ ಮೊದಲು 5-8 ಸೆಂ.ಮೀ ಆಳದಲ್ಲಿ ಮಣ್ಣಿನ ತೇವಾಂಶವನ್ನು ಕೈಯಿಂದ ಪರೀಕ್ಷಿಸಿ.',
    rainSkipAdvice: 'ಮುಂದಿನ 48 ಗಂಟೆಗಳಲ್ಲಿ ಮಳೆ ಸಾಧ್ಯತೆ ಇರುವುದರಿಂದ ಸಾಮಾನ್ಯ ನೀರಾವರಿ ಮುಂದೂಡಿ ಮತ್ತು ಬಸಿಗಾಲುವೆಗಳನ್ನು ಸ್ವಚ್ಛಗೊಳಿಸಿ.',
    highWindAdvice: 'ಗಾಳಿಯ ವೇಗ ಹೆಚ್ಚಿರುವುದರಿಂದ ಸಿಂಪಡಣೆಯನ್ನು ಮುಂದೂಡಿ.',
    heatAdvice: 'ಹೆಚ್ಚಿನ ತಾಪಮಾನದ ಕಾರಣ ಬೆಳಿಗ್ಗೆ ಅಥವಾ ಸಂಜೆ ಮಾತ್ರ ನೀರಾವರಿ ನೀಡಿ ಮತ್ತು ಮಲ್ಚಿಂಗ್ ಬಳಸಿ.',
    humidityWatch: 'ಹೆಚ್ಚಿನ ತೇವಾಂಶ ದಾಖಲಾಗಿದೆ — ರೋಗ ಲಕ್ಷಣಗಳಿಗಾಗಿ ಎಲೆಗಳ ಕೆಳಭಾಗವನ್ನು ಪರಿಶೀಲಿಸಿ (ಇದು ಹವಾಮಾನ ಮುನ್ನೆಚ್ಚರಿಕೆ ಮಾತ್ರ).',
    shcCollect: 'ಮಣ್ಣಿನ pH, ಸಾವಯವ ಇಂಗಾಲ ಮತ್ತು ಪೋಷಕಾಂಶ ಮಟ್ಟ ತಿಳಿಯಲು ಸರ್ಕಾರಿ Soil Health Card ಪರೀಕ್ಷೆ ಮಾಡಿಸಿ.',
    harvestGeneral: 'ಕೊಯ್ಲಿಗೆ ಮುನ್ನ ಉತ್ತಮ ಗುಣಮಟ್ಟದ ಉತ್ಪನ್ನವನ್ನು ಒಣ ಮತ್ತು ಗಾಳಿಯಾಡುವ ಸ್ಥಳದಲ್ಲಿ ಸಂಗ್ರಹಿಸಿ.',
  },
  hi: {
    crop: 'फसल', acres: 'एकड़', stage: 'अवस्था', soil: 'मिट्टी', water: 'पानी', budget: 'बजट',
    cropAge: 'फसल की आयु', days: 'दिन', notEntered: 'दर्ज नहीं',
    disclaimer: 'चेतावनी: यह योजना सत्यापित कृषि नियमों पर आधारित है। किसी भी कीटनाशक या रासायनिक उपचार से पहले अपने नजदीकी KVK / कृषि अधिकारी से सलाह लें।',
    experimentalGuard: 'प्रायोगिक रोग मॉडल (V1) परिणाम केवल जानकारी के लिए हैं; स्वतंत्र क्षेत्र सत्यापन तक कीटनाशक की सिफारिश नहीं की जाती।',
    unsupportedCropNote: 'इस फसल के लिए सत्यापित डेटाबेस प्रविष्टि उपलब्ध नहीं है। केवल सामान्य मिट्टी-जल मार्गदर्शन दिया गया है।',
    weatherUnavailable: 'इस स्थान का लाइव मौसम डेटा उपलब्ध नहीं है। सिंचाई से पहले खेत में मिट्टी की नमी जांचें।',
    disclosure: 'नोट: सटीकता के लिए स्रोत संस्थानों के नाम, URL, संख्याएं और उपयोगकर्ता की मुक्त टिप्पणी मूल रूप में रखी गई हैं।',
    ruleModeLabel: 'सत्यापित नियम-आधारित योजना (AI सेवा कनेक्ट नहीं है)',
    soilFingerCheck: 'सिंचाई से पहले 5-8 सेमी गहराई पर हाथ से मिट्टी की नमी की जांच करें।',
    rainSkipAdvice: 'अगले 48 घंटों में बारिश की संभावना है — नियमित सिंचाई टालें और जल निकासी नालियां साफ रखें।',
    highWindAdvice: 'तेज हवा के दौरान छिड़काव स्थगित करें।',
    heatAdvice: 'उच्च तापमान के कारण सुबह जल्दी या शाम को सिंचाई करें और पलवार (मल्च) का उपयोग करें।',
    humidityWatch: 'उच्च नमी दर्ज — केवल मौसम चेतावनी के रूप में पत्तियों की निचली सतह की नियमित जांच करें।',
    shcCollect: 'सटीक उर्वरक मात्रा के लिए सरकारी Soil Health Card मिट्टी परीक्षण कराएं।',
    harvestGeneral: 'कटाई के बाद फसल को साफ, सूखे और हवादार स्थान पर संग्रहित करें।',
  },
  te: {
    crop: 'పంట', acres: 'ఎకరాలు', stage: 'దశ', soil: 'నేల', water: 'నీరు', budget: 'బడ్జెట్',
    cropAge: 'పంట వయసు', days: 'రోజులు', notEntered: 'నమోదు చేయలేదు',
    disclaimer: 'గమనిక: ఇది ధృవీకరించబడిన వ్యవసాయ నియమాలపై ఆధారపడిన ప్రణాళిక. రసాయన మందులు వాడే ముందు KVK / వ్యవసాయ అధికారిని సంప్రదించండి.',
    experimentalGuard: 'ప్రయోగాత్మక వ్యాధి గుర్తింపు (V1) ఫలితం అవగాహన కోసం మాత్రమే; పురుగుమందుల సిఫార్సు అనుమతించబడదు.',
    unsupportedCropNote: 'ఈ పంటకు ధృవీకరించబడిన సమాచారం లేదు. సాధారణ సాగు మార్గదర్శకాలు మాత్రమే అందించబడ్డాయి.',
    weatherUnavailable: 'ప్రస్తుత వాతావరణ డేటా అందుబాటులో లేదు. నేల తేమను నేరుగా పరిశీలించండి.',
    disclosure: 'గమనిక: ఖచ్చితత్వం కోసం సంస్థల పేర్లు, URLలు మరియు సంఖ్యలు అసలు రూపంలో ఉంచబడ్డాయి.',
    ruleModeLabel: 'ధృవీకరించబడిన నియమ ఆధారిత ప్రణాళిక',
    soilFingerCheck: 'నీటిపారుదలకు ముందు 5-8 సెం.మీ లోతులో నేల తేమను పరిశీలించండి.',
    rainSkipAdvice: 'వచ్చే 48 గంటల్లో వర్ష సూచన ఉన్నందున నీటిపారుదలను వాయిదా వేయండి.',
    highWindAdvice: 'గాలి వేగం ఎక్కువగా ఉన్నందున పిచికారీ వాయిదా వేయండి.',
    heatAdvice: 'అధిక ఉష్ణోగ్రత కారణంగా ఉదయం లేదా సాయంత్రం మాత్రమే నీరు పెట్టండి.',
    humidityWatch: 'అధిక తేమ ఉంది — ఆకుల కింది భాగాన్ని పరిశీలించండి.',
    shcCollect: 'సరైన ఎరువుల కోసం Soil Health Card పరీక్ష చేయించండి.',
    harvestGeneral: 'కోత తర్వాత పంటను శుభ్రమైన, గాలి ఆడే ప్రదేశంలో నిల్వ చేయండి.',
  },
  ta: {
    crop: 'பயிர்', acres: 'ஏக்கர்', stage: 'நிலை', soil: 'மண்', water: 'நீர்', budget: 'பட்ஜெட்',
    cropAge: 'பயிர் வயது', days: 'நாட்கள்', notEntered: 'உள்ளிடப்படவில்லை',
    disclaimer: 'எச்சரிக்கை: இது சரிபார்க்கப்பட்ட வேளாண் விதிகளின் அடிப்படையிலான திட்டம். ரசாயன மருந்து தெளிப்பதற்கு முன் KVK / வேளாண் அலுவலரை அணுகவும்.',
    experimentalGuard: 'சோதனை நோய் கண்டறிதல் (V1) முடிவு விழிப்புணர்வுக்காக மட்டுமே; பூச்சிக்கொல்லி பரிந்துரை அனுமதிக்கப்படாது.',
    unsupportedCropNote: 'இந்தப் பயிருக்கு சரிபார்க்கப்பட்ட தரவு இல்லை. பொதுவான வழிகாட்டுதல் மட்டுமே வழங்கப்பட்டுள்ளது.',
    weatherUnavailable: 'நேரடி வானிலை தகவல் கிடைக்கவில்லை. பாசனத்திற்கு முன் மண்ணின் ஈரப்பதத்தை சரிபார்க்கவும்.',
    disclosure: 'குறிப்பு: துல்லியத்திற்காக மூல நிறுவனங்களின் பெயர்கள், URLகள் மற்றும் எண்கள் அசல் வடிவில் வைக்கப்பட்டுள்ளன.',
    ruleModeLabel: 'சரிபார்க்கப்பட்ட விதி அடிப்படையிலான திட்டம்',
    soilFingerCheck: 'நீர்ப்பாசனத்திற்கு முன் 5-8 செ.மீ ஆழத்தில் மண் ஈரப்பதத்தை சரிபார்க்கவும்.',
    rainSkipAdvice: 'அடுத்த 48 மணி நேரத்தில் மழை வாய்ப்பு உள்ளதால் நீர்ப்பாசனத்தை ஒத்திவைக்கவும்.',
    highWindAdvice: 'அதிக காற்று வீசுவதால் தெளிப்பதை ஒத்திவைக்கவும்.',
    heatAdvice: 'அதிக வெப்பம் காரணமாக காலை அல்லது மாலை வேளையில் மட்டும் பாசனம் செய்யவும்.',
    humidityWatch: 'அதிக ஈரப்பதம் உள்ளது — இலைகளின் அடிப்பகுதியை ஆய்வு செய்யவும்.',
    shcCollect: 'துல்லியமான உர அளவுக்கு Soil Health Card மண் பரிசோதனை செய்யவும்.',
    harvestGeneral: 'அறுவடைக்குப் பிறகு உலர்ந்த, காற்றோட்டமான இடத்தில் சேமிக்கவும்.',
  },
  mr: {
    crop: 'पीक', acres: 'एकर', stage: 'टप्पा', soil: 'माती', water: 'पाणी', budget: 'बजेट',
    cropAge: 'पिकाचे वय', days: 'दिवस', notEntered: 'नोंदवले नाही',
    disclaimer: 'सूचना: ही योजना प्रमाणित कृषी नियमांवर आधारित आहे. कोणतीही फवारणी करण्यापूर्वी KVK / कृषी अधिकाऱ्याचा सल्ला घ्या.',
    experimentalGuard: 'प्रायोगिक रोग ओळख (V1) केवळ माहितीसाठी आहे; कीटकनाशक शिफारस केली जात नाही.',
    unsupportedCropNote: 'या पिकासाठी प्रमाणित माहिती उपलब्ध नाही. फक्त सामान्य मार्गदर्शन दिले आहे.',
    weatherUnavailable: 'हवामान डेटा उपलब्ध नाही. सिंचनापूर्वी जमिनीतील ओलावा तपासा.',
    disclosure: 'टीप: अचूकतेसाठी स्रोत संस्थांची नावे, URL आणि आकडेवारी मूळ स्वरूपात ठेवली आहे.',
    ruleModeLabel: 'प्रमाणित नियम-आधारित आराखडा',
    soilFingerCheck: 'पाणी देण्यापूर्वी 5-8 सेमी खोलीवर मातीचा ओलावा तपासा.',
    rainSkipAdvice: 'पुढील 48 तासांत पावसाची शक्यता असल्याने सिंचन पुढे ढकला आणि निचरा मोकळा ठेवा.',
    highWindAdvice: 'वेगवान वाऱ्यामुळे फवारणी टाळा.',
    heatAdvice: 'जास्त तापमानामुळे सकाळी लवकर किंवा संध्याकाळी सिंचन करा.',
    humidityWatch: 'जास्त आर्द्रता आहे — पानांच्या खालच्या बाजूची तपासणी करा.',
    shcCollect: 'अचूक खत मात्रेसाठी Soil Health Card चाचणी करून घ्या.',
    harvestGeneral: 'काढणीनंतर पीक कोरड्या आणि हवेशीर जागी साठवा.',
  },
  pa: {
    crop: 'ਫ਼ਸਲ', acres: 'ਏਕੜ', stage: 'ਪੜਾਅ', soil: 'ਮਿੱਟੀ', water: 'ਪਾਣੀ', budget: 'ਬਜਟ',
    cropAge: 'ਫ਼ਸਲ ਦੀ ਉਮਰ', days: 'ਦਿਨ', notEntered: 'ਦਰਜ ਨਹੀਂ',
    disclaimer: 'ਚੇਤਾਵਨੀ: ਇਹ ਯੋਜਨਾ ਪ੍ਰਮਾਣਿਤ ਖੇਤੀ ਨਿਯਮਾਂ ਤੇ ਅਧਾਰਿਤ ਹੈ। ਕਿਸੇ ਵੀ ਦਵਾਈ ਦੇ ਛਿੜਕਾਅ ਤੋਂ ਪਹਿਲਾਂ KVK / ਖੇਤੀ ਮਾਹਿਰ ਦੀ ਸਲਾਹ ਲਓ।',
    experimentalGuard: 'ਪ੍ਰਯੋਗਾਤਮਕ ਰੋਗ ਮਾਡਲ (V1) ਸਿਰਫ਼ ਜਾਣਕਾਰੀ ਲਈ ਹੈ; ਕੀਟਨਾਸ਼ਕ ਦੀ ਸਿਫ਼ਾਰਸ਼ ਨਹੀਂ ਕੀਤੀ ਜਾਂਦੀ।',
    unsupportedCropNote: 'ਇਸ ਫ਼ਸਲ ਲਈ ਪ੍ਰਮਾਣਿਤ ਜਾਣਕਾਰੀ ਉਪਲਬਧ ਨਹੀਂ ਹੈ। ਸਿਰਫ਼ ਆਮ ਸਲਾਹ ਦਿੱਤੀ ਗਈ ਹੈ।',
    weatherUnavailable: 'ਲਾਈਵ ਮੌਸਮ ਡਾਟਾ ਉਪਲਬਧ ਨਹੀਂ ਹੈ। ਸਿੰਚਾਈ ਤੋਂ ਪਹਿਲਾਂ ਮਿੱਟੀ ਦੀ ਨਮੀ ਜਾਂਚੋ।',
    disclosure: 'ਨੋਟ: ਸਹੀ ਜਾਣਕਾਰੀ ਲਈ ਸਰੋਤ ਸੰਸਥਾਵਾਂ ਦੇ ਨਾਮ, URL ਅਤੇ ਅੰਕੜੇ ਮੂਲ ਰੂਪ ਵਿੱਚ ਰੱਖੇ ਗਏ ਹਨ।',
    ruleModeLabel: 'ਪ੍ਰਮਾਣਿਤ ਨਿਯਮ-ਅਧਾਰਿਤ ਯੋਜਨਾ',
    soilFingerCheck: 'ਸਿੰਚਾਈ ਤੋਂ ਪਹਿਲਾਂ 5-8 ਸੈਂ.ਮੀ. ਡੂੰਘਾਈ ਤੇ ਮਿੱਟੀ ਦੀ ਨਮੀ ਚੈੱਕ ਕਰੋ।',
    rainSkipAdvice: 'ਅਗਲੇ 48 ਘੰਟਿਆਂ ਵਿੱਚ ਮੀਂਹ ਦੀ ਸੰਭਾਵਨਾ ਹੈ — ਸਿੰਚਾਈ ਮੁਲਤਵੀ ਕਰੋ।',
    highWindAdvice: 'ਤੇਜ਼ ਹਵਾ ਦੌਰਾਨ ਛਿੜਕਾਅ ਨਾ ਕਰੋ।',
    heatAdvice: 'ਵੱਧ ਗਰਮੀ ਕਾਰਨ ਸਵੇਰੇ ਜਾਂ ਸ਼ਾਮ ਨੂੰ ਸਿੰਚਾਈ ਕਰੋ।',
    humidityWatch: 'ਵੱਧ ਨਮੀ ਦਰਜ — ਪੱਤਿਆਂ ਦੀ ਜਾਂਚ ਵਧਾਓ।',
    shcCollect: 'ਸਹੀ ਖਾਦ ਲਈ Soil Health Card ਟੈਸਟ ਕਰਵਾਓ।',
    harvestGeneral: 'ਕਟਾਈ ਤੋਂ ਬਾਅਦ ਫ਼ਸਲ ਨੂੰ ਸੁੱਕੀ ਅਤੇ ਹਵਾਦਾਰ ਥਾਂ ਤੇ ਰੱਖੋ।',
  },
  bn: {
    crop: 'ফসল', acres: 'একর', stage: 'পর্যায়', soil: 'মাটি', water: 'পানি', budget: 'বাজেট',
    cropAge: 'ফসলের বয়স', days: 'দিন', notEntered: 'উল্লেখ নেই',
    disclaimer: 'সতর্কতা: এটি যাচাইকৃত কৃষি নিয়মের উপর ভিত্তি করে তৈরি পরিকল্পনা। কোনো রাসায়নিক ব্যবহারের আগে KVK / কৃষি কর্মকর্তার পরামর্শ নিন।',
    experimentalGuard: 'পরীক্ষামূলক রোগ শনাক্তকরণ (V1) কেবল সচেতনতার জন্য; কীটনাশক সুপারিশ করা হয় না।',
    unsupportedCropNote: 'এই ফসলের জন্য যাচাইকৃত তথ্য নেই। শুধুমাত্র সাধারণ পরামর্শ দেওয়া হয়েছে।',
    weatherUnavailable: 'আবহাওয়ার লাইভ তথ্য পাওয়া যায়নি। সেচের আগে মাটির আর্দ্রতা পরীক্ষা করুন।',
    disclosure: 'দ্রষ্টব্য: সঠিকতার জন্য মূল সংস্থার নাম, URL এবং সংখ্যা অপরিবর্তিত রাখা হয়েছে।',
    ruleModeLabel: 'যাচাইকৃত নিয়ম-ভিত্তিক পরিকল্পনা',
    soilFingerCheck: 'সেচের আগে ৫-৮ সেমি গভীরে মাটির আর্দ্রতা পরীক্ষা করুন।',
    rainSkipAdvice: 'আগামী ৪৮ ঘণ্টায় বৃষ্টির সম্ভাবনা রয়েছে — সেচ পিছিয়ে দিন।',
    highWindAdvice: 'বেশি বাতাসের কারণে স্প্রে করা স্থগিত রাখুন।',
    heatAdvice: 'উচ্চ তাপমাত্রার কারণে সকালে বা সন্ধ্যায় সেচ দিন।',
    humidityWatch: 'উচ্চ আর্দ্রতা রয়েছে — পাতার নিচের অংশ পরিদর্শন করুন।',
    shcCollect: 'সঠিক সারের জন্য Soil Health Card পরীক্ষা করান।',
    harvestGeneral: 'ফসল কাটার পর পরিষ্কার ও বাতাস চলাচলকারী স্থানে সংরক্ষণ করুন।',
  },
  gu: {
    crop: 'પાક', acres: 'એકર', stage: 'તબક્કો', soil: 'જમીન', water: 'પાણી', budget: 'બજેટ',
    cropAge: 'પાકની ઉંમર', days: 'દિવસ', notEntered: 'દાખલ નથી',
    disclaimer: 'સૂચના: આ યોજના પ્રમાણિત કૃષિ નિયમો પર આધારિત છે. કોઈપણ દવાનો છંટકાવ કરતા પહેલા KVK / કૃષિ અધિકારીની સલાહ લો.',
    experimentalGuard: 'પ્રાયોગિક રોગ ઓળખ (V1) ફક્ત જાણકારી માટે છે; જંતુનાશકની ભલામણ કરવામાં આવતી નથી.',
    unsupportedCropNote: 'આ પાક માટે પ્રમાણિત માહિતી ઉપલબ્ધ નથી. ફક્ત સામાન્ય માર્ગદર્શન આપ્યું છે.',
    weatherUnavailable: 'લાઇવ હવામાન માહિતી ઉપલબ્ધ નથી. સિંચાઈ પહેલાં જમીનની ભેજ તપાસો.',
    disclosure: 'નોંધ: ચોકસાઈ માટે સંસ્થાના નામ, URL અને આંકડા મૂળ સ્વરૂપમાં રાખ્યા છે.',
    ruleModeLabel: 'પ્રમાણિત નિયમ-આધારિત યોજના',
    soilFingerCheck: 'સિંચાઈ પહેલાં 5-8 સે.મી. ઊંડાઈએ માટીનો ભેજ તપાસો.',
    rainSkipAdvice: 'આગામી 48 કલાકમાં વરસાદની શક્યતા હોવાથી સિંચાઈ મુલતવી રાખો.',
    highWindAdvice: 'વધુ પવનને કારણે છંટકાવ મુલતવી રાખો.',
    heatAdvice: 'વધુ ગરમીને કારણે વહેલી સવારે અથવા સાંજે સિંચાઈ કરો.',
    humidityWatch: 'વધુ ભેજ નોંધાયો છે — પાંદડાની નીચેની બાજુ તપાસો.',
    shcCollect: 'ચોક્કસ ખાતર માટે Soil Health Card પરીક્ષણ કરાવો.',
    harvestGeneral: 'લણણી પછી પાકને સૂકી અને હવાદાર જગ્યાએ સંગ્રહ કરો.',
  },
};

function translateActivityText(item, lang) {
  if (lang === 'en') return item;
  const t = TERM_TRANSLATIONS[lang];
  if (!t) return item;

  let localizedTitle = item.title;
  if (/finger-feel|root-zone moisture|soil moisture/i.test(item.title)) {
    localizedTitle = `${t.soilFingerCheck} (${item.title})`;
  } else if (/Defer routine.*irrigation|drainage/i.test(item.title)) {
    localizedTitle = `${t.rainSkipAdvice} (${item.title})`;
  } else if (/Postpone foliar sprays|wind/i.test(item.title)) {
    localizedTitle = `${t.highWindAdvice} (${item.title})`;
  } else if (/early morning or evening/i.test(item.title)) {
    localizedTitle = `${t.heatAdvice} (${item.title})`;
  } else if (/high humidity|foliage scouting/i.test(item.title)) {
    localizedTitle = `${t.humidityWatch} (${item.title})`;
  } else if (/Soil Health Card/i.test(item.title)) {
    localizedTitle = `${t.shcCollect} (${item.title})`;
  }

  return {
    ...item,
    priorityLabel: PRIORITY_LABELS[lang]?.[item.priority] || item.priority,
    title: localizedTitle,
  };
}

/**
 * Localizes deterministic plan output while preserving numeric data, units, URLs, and safety guards.
 */
export function localizeHybridPlan(plan, rawLang = 'en') {
  const lang = SUPPORTED_PLAN_LANGS.includes(rawLang) ? rawLang : 'en';
  const sectionLabels = SECTION_LABELS[lang] || SECTION_LABELS.en;
  const priorityLabels = PRIORITY_LABELS[lang] || PRIORITY_LABELS.en;
  const t = TERM_TRANSLATIONS[lang];

  const fp = plan.farmerProfile || {};
  const rec = plan.recommendations || {};

  const localizedOverviewSummary =
    lang === 'en' || !t
      ? rec.farmOverview?.summary
      : `${t.crop}: ${fp.crop} · ${fp.acres} ${t.acres} (${fp.locationResolved || fp.location}) · ${t.stage}: ${fp.growthStage}${
          fp.cropAgeDays !== null && fp.cropAgeDays !== undefined ? ` (${t.cropAge}: ${fp.cropAgeDays} ${t.days})` : ''
        } · ${t.soil}: ${fp.soilType} · ${t.water}: ${fp.waterAvailability} · ${t.budget}: ${
          plan.budgetManagement?.availableBudgetINR != null
            ? `₹${Number(plan.budgetManagement.availableBudgetINR).toLocaleString('en-IN')}`
            : t.notEntered
        }.`;

  const localizedSevenDay = (plan.sevenDayPlan || []).map((dayItem) => {
    let localizedActivity = dayItem.activity;
    if (lang !== 'en' && t) {
      if (/Baseline soil moisture|root-zone/i.test(dayItem.activity)) {
        localizedActivity = `${t.soilFingerCheck} — ${dayItem.activity}`;
      } else if (/rain|drainage/i.test(dayItem.activity)) {
        localizedActivity = `${t.rainSkipAdvice} — ${dayItem.activity}`;
      } else if (/Heat stress|mulching/i.test(dayItem.activity)) {
        localizedActivity = `${t.heatAdvice} — ${dayItem.activity}`;
      } else if (/High-humidity|lower leaves/i.test(dayItem.activity)) {
        localizedActivity = `${t.humidityWatch} — ${dayItem.activity}`;
      } else if (/Soil Health Card/i.test(dayItem.activity)) {
        localizedActivity = `${t.shcCollect} — ${dayItem.activity}`;
      }
    }
    return {
      ...dayItem,
      priorityLabel: priorityLabels[dayItem.priority] || dayItem.priority,
      activity: localizedActivity,
    };
  });

  const localizedImmediate = (rec.immediateActions || []).map((a) => translateActivityText(a, lang));
  const localizedPrioritized = (plan.prioritizedActivities || []).map((a) => translateActivityText(a, lang));

  const localizedSafetyWarnings =
    lang === 'en' || !t
      ? plan.safetyWarnings || []
      : [
          t.disclaimer,
          ...(plan.knowledgeCoverage?.cropSupported === false ? [t.unsupportedCropNote] : []),
          ...(plan.safetyWarnings || []),
        ];

  return {
    ...plan,
    sectionLabels,
    priorityLabels,
    prioritizedActivities: localizedPrioritized,
    sevenDayPlan: localizedSevenDay,
    safetyWarnings: localizedSafetyWarnings,
    recommendations: {
      ...rec,
      farmOverview: {
        ...(rec.farmOverview || {}),
        summary: localizedOverviewSummary,
      },
      immediateActions: localizedImmediate,
      irrigationManagement:
        lang === 'en' || !t
          ? rec.irrigationManagement
          : [t.soilFingerCheck, ...(rec.irrigationManagement || [])],
      diseasePrevention: {
        ...(rec.diseasePrevention || {}),
        generalGuidance:
          lang === 'en' || !t
            ? rec.diseasePrevention?.generalGuidance
            : `${t.experimentalGuard} ${rec.diseasePrevention?.generalGuidance || ''}`,
      },
      harvestAndStorage:
        lang === 'en' || !t
          ? rec.harvestAndStorage
          : `${t.harvestGeneral} (${rec.harvestAndStorage})`,
      sevenDayPlan: localizedSevenDay,
      sourcesAndLimitations: {
        ...(rec.sourcesAndLimitations || {}),
        safetyWarnings: localizedSafetyWarnings,
      },
    },
    translationMeta: {
      language: lang,
      coverageMode: lang === 'en' ? 'native_english' : 'localized_structured_plan_with_english_citations',
      disclosure: lang === 'en' ? null : t?.disclosure || 'External institutional titles, URLs, and numeric measurements remain verbatim.',
    },
  };
}
