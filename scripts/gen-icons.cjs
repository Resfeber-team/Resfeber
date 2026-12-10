// Phosphor 아이콘은 아이콘마다 6가지 두께가 모두 번들에 들어간다.
// 앱에서 쓰는 두께(regular·fill·bold·duotone)만 남긴 모양 데이터를 만든다.
// 사용: node scripts/gen-icons.cjs  (src/components/icons.tsx 의 아이콘 목록을 읽어 src/components/icon-data.ts 를 다시 만든다)
const fs = require("node:fs");
const path = require("node:path");

const WEIGHTS = ["regular", "fill", "bold", "duotone"];
const defsDir = path.join(__dirname, "../node_modules/@phosphor-icons/react/dist/defs");
const iconsFile = path.join(__dirname, "../src/components/icons.tsx");
const outFile = path.join(__dirname, "../src/components/icon-data.ts");

const source = fs.readFileSync(iconsFile, "utf8");
const block = source.match(/\/\* phosphor:start \*\/([\s\S]*?)\/\* phosphor:end \*\//);
if (!block) throw new Error("icons.tsx 에 /* phosphor:start */ ... /* phosphor:end */ 목록이 없습니다");
// "Bus as PBus" → Bus
const names = Array.from(new Set(Array.from(block[1].matchAll(/\b([A-Z][A-Za-z0-9]*)(?:\s+as\s+\w+)?\s*,/g), (m) => m[1])));

const out = [
  "// 자동 생성 파일: node scripts/gen-icons.cjs",
  "/* eslint-disable */",
  'import * as R from "react";',
  'import type { IconWeight } from "@phosphor-icons/react";',
  "",
  "type Weights = Map<IconWeight, R.ReactElement>;",
  "",
];
for (const name of names) {
  const file = path.join(defsDir, `${name}.es.js`);
  if (!fs.existsSync(file)) throw new Error(`Phosphor 아이콘을 찾을 수 없습니다: ${name}`);
  const code = fs.readFileSync(file, "utf8");
  const react = code.match(/import \* as (\w+) from "react";/)[1];
  const body = code.slice(code.indexOf("new Map([") + "new Map([".length, code.lastIndexOf("]);"));
  const parts = body.split(/\n  \[\n    "(\w+)",\n/).slice(1);
  const entries = [];
  for (let i = 0; i < parts.length; i += 2) {
    const weight = parts[i];
    if (!WEIGHTS.includes(weight)) continue;
    const value = parts[i + 1]
      .replace(/\n  \],?\s*$/, "")
      .replace(new RegExp(`\\b${react}\\.`, "g"), "R.")
      .trim();
    entries.push(`["${weight}", ${value}]`);
  }
  if (entries.length !== WEIGHTS.length) throw new Error(`${name}: 두께를 ${entries.length}개만 찾았습니다`);
  out.push(`export const ${name}: Weights = /* @__PURE__ */ new Map([${entries.join(", ")}]);`);
}
fs.writeFileSync(outFile, out.join("\n") + "\n");
console.log(`${names.length}개 아이콘 → ${path.relative(process.cwd(), outFile)}`);
