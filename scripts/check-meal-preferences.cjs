const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const mod = { exports: {} };
new Function('module', 'exports', ts.transpileModule(fs.readFileSync('src/lib/meal-preferences.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText)(mod, mod.exports);
const { mealPreferences, showMealItem } = mod.exports;
assert.deepEqual(mealPreferences({}), { enabled: true, meals: ['lunch', 'dinner'] });
assert.deepEqual(mealPreferences({ meal_slots_enabled: false, meal_slots: [] }), { enabled: false, meals: [] });
const empty = { type: 'breakfast', marker_id: null, flight_id: null, title: null, tabelog_url: null, tabelog_score: null, tabelog_budget: null };
assert.equal(showMealItem(empty, true, ['lunch', 'dinner']), false);
assert.equal(showMealItem(empty, true, ['breakfast']), true);
assert.equal(showMealItem(empty, false, ['breakfast']), false);
assert.equal(showMealItem({ ...empty, type: 'lunch' }, true, []), false);
for (const [key, value] of Object.entries({ marker_id: 'restaurant', flight_id: 'flight', title: 'Ramen', tabelog_url: 'https://example.com', tabelog_score: 0, tabelog_budget: '1000' })) {
  assert.equal(showMealItem({ ...empty, [key]: value }, false, []), true, `preserve ${key}`);
}
assert.equal(showMealItem({ ...empty, type: 'spot' }, false, []), true);
assert.equal(showMealItem({ ...empty, title: '  ' }, false, []), false);
const styles = { exports: {} };
new Function('module', 'exports', ts.transpileModule(fs.readFileSync('src/lib/map-styles.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText)(styles, styles.exports);
for (const value of ['warm', 'light', 'unknown', null]) assert.equal(styles.exports.normalizeMapStyle(value), 'standard');
for (const [legacy, value] of [['pastel', 'standard'], ['minimal', 'standard'], ['navy', 'dark'], ['satellite', 'hybrid']]) assert.equal(styles.exports.normalizeMapStyle(legacy), value);
for (const [style, type] of [['standard', 'roadmap'], ['dark', 'roadmap'], ['hybrid', 'hybrid'], ['terrain', 'terrain']]) assert.equal(styles.exports.mapTypeForStyle(style), type);
console.log('PASS meal defaults, disabled/filled slots, all meals off, legacy map styles');
