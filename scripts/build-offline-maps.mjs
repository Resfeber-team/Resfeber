// 도시별 오프라인 지도(PMTiles)를 Protomaps 일일 빌드에서 잘라 Supabase Storage(offline-maps)에 올린다.
// 사용법: node scripts/build-offline-maps.mjs [빌드날짜 YYYYMMDD] [--upload]
//   --upload 시 SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY 환경변수가 필요하다. pmtiles CLI 필요 (brew install pmtiles).
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const catalogPath = "src/lib/offline-regions.json";
const catalog = JSON.parse(fs.readFileSync(catalogPath, "utf8"));
const args = process.argv.slice(2);
const upload = args.includes("--upload");
const version = args.find((a) => /^\d{8}$/.test(a)) ?? catalog.version;
const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "rf-offline-"));

if (upload && (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY)) {
  console.error("SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY 가 필요해요.");
  process.exit(1);
}

for (const region of catalog.regions) {
  const file = path.join(outDir, `${region.id}-${version}.pmtiles`);
  console.log(`extract ${region.id}`);
  execFileSync("pmtiles", ["extract", `https://build.protomaps.com/${version}.pmtiles`, file, `--bbox=${region.bbox.join(",")}`, `--maxzoom=${catalog.maxzoom}`], { stdio: "inherit" });
  region.bytes = fs.statSync(file).size;
  if (region.bytes > 50 * 1024 * 1024) console.warn(`  ${region.id}: 50MB 초과 — Supabase 무료 플랜 업로드 한도를 넘어요.`);
  if (upload) {
    const res = await fetch(`${process.env.SUPABASE_URL}/storage/v1/object/offline-maps/${region.id}-${version}.pmtiles`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
        "Content-Type": "application/vnd.pmtiles",
        "x-upsert": "true",
        "Cache-Control": "max-age=31536000",
      },
      body: fs.readFileSync(file),
      duplex: "half",
    });
    if (!res.ok) throw new Error(`${region.id} 업로드 실패: ${res.status} ${await res.text()}`);
    console.log(`  uploaded ${(region.bytes / 1048576).toFixed(1)}MB`);
  }
}

catalog.version = version;
fs.writeFileSync(catalogPath, JSON.stringify(catalog, null, 2) + "\n");
console.log(`done → ${outDir}`);
