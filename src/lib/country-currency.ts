const MAP: Record<string, string> = {
  JP: "JPY",
  KR: "KRW",
  US: "USD",
  TW: "TWD",
  TH: "THB",
  VN: "VND",
  CN: "CNY",
  HK: "HKD",
  SG: "SGD",
  GB: "GBP",
  FR: "EUR",
  DE: "EUR",
  IT: "EUR",
  ES: "EUR",
  NL: "EUR",
  AT: "EUR",
  PT: "EUR",
  GR: "EUR",
  FI: "EUR",
  IE: "EUR",
  BE: "EUR",
};

export function currencyForCountry(code: string | null | undefined) {
  return (code && MAP[code]) || null;
}
