import { loadState, saveState, resetToSeed, exportState, importState } from './data.js?v=2';
import { derive, addEntry, completeTask, reactivateHistory } from './ledger.js?v=2';
import { realTrades, filterTrades, tradeCode, visibleTasks, visibleHistory, nextTradeId } from './view-model.js?v=2';

let state = loadState();
let page = 'dashboard';
let mode = 'buy';
let editing = null;
let feeTouched = false;
const $ = selector => document.querySelector(selector);
const money = n => '¥' + (Number(n) || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const grams = n => (Number(n) || 0).toFixed(4) + ' g';
const price = n => '¥' + (Number(n) || 0).toFixed(2);
const ceilPrice = n => '¥' + (Math.ceil((Number(n) || 0) * 100 - 1e-9) / 100).toFixed(2);
const floorPrice = n => '¥' + (Math.floor((Number(n) || 0) * 100 + 1e-9) / 100).toFixed(2);
const dateLabel = value => String(value || '').split('-').map((part, index) => index ? Number(part) : part).join('.');
const esc = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);

function toast(message) {
  const element = $('#toast');
  element.textContent = message;
  element.style.display = 'block';
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => element.style.display = 'none', 3200);
}

function save(next) { state = next; saveState(state); render(); }

function showPage(name) {
  page = name;
  document.querySelectorAll('.page').forEach(element => element.classList.toggle('active', element.id === name));
  $('#drawer').classList.remove('open');
  $('#shade').classList.remove('open');
  window.scrollTo(0, 0);
  render();
}

function taskHtml(task, compact = false) {
  const sale = task.saleUnit ? `${price(task.saleUnit)}/克` : '—';
  const buy = task.maxBuyUnit ? `${floorPrice(task.maxBuyUnit)}/克` : '—';
  return `<div class="item"><div class="item-top"><span class="item-title">${esc(task.id)} · ${esc(task.bank)}</span><span class="tag">进行中</span></div>
    <div class="item-sub">${esc(dateLabel(task.date))}　割肉 ${grams(task.grams)}　已接回 ${grams(task.finalGrams)}</div>
    <div class="task-prices"><span>割肉卖出单价 <b>${sale}</b></span><span>最高可接回单价 <b>${buy}</b></span></div>
    <div class="item-bottom"><div><small>剩余待做平</small><br><strong>${money(Math.max(0, task.remaining))}</strong></div>${compact ? '' : `<button data-complete="${esc(task.id)}">换仓完成</button>`}</div>
    ${compact ? '' : `<div class="item-sub">初始亏损 ${money(task.initialLoss)} · 已分摊 ${money(task.received)}</div>`}</div>`;
}

function lotHtml(lot) {
  return `<div class="item"><div class="item-top"><b>${esc(lot.id)} · 低吸持仓</b><span class="tag">${esc(lot.bank)}</span></div>
    <div class="item-sub">${esc(dateLabel(lot.date))} · 剩余 ${grams(lot.open)}</div>
    <div class="item-bottom"><strong>${price(lot.amount / lot.grams)}/克</strong><button data-selllot="${esc(lot.id)}">卖出这单</button></div></div>`;
}

function historyHtml(item) {
  return `<div class="item"><div class="item-top"><b>${esc(item.label)}</b><span class="tag">${esc(dateLabel(item.date))}</span></div>
    <div class="item-sub">${esc(item.bank)} · 未平亏损 ${money(item.loss)}</div>
    <div class="item-bottom"><strong>−${money(item.loss)}</strong><button data-reactivate="${esc(item.id)}">转为主动做平</button></div></div>`;
}

function tradeHtml(entry) {
  const label = entry.type === 'cut' ? '割肉卖出' : entry.type === 'tsell' ? '高抛卖出' : entry.type === 'final' ? '最终接回买入' : '低吸买入';
  return `<div class="item"><div class="item-top"><b>${esc(entry.id)} · ${label}</b><span class="tag">${esc(dateLabel(entry.date))}</span></div>
    <div class="item-sub">${esc(entry.bank || '')} · ${grams(entry.grams)} · ${price(entry.unit)}/克</div>
    <div class="item-bottom"><strong>${money(entry.amount)}</strong><span><button data-edit="${esc(entry.id)}">修改</button> <button data-delete="${esc(entry.id)}">删除</button></span></div></div>`;
}

function render() {
  let derived;
  try { derived = derive(state); } catch (error) { toast('数据有误：' + error.message); return; }
  const tasks = visibleTasks(derived);
  const histories = visibleHistory(derived);
  const recent = realTrades(state.entries).slice(0, 5);
  $('#debt').textContent = money(derived.remainingDebt);
  $('#cutGrams').textContent = grams(derived.cutGrams);
  $('#realized').textContent = money(derived.realized);
  $('#cash').textContent = money(derived.cash);
  $('#idle').textContent = money(derived.idleMoney);
  $('#holding').textContent = grams(derived.tGrams);
  $('#avg').textContent = '均价 ' + price(derived.avgUnit) + '/克';
  $('#lotCount').textContent = `共 ${derived.openLots.length} 笔低吸单`;
  $('#breakEven').textContent = derived.tGrams ? ceilPrice(derived.breakEvenSell) : '—';
  $('#dashboardTasks').innerHTML = tasks.length ? tasks.slice(0, 3).map(task => taskHtml(task, true)).join('') : '<div class="item">暂无待做平的割肉单</div>';
  $('#lotList').innerHTML = derived.openLots.length ? derived.openLots.map(lotHtml).join('') : '<div class="item">暂无做T持仓</div>';
  $('#taskList').innerHTML = tasks.length ? tasks.map(task => taskHtml(task)).join('') : '<div class="item">暂无待做平的割肉单</div>';
  $('#historyTotal').textContent = money(histories.reduce((sum, item) => sum + item.loss, 0));
  $('#historyList').innerHTML = histories.length ? histories.map(historyHtml).join('') : '<div class="item">暂无未填平的历史亏损</div>';
  $('#recentTradeList').innerHTML = recent.length ? recent.map(tradeHtml).join('') : '<div class="item">暂无成交记录</div>';
  const filtered = filterTrades(state.entries, { direction: $('#filterDirection').value, code: $('#filterCode').value, from: $('#filterFrom').value, to: $('#filterTo').value });
  $('#tradeCount').textContent = `共 ${filtered.length} 笔`;
  $('#allTradeList').innerHTML = filtered.length ? filtered.map(tradeHtml).join('') : '<div class="item">没有符合条件的交易</div>';
  calc();
}

function field(name, label, type = 'number', value = '', extra = '') {
  return `<label>${label}<input name="${name}" type="${type}" ${type === 'number' ? 'inputmode="decimal" step="any"' : ''} value="${esc(value)}" ${extra}></label>`;
}
function select(name, label, options, value) {
  return `<label class="full-label">${label}<select name="${name}">${options.map(([key, text]) => `<option value="${esc(key)}" ${key === value ? 'selected' : ''}>${esc(text)}</option>`).join('')}</select></label>`;
}
function stateWithoutEditedEntry() { return editing ? { ...state, entries: state.entries.filter(entry => entry.id !== editing.id) } : state; }

function selectedCode(type) { return type === 'cut' ? 'G' : type === 'tsell' ? 'O' : 'I'; }
function setAutomaticId() {
  const form = $('#entryForm');
  if (editing || form.dataset.manualId === 'true') return;
  form.elements.id.value = nextTradeId(state.entries, selectedCode(form.elements.type.value));
}

function openEntry(which, preset = null, source = '') {
  mode = which; editing = preset; feeTouched = !!preset;
  $('#dialogTitle').textContent = preset ? '修改记录' : which === 'buy' ? '买入记一笔' : '卖出记一笔';
  const type = preset?.type || (which === 'buy' ? 'tbuy' : 'tsell');
  let html = select('type', '交易类型', which === 'buy' ? [['tbuy', '做T低吸'], ['final', '最终接回']] : [['tsell', '做T高抛'], ['cut', '旧仓割肉']], type);
  html += '<div class="entry-date-id">' + field('date', '交易日期', 'date', preset?.date || new Date().toISOString().slice(0, 10)) + field('id', '单据编号', 'text', preset?.id || '') + '</div>';
  html += select('bank', '银行', [['浙商银行', '浙商银行'], ['民生银行', '民生银行']], preset?.bank || '浙商银行');
  html += '<div id="sourceWrap"></div><div class="form-grid">' + field('amount', which === 'buy' ? '买入金额（元）' : '卖出金额（元）', 'number', preset?.amount ?? '') + field('unit', '成交单价（元/克）', 'number', preset?.unit ?? '') + field('grams', '成交克数', 'number', preset?.grams ?? '') + field('fee', '手续费（元）', 'number', preset?.fee ?? (which === 'buy' ? 0 : '')) + '</div><div id="oldWrap"></div>';
  $('#entryFields').innerHTML = html;
  const form = $('#entryForm');
  form.dataset.source = source || preset?.sourceId || '';
  form.dataset.manualId = preset ? 'true' : 'false';
  setAutomaticId();
  syncKind();
  $('#entryDialog').showModal();
}

function syncKind() {
  const form = $('#entryForm');
  const type = form.elements.type.value;
  const derived = derive(stateWithoutEditedEntry());
  let source = '';
  if (type === 'tsell') source = select('sourceId', '对应做T买入单', derived.openLots.map(lot => [lot.id, `${lot.id} · 剩余 ${grams(lot.open)}`]), form.dataset.source || derived.openLots[0]?.id);
  if (type === 'final') source = select('taskId', '对应割肉单', visibleTasks(derived).filter(task => task.grams > 0).map(task => [task.id, `${task.id} · 待接回 ${grams(Math.max(0, task.grams - task.finalGrams))}`]), editing?.taskId || visibleTasks(derived)[0]?.id);
  $('#sourceWrap').innerHTML = source;
  $('#oldWrap').innerHTML = type === 'cut' ? '<div class="form-grid">' + field('oldUnit', '原买入价（元/克）', 'number', editing?.oldUnit ?? '') + '</div>' : '';
  if (type === 'tsell' && !editing) prefillSellGrams();
  updatePreview();
}

function prefillSellGrams() {
  const form = $('#entryForm');
  const source = form.elements.sourceId?.value;
  const lot = derive(stateWithoutEditedEntry()).openLots.find(item => item.id === source);
  if (!lot) return;
  form.elements.grams.value = lot.open.toFixed(4);
  const unit = Number(form.elements.unit.value);
  if (unit > 0) form.elements.amount.value = (lot.open * unit).toFixed(2);
  updatePreview();
}

function updatePreview() {
  const form = $('#entryForm');
  const type = form.elements.type.value;
  const amount = Number(form.elements.amount.value), quantity = Number(form.elements.grams.value), fee = Number(form.elements.fee.value);
  let message = '手动保存的数值将作为账本依据。';
  if (type === 'cut' && quantity && form.elements.oldUnit?.value) message = '预计本次割肉亏损 ' + money(quantity * Number(form.elements.oldUnit.value) - amount + fee);
  if (type === 'tsell' && quantity && amount > 0 && form.elements.sourceId?.value) {
    const lot = derive(stateWithoutEditedEntry()).openLots.find(item => item.id === form.elements.sourceId.value);
    if (lot) message = '预计本轮净收益 ' + money(amount - fee - lot.amount * quantity / lot.grams);
  }
  $('#entryPreview').textContent = message;
}

$('#entryForm').addEventListener('input', event => {
  const form = event.currentTarget, target = event.target;
  if (target.name === 'type') { setAutomaticId(); syncKind(); return; }
  if (target.name === 'id') form.dataset.manualId = 'true';
  if (target.name === 'sourceId') { prefillSellGrams(); return; }
  if (target.name === 'fee') feeTouched = true;
  const amount = form.elements.amount, unit = form.elements.unit, quantity = form.elements.grams, fee = form.elements.fee;
  const amountValue = Number(amount.value), unitValue = Number(unit.value), quantityValue = Number(quantity.value);
  if (mode === 'buy') {
    if ((target.name === 'amount' || target.name === 'unit') && unitValue && amountValue) quantity.value = (amountValue / unitValue).toFixed(4);
    else if (target.name === 'grams' && unitValue && quantityValue) amount.value = (unitValue * quantityValue).toFixed(2);
  } else {
    if (target.name === 'amount' && unitValue && amountValue) quantity.value = (amountValue / unitValue).toFixed(4);
    else if ((target.name === 'grams' || target.name === 'unit') && unitValue && quantityValue) amount.value = (unitValue * quantityValue).toFixed(2);
    if (!feeTouched && amount.value) fee.value = (Number(amount.value) * .004).toFixed(2);
  }
  updatePreview();
});

$('#entryForm').addEventListener('submit', event => {
  event.preventDefault();
  const form = event.currentTarget, type = form.elements.type.value;
  const entry = { id: form.elements.id.value.trim() || nextTradeId(state.entries, selectedCode(type)), type, date: form.elements.date.value, bank: form.elements.bank.value, amount: Number(form.elements.amount.value), unit: Number(form.elements.unit.value), grams: Number(form.elements.grams.value), fee: Number(form.elements.fee.value) };
  if (type === 'cut') entry.oldUnit = Number(form.elements.oldUnit.value);
  if (type === 'tsell') entry.sourceId = form.elements.sourceId?.value;
  if (type === 'final') entry.taskId = form.elements.taskId?.value;
  try {
    if (!entry.date || entry.grams <= 0 || entry.unit <= 0 || entry.amount < 0 || entry.fee < 0 || (type === 'cut' && entry.oldUnit <= 0) || (type === 'tsell' && !entry.sourceId) || (type === 'final' && !entry.taskId)) throw Error('请填完整交易信息');
    if (editing) {
      const next = structuredClone(state), index = next.entries.findIndex(item => item.id === editing.id);
      if (next.entries.some(item => item.sourceId === editing.id) && entry.id !== editing.id) throw Error('已有卖出引用此买入单，不能修改编号');
      next.entries[index] = entry; derive(next); save(next);
    } else save(addEntry(state, entry));
    $('#entryDialog').close(); toast('已保存 ' + entry.id);
  } catch (error) { toast(error.message); }
});

function calc() {
  const old = Number($('#calcOld').value), sale = Number($('#calcSale').value), quantity = Number($('#calcGrams').value);
  const fee = $('#calcFee').value ? Number($('#calcFee').value) : sale * quantity * .004;
  $('#calcCutResult').innerHTML = sale && quantity ? `净到手 ${money(sale * quantity - fee)}<br>接回价上限 <b>${price((sale * quantity - fee) / quantity)}/克</b>${old ? `<br>本次割肉亏损 ${money(old * quantity - (sale * quantity - fee))}` : ''}` : '输入数值后查看结果';
  const derived = derive(state), target = Number($('#calcTarget').value) || 0;
  $('#calcTResult').innerHTML = derived.tGrams ? `持仓保本价 <b>${ceilPrice(derived.breakEvenSell)}/克</b><br>净赚 ${money(target)} 的目标卖价 <b>${ceilPrice((derived.tCost + target) / derived.tGrams / .996)}/克</b>` : '当前没有做T持仓';
}

document.querySelectorAll('#calculator input').forEach(input => input.addEventListener('input', calc));
document.querySelectorAll('.filters input,.filters select').forEach(input => input.addEventListener('input', render));
document.querySelectorAll('[data-page]').forEach(button => button.addEventListener('click', () => showPage(button.dataset.page)));
$('#menuBtn').onclick = () => { $('#drawer').classList.add('open'); $('#shade').classList.add('open'); };
$('#shade').onclick = () => { $('#drawer').classList.remove('open'); $('#shade').classList.remove('open'); };
$('#buyBtn').onclick = () => openEntry('buy');
$('#sellBtn').onclick = () => openEntry('sell');
$('#closeDialog').onclick = () => $('#entryDialog').close();
$('#today').textContent = new Date().toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' });

document.addEventListener('click', event => {
  const button = event.target.closest('[data-complete],[data-reactivate],[data-selllot],[data-edit],[data-delete]');
  if (!button) return;
  try {
    if (button.dataset.complete) {
      const task = derive(state).activeTasks.find(item => item.id === button.dataset.complete);
      if (task.finalGrams + 1e-6 < task.grams && !confirm(`已接回 ${grams(task.finalGrams)}，少于割肉 ${grams(task.grams)}。仍要标记换仓完成吗？`)) return;
      save(completeTask(state, button.dataset.complete)); toast('任务已结清');
    } else if (button.dataset.reactivate) { save(reactivateHistory(state, button.dataset.reactivate)); toast('已转为主动做平'); }
    else if (button.dataset.selllot) openEntry('sell', null, button.dataset.selllot);
    else if (button.dataset.edit) { const entry = state.entries.find(item => item.id === button.dataset.edit); openEntry(['tbuy', 'final'].includes(entry.type) ? 'buy' : 'sell', entry); }
    else if (button.dataset.delete) {
      if (!confirm('删除这笔交易并重新计算全部数据？')) return;
      const next = structuredClone(state); next.entries = next.entries.filter(item => item.id !== button.dataset.delete); derive(next); save(next); toast('已删除');
    }
  } catch (error) { toast(error.message); }
});

function download() {
  const blob = new Blob([exportState(state)], { type: 'application/json' }), url = URL.createObjectURL(blob), link = document.createElement('a');
  link.href = url; link.download = `金序备份-${new Date().toISOString().slice(0, 10)}.json`; link.click(); setTimeout(() => URL.revokeObjectURL(url), 3000);
}
$('#exportBtn').onclick = download; $('#exportBtn2').onclick = download;
async function upload(event) {
  const file = event.target.files?.[0]; if (!file) return;
  try {
    const next = importState(await file.text()); derive(next);
    if (confirm(`备份含 ${next.entries.length} 条流水、${next.history.length} 条历史亏损。确认替换本机现有记录？`)) { save(next); toast('备份已导入'); }
  } catch (error) { toast('导入失败：' + error.message); }
  event.target.value = '';
}
$('#importFile').onchange = upload; $('#importFile2').onchange = upload;
$('#clearBtn').onclick = () => {
  if (!confirm('清空后来手动录入的数据？首批预填交易会保留。')) return;
  if (!confirm('请再次确认：此操作会删除本机后续交易与操作记录，建议先导出备份。')) return;
  state = resetToSeed(); showPage('dashboard'); toast('已恢复首批预填数据');
};

let touchX = null;
document.addEventListener('touchstart', event => { if (event.target.closest('input,select,dialog,.drawer')) return; touchX = event.touches[0].clientX; }, { passive: true });
document.addEventListener('touchend', event => {
  if (touchX === null) return;
  const delta = event.changedTouches[0].clientX - touchX; touchX = null;
  if (Math.abs(delta) > 90) {
    const pages = ['dashboard', 'openTrades', 'trades', 'calculator'];
    showPage(pages[Math.max(0, Math.min(pages.length - 1, pages.indexOf(page) + (delta < 0 ? 1 : -1)))]);
  }
}, { passive: true });
render();
