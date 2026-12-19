const KEY = 'gold-t-workbench-v1';
const FIRST_IDS = new Set(['G1', 'G2', 'G3', 'I1', 'O1', 'I2']);

export function seedState() {
  return {
    version: 2,
    entries: [
      { id: 'G1', type: 'cut', date: '2026-12-11', bank: '浙商银行', grams: 12.2246, unit: 789.40, oldUnit: 818.02, amount: 12.2246 * 789.40, fee: 38.59 },
      { id: 'G2', type: 'cut', date: '2026-12-11', bank: '浙商银行', grams: 12.1957, unit: 789.40, oldUnit: 819.96, amount: 12.1957 * 789.40, fee: 38.53 },
      { id: 'G3', type: 'cut', date: '2026-12-11', bank: '浙商银行', grams: 12.1957, unit: 789.40, oldUnit: 816.01, amount: 12.1957 * 789.40, fee: 38.69 },
      { id: 'I1', type: 'tbuy', date: '2026-12-16', bank: '浙商银行', grams: 12.7319, unit: 785.43, amount: 10000, fee: 0 },
      { id: 'O1', type: 'tsell', date: '2026-12-17', bank: '浙商银行', sourceId: 'I1', grams: 12.7319, unit: 794.43, amount: 12.7319 * 794.43, fee: 40.46 },
      { id: 'I2', type: 'tbuy', date: '2026-12-18', bank: '浙商银行', grams: 19.0920, unit: 785.67, amount: 15000, fee: 0 },
    ],
    history: [{ id: 'H-2026-09', date: '2026-09-09', bank: '浙商银行', label: 'G0 误清割肉', loss: 4276.79, active: false }],
  };
}

export function migrateState(value) {
  if (!value || ![1, 2].includes(value.version)) throw Error('备份格式不正确');
  const state = structuredClone(value);
  if (state.version === 1) {
    for (const entry of state.entries) entry.bank = '浙商银行';
    for (const item of state.history) item.bank = '浙商银行';
    state.version = 2;
  }
  for (const entry of state.entries) if (FIRST_IDS.has(entry.id)) entry.bank = '浙商银行';
  const firstHistory = state.history.find(item => item.id === 'H-2026-09');
  if (firstHistory) Object.assign(firstHistory, { date: '2026-09-09', bank: '浙商银行', label: 'G0 误清割肉' });
  return state;
}

export function validateState(state) {
  if (!state || state.version !== 2 || !Array.isArray(state.entries) || !Array.isArray(state.history)) throw Error('备份格式不正确');
  const ids = new Set();
  for (const entry of state.entries) {
    if (!entry.id || ids.has(entry.id)) throw Error('交易编号重复或缺失');
    ids.add(entry.id);
    if (!['cut', 'tbuy', 'tsell', 'final', 'complete', 'reactivate'].includes(entry.type)) throw Error('未知交易类型');
    if (['cut', 'tbuy', 'tsell', 'final'].includes(entry.type) && (!Number.isFinite(entry.grams) || entry.grams <= 0 || !Number.isFinite(entry.amount) || entry.amount < 0 || !Number.isFinite(entry.fee) || entry.fee < 0)) throw Error('交易金额或克数无效');
  }
  return state;
}

export function loadState() {
  try {
    const raw = localStorage.getItem(KEY);
    const state = raw ? validateState(migrateState(JSON.parse(raw))) : seedState();
    if (raw) localStorage.setItem(KEY, JSON.stringify(state));
    return state;
  } catch { return seedState(); }
}
export function saveState(state) { validateState(state); localStorage.setItem(KEY, JSON.stringify(state)); }
export function resetToSeed() { const state = seedState(); saveState(state); return state; }
export function exportState(state) { return JSON.stringify(validateState(state), null, 2); }
export function importState(json) { return validateState(migrateState(JSON.parse(json))); }
