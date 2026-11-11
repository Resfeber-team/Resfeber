// 기본·다크 색은 Map ID(NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID)에 연결된 클라우드 지도 스타일에서 온다.
export const MAP_STYLES=[
 {value:"standard",label:"기본 지도",color:"#f4f4f1"},
 {value:"dark",label:"야간 지도",color:"#18283e"},
 {value:"hybrid",label:"위성 · 도로명",color:"#4c6558"},
 {value:"terrain",label:"지형 지도",color:"#c9d6b6"},
] as const;

const LEGACY_STYLES:Record<string,string>={pastel:"standard",minimal:"standard",navy:"dark",satellite:"hybrid"};

export function mapTypeForStyle(style:string){return style==="hybrid"||style==="terrain"?style:"roadmap";}

export function normalizeMapStyle(value: string | null) {
 if (value && LEGACY_STYLES[value]) return LEGACY_STYLES[value];
 return MAP_STYLES.some(style => style.value === value) ? value! : "standard";
}
