import { SUPPORTED_DECISION_CROPS, VERIFIED_KNOWLEDGE_ENTRIES } from '../../../../lib/decision/knowledgeBase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  return Response.json(
    {
      ok: true,
      count: SUPPORTED_DECISION_CROPS.length,
      crops: SUPPORTED_DECISION_CROPS,
      totalVerifiedEntries: VERIFIED_KNOWLEDGE_ENTRIES.length,
      primarySources: [
        'ICAR / ICAR-IIHR Bengaluru',
        'ICAR-NRRI Cuttack',
        'ICAR-IIMR Hyderabad',
        'ICAR-CPRI Shimla',
        'UAS Bengaluru & UAS Dharwad',
        'Karnataka Dept. of Agriculture (Raithamitra)',
        'Soil Health Card (DA&FW)',
      ],
      policy: 'Crops outside this list receive honest unsupported disclosure and general soil/water/scouting guidance without invented chemical or nutrient dosages.',
    },
    { status: 200 }
  );
}
