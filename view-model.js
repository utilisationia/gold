const TRADE_TYPES = new Set(['cut', 'tbuy', 'tsell', 'final']);
export function tradeCode(entry) { return entry.type === 'cut' ? 'G' : entry.type === 'tsell' ? 'O' : 'I'; }
export function tradeDirection(entry) { return entry.type === 'tbuy' || entry.type === 'final' ? 'buy' : 'sell'; }
export function realTrades(entries) {
  return entries.map((entry, index) => ({ ...entry, _index: index }))
    .filter(entry => TRADE_TYPES.has(entry.type))
    .sort((a, b) => b.date.localeCompare(a.date) || b._index - a._index);
}
export function filterTrades(entries, { direction = '', code = '', from = '', to = '' } = {}) {
  return realTrades(entries).filter(entry =>
    (!direction || tradeDirection(entry) === direction) &&
    (!code || tradeCode(entry) === code) &&
    (!from || entry.date >= from) &&
    (!to || entry.date <= to));
}
export function visibleTasks(derived) {
  return derived.activeTasks.filter(task => task.remaining > 0.000001)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id, 'zh-CN'));
}
export function visibleHistory(derived) {
  return derived.history.filter(item => item.loss > 0.000001)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id, 'zh-CN'));
}
export function nextTradeId(entries, code) {
  const max = entries.reduce((n, entry) => {
    const match = new RegExp(`^${code}(\\d+)$`).exec(entry.id);
    return match ? Math.max(n, Number(match[1])) : n;
  }, 0);
  return `${code}${max + 1}`;
}
