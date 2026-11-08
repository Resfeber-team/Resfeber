export type Fare = {
  amount: number | null;
  currency: string;
  source: "api" | "estimate" | "unknown" | "free";
  min?: number;
  max?: number;
};

/** 거리 기반 참고 범위. 실제 운임·환승 할인·교통 패스를 반영하지 않는다. */
export function estimateStepFare(mode: string, meters: number, currency: string, vehicle?: string | null): Fare {
  if (mode === "WALK") return { amount: 0, currency, source: "free" };
  const km = Math.max(0, meters) / 1000;
  const bus = vehicle === "BUS";
  const localRail = ["SUBWAY","METRO_RAIL","TRAM","COMMUTER_TRAIN","RAIL"].includes(vehicle ?? "");
  if (mode === "TRANSIT" && !bus && !localRail) return {amount:null,currency,source:"unknown"};
  let amount: number | null = null;
  if (mode === "DRIVE") {
    if (currency === "JPY") amount = 500 + Math.ceil(Math.max(0, meters - 1096) / 255) * 100;
    if (currency === "KRW") amount = 4800 + Math.ceil(Math.max(0, meters - 1600) / 131) * 100;
  } else if (mode === "TRANSIT") {
    if (currency === "JPY") amount = bus ? 230 + Math.max(0, km - 10) * 15 : 180 + km * 25;
    if (currency === "KRW") amount = (bus ? 1500 : 1550) + Math.max(0, km - 10) * 100;
    if (currency === "TWD") amount = bus ? 15 + Math.max(0, km - 8) * 2 : 20 + km * 2;
  }
  if (amount == null || !Number.isFinite(amount)) return { amount: null, currency, source: "unknown" };
  const unit = currency === "KRW" ? 100 : 10;
  amount = Math.ceil(amount / unit) * unit;
  return { amount, currency, source: "estimate", min: Math.max(unit, Math.floor(amount * 0.8 / unit) * unit), max: Math.ceil(amount * 1.25 / unit) * unit };
}

export function sumFares(fares: Fare[], currency: string): Fare {
  if (fares.length === 0 || fares.some(f => f.amount == null || f.currency !== currency)) return { amount: null, currency, source: "unknown" };
  return { amount: fares.reduce((s,f)=>s+f.amount!,0), currency, source: fares.every(f=>f.source==="free")?"free":"estimate", min:fares.reduce((s,f)=>s+(f.min??f.amount!),0),max:fares.reduce((s,f)=>s+(f.max??f.amount!),0) };
}
