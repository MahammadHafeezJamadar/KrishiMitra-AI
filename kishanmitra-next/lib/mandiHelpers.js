/**
 * Pure utilities for Mandi CSV import, unit normalization checks, and comparable market intelligence.
 */

function splitCsvLine(line) {
  const cols = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cols.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cols.push(cur.trim());
  return cols;
}

/**
 * Parses official AGMARKNET / e-NAM CSV downloads safely without fabricating values.
 */
export function parseAgmarknetCsv(csvText) {
  const lines = String(csvText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return { ok: false, records: [], error: 'CSV must include header row and at least 1 record.' };

  const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
  const idx = (patterns) => {
    for (const p of patterns) {
      const hit = headers.findIndex((h) => h.includes(p));
      if (hit !== -1) return hit;
    }
    return -1;
  };

  const iState = idx(['state']);
  const iDist = idx(['district']);
  const iMarket = idx(['market', 'mandi', 'apmc']);
  const iComm = idx(['commodity', 'crop']);
  const iVar = idx(['variety']);
  const iGrade = idx(['grade']);
  const iMin = idx(['minprice', 'min']);
  const iMax = idx(['maxprice', 'max']);
  const iModal = idx(['modalprice', 'modal', 'price']);
  const iDate = idx(['arrivaldate', 'pricedate', 'date', 'reported']);
  const iUnit = idx(['unit']);

  if (iComm === -1 || iModal === -1) {
    return { ok: false, records: [], error: 'Missing required Commodity or Modal Price column headers.' };
  }

  const parsed = [];
  let skippedIncompatibleUnit = 0;
  for (let r = 1; r < lines.length; r++) {
    const cols = splitCsvLine(lines[r]);
    const crop = cols[iComm] || '';
    const unitRaw = iUnit !== -1 ? String(cols[iUnit] || '').trim() : 'Quintal';
    if (unitRaw && !/qtl|quintal|100\s*kg/i.test(unitRaw)) {
      skippedIncompatibleUnit++;
      continue;
    }
    const modal = Number(String(cols[iModal] || '').replace(/[₹,\s]/g, ''));
    const min = iMin !== -1 ? Number(String(cols[iMin] || '').replace(/[₹,\s]/g, '')) : modal;
    const max = iMax !== -1 ? Number(String(cols[iMax] || '').replace(/[₹,\s]/g, '')) : modal;
    if (!crop || !Number.isFinite(modal) || modal <= 0) continue;

    parsed.push({
      id: `csv-${r}-${crop}`,
      crop,
      state: iState !== -1 ? cols[iState] || 'Imported' : 'Imported',
      district: iDist !== -1 ? cols[iDist] || 'Imported' : 'Imported',
      mandi: iMarket !== -1 ? cols[iMarket] || 'CSV Market' : 'CSV Market',
      variety: iVar !== -1 ? cols[iVar] || 'Standard' : 'Standard',
      grade: iGrade !== -1 ? cols[iGrade] || 'FAQ' : 'FAQ',
      minPrice: Number.isFinite(min) && min > 0 ? min : modal,
      maxPrice: Number.isFinite(max) && max > 0 ? max : modal,
      modalPrice: modal,
      unit: '₹/Quintal',
      arrivalDate: iDate !== -1 ? cols[iDate] || '' : '',
    });
  }

  return {
    ok: parsed.length > 0,
    records: parsed,
    skippedIncompatibleUnit,
    error: parsed.length === 0 ? 'No valid ₹/Quintal commodity price rows found in CSV.' : '',
  };
}

/**
 * Compares filtered records only across compatible ₹/Quintal unit entries.
 */
export function computeMandiIntelligence(records = []) {
  const comparable = records.filter(
    (r) => Number.isFinite(Number(r.modalPrice)) && Number(r.modalPrice) > 0 && (!r.unit || /quintal|qtl/i.test(r.unit))
  );
  if (comparable.length === 0) return null;
  let highest = comparable[0];
  let lowest = comparable[0];
  let sum = 0;
  for (const r of comparable) {
    if (r.modalPrice > highest.modalPrice) highest = r;
    if (r.modalPrice < lowest.modalPrice) lowest = r;
    sum += Number(r.modalPrice);
  }
  return {
    count: comparable.length,
    highest,
    lowest,
    averageModal: Math.round(sum / comparable.length),
  };
}
