import { inspectSharedAiRuntime } from '../../../../lib/ai/provider';
import { SUPPORTED_DECISION_CROPS, VERIFIED_KNOWLEDGE_ENTRIES } from '../../../../lib/decision/knowledgeBase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const aiConfig = await inspectSharedAiRuntime();
  return Response.json(
    {
      ok: true,
      service: 'KrishiMitra AI — Hybrid Farm Decision Engine',
      team: 'AGRONEXUS',
      institution: 'Basaveshwar Engineering College (BEC), Bagalkot',
      layers: {
        farmerContext: { active: true },
        verifiedKnowledgeBase: {
          active: true,
          supportedCropsCount: SUPPORTED_DECISION_CROPS.length,
          entriesCount: VERIFIED_KNOWLEDGE_ENTRIES.length,
        },
        deterministicRuleEngine: {
          active: true,
          experimentalDiseasePesticideAuthorized: false,
        },
        weatherProvider: {
          name: 'Open-Meteo Forecast & Geocoding API',
          active: true,
          requiresKey: false,
        },
        generativeAiAdapter: {
          configured: aiConfig.anyAiAvailable,
          customBackendConfigured: aiConfig.customConfigured,
          geminiConfigured: aiConfig.geminiConfigured,
          ollamaConfigured: aiConfig.ollamaConfigured,
          ollamaReachable: aiConfig.ollamaReachable,
          ollamaSelectedModel: aiConfig.ollamaSelectedModel,
          activeProvider: aiConfig.activeProvider,
          activeModel: aiConfig.activeModel,
          generationModeLabel: aiConfig.generationModeLabel,
          fallbackMode: 'rule_based_verified',
        },
      },
      timestamp: new Date().toISOString(),
    },
    { status: 200 }
  );
}
