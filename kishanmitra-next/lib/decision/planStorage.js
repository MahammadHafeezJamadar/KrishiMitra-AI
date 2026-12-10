/**
 * Local Farm Plan History persistence + future database repository interface.
 * Uses localStorage (`km-decision-plans-v1`) cleanly with honest status disclosure
 * (cloud synchronization is NOT connected unless an authenticated backend store is added).
 */

export const PLAN_HISTORY_STORAGE_KEY = 'km-decision-plans-v1';
const MAX_SAVED_PLANS = 25;

export function getPlanSyncStatus() {
  return {
    storageBackend: 'localStorage',
    cloudSyncConnected: false,
    message: 'Plans are saved locally in this browser. Cloud database sync is not connected.',
  };
}

function readRawList() {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(PLAN_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeRawList(items) {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    window.localStorage.setItem(PLAN_HISTORY_STORAGE_KEY, JSON.stringify(items.slice(0, MAX_SAVED_PLANS)));
    return true;
  } catch {
    return false;
  }
}

export function listSavedDecisionPlans() {
  return readRawList();
}

export function getSavedDecisionPlan(planId) {
  if (!planId) return null;
  return readRawList().find((item) => item.planId === planId) || null;
}

/**
 * Saves or updates a generated plan along with the original normalized farmer form inputs
 * so it can be reopened or regenerated later with fresh weather.
 */
export function saveDecisionPlan(planPayload, formInputs = null) {
  if (!planPayload || !planPayload.planId) return null;
  const list = readRawList();
  const record = {
    planId: planPayload.planId,
    savedAt: new Date().toISOString(),
    generatedAt: planPayload.generatedAt || new Date().toISOString(),
    crop: planPayload.farmerProfile?.crop || formInputs?.cropType || 'Crop',
    acres: planPayload.farmerProfile?.acres ?? formInputs?.acres ?? null,
    location: planPayload.farmerProfile?.locationResolved || planPayload.farmerProfile?.location || formInputs?.location || '',
    generationMode: planPayload.generationMode || 'rule_based_verified',
    language: planPayload.translationMeta?.language || 'en',
    formInputs,
    plan: planPayload,
  };
  const filtered = list.filter((p) => p.planId !== record.planId);
  const next = [record, ...filtered].slice(0, MAX_SAVED_PLANS);
  writeRawList(next);
  return record;
}

export function toggleDecisionPlanTask(planId, dayIndex) {
  const list = readRawList();
  let updatedRecord = null;
  const next = list.map((rec) => {
    if (rec.planId !== planId) return rec;
    const sevenDay = Array.isArray(rec.plan?.sevenDayPlan)
      ? rec.plan.sevenDayPlan.map((d, idx) =>
          idx === dayIndex ? { ...d, completed: !d.completed } : d
        )
      : [];
    const nextPlan = {
      ...rec.plan,
      sevenDayPlan: sevenDay,
      recommendations: {
        ...(rec.plan?.recommendations || {}),
        sevenDayPlan: sevenDay,
      },
    };
    updatedRecord = { ...rec, plan: nextPlan };
    return updatedRecord;
  });
  writeRawList(next);
  return updatedRecord;
}

export function deleteSavedDecisionPlan(planId) {
  const list = readRawList();
  const next = list.filter((item) => item.planId !== planId);
  writeRawList(next);
  return next;
}

/**
 * Repository contract prepared for future authenticated backend sync.
 */
export const DecisionPlanRepositoryInterface = {
  mode: 'local_only',
  cloudSyncConnected: false,
  list: listSavedDecisionPlans,
  get: getSavedDecisionPlan,
  save: saveDecisionPlan,
  toggleTask: toggleDecisionPlanTask,
  remove: deleteSavedDecisionPlan,
};
