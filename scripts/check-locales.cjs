// Every static Korean UI string must be represented in both supported catalogs.
const fs = require('node:fs');
const ts = require('typescript');
const catalogs = Object.fromEntries(['en', 'ja'].map(locale => [locale, JSON.parse(fs.readFileSync(`src/lib/i18n/${locale}.json`, 'utf8'))]));
const missing = new Set();
const raw = [];
let checked = 0;
for (const rel of fs.readdirSync('src', { recursive: true }).filter(file => /\.(ts|tsx)$/.test(file) && !file.startsWith('lib/i18n/'))) {
  const sf = ts.createSourceFile(rel, fs.readFileSync(`src/${rel}`, 'utf8'), ts.ScriptTarget.Latest, true, rel.endsWith('tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  function check(value) {
    const key = value.trim().replace(/\s+/g, ' ');
    if (!/[가-힣]/.test(key) || key.length >= 1800) return;
    checked++;
    const placeholders = key.match(/\{\d+\}/g) || [];
    for (const [locale, catalog] of Object.entries(catalogs)) {
      if (!catalog[key] || placeholders.some(token => !catalog[key].includes(token))) missing.add(`${locale}: ${key.slice(0, 140)}`);
    }
  }
  function visit(node) {
    if (ts.isJsxText(node) && /[가-힣]/.test(node.text)) raw.push(`${rel}:${sf.getLineAndCharacterOfPosition(node.pos).line + 1}`);
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isJsxText(node)) check(node.text);
    if (ts.isTemplateExpression(node)) {
      let value = node.head.text;
      node.templateSpans.forEach((span, index) => { value += `{${index}}${span.literal.text}`; });
      if (value.length < 1000) check(value);
    }
    ts.forEachChild(node, visit);
  }
  visit(sf);
}
if (missing.size || raw.length) {
  console.error([...missing, ...raw.map(value => `Raw JSX: ${value}`)].join('\n'));
  process.exitCode = 1;
} else console.log(`PASS ${checked} source strings; English/Japanese catalogs and placeholders; no raw Korean JSX text`);
