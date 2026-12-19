import test from 'node:test';
import assert from 'node:assert/strict';
import { seedState, migrateState, resetToSeed, loadState } from '../data.js';
import { derive, addEntry, completeTask, reactivateHistory } from '../ledger.js';
import { realTrades, filterTrades, visibleTasks, visibleHistory, nextTradeId } from '../view-model.js';

test('first data uses Zheshang bank and dated G0 history', () => {
  const state = seedState();
  assert(state.entries.every(entry => entry.bank === '浙商银行'));
  assert.deepEqual([state.history[0].label, state.history[0].date], ['G0 误清割肉', '2026-09-09']);
});

test('existing v1 local records migrate once without losing trades', () => {
  const old = seedState(); old.version = 1;
  old.entries[0].bank = '未指定';
  old.entries.push({ id: 'I3', type: 'tbuy', date: '2026-12-19', bank: '民生银行', grams: 1, unit: 750, amount: 750, fee: 0 });
  const migrated = migrateState(old);
  assert.equal(migrated.entries.length, 7);
  assert(migrated.entries.every(entry => entry.bank === '浙商银行'));
  migrated.entries[6].bank = '民生银行';
  assert.equal(migrateState(migrated).entries[6].bank, '民生银行');
});

test('journal shows only real trades and filters by code, side, and dates', () => {
  let state = seedState();
  state = completeTask(state, 'G1');
  state = reactivateHistory(state, 'H-2026-09');
  assert.equal(realTrades(state.entries).length, 6);
  assert.deepEqual(realTrades(state.entries).slice(0, 2).map(entry => entry.id), ['I2', 'O1']);
  assert.deepEqual(filterTrades(state.entries, { direction: 'sell', code: 'O', from: '2026-12-17', to: '2026-12-17' }).map(entry => entry.id), ['O1']);
});

test('active overview excludes filled debt and zero historical loss', () => {
  let state = seedState();
  state = addEntry(state, { id: 'O2', type: 'tsell', date: '2026-12-19', bank: '浙商银行', sourceId: 'I2', grams: 19.092, unit: 1000, amount: 19092, fee: 76.37 });
  const derived = derive(state);
  assert.equal(visibleTasks(derived).length, 0);
  assert.equal(visibleHistory(derived).length, 1);
  assert.equal(visibleHistory({ history: [{ id: 'X', date: '2026-01-01', loss: 0 }] }).length, 0);
});

test('new trade IDs follow G, I, and O sequences', () => {
  const entries = seedState().entries;
  assert.equal(nextTradeId(entries, 'G'), 'G4');
  assert.equal(nextTradeId(entries, 'I'), 'I3');
  assert.equal(nextTradeId(entries, 'O'), 'O2');
});

test('clear action restores first data and persists it across reload', () => {
  const values = new Map();
  globalThis.localStorage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  const restored = resetToSeed();
  assert.equal(restored.entries.length, 6);
  assert.equal(loadState().entries.length, 6);
  delete globalThis.localStorage;
});
