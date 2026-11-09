export const MAP_STYLES=[
 {value:"standard",label:"기본 지도",color:"#e6eedf"},
 {value:"pastel",label:"파스텔 지도",color:"#e8ede8"},
 {value:"minimal",label:"미니멀",color:"#e7edf1"},
 {value:"navy",label:"미드나이트 블루",color:"#18283e"},
 {value:"dark",label:"야간 지도",color:"#263447"},
 {value:"satellite",label:"위성 사진",color:"#52704c"},
 {value:"hybrid",label:"위성 · 도로명",color:"#4c6558"},
 {value:"terrain",label:"지형 지도",color:"#c9d6b6"},
] as const;
export const CUSTOM_MAP_STYLES:Record<string,google.maps.MapTypeStyle[]>={
 pastel: [
  {elementType:"geometry",stylers:[{color:"#e8ede8"}]},
  {elementType:"labels.text.fill",stylers:[{color:"#435655"}]},
  {elementType:"labels.text.stroke",stylers:[{color:"#f5f7f2"},{weight:3}]},
  {featureType:"poi",elementType:"labels",stylers:[{visibility:"off"}]},
  {featureType:"poi.park",elementType:"geometry",stylers:[{color:"#cbdcc8"}]},
  {featureType:"road",elementType:"geometry",stylers:[{color:"#faf9f3"}]},
  {featureType:"road.highway",elementType:"geometry",stylers:[{color:"#e8d7bc"}]},
  {featureType:"road",elementType:"labels.text.fill",stylers:[{color:"#58645f"}]},
  {featureType:"transit",elementType:"labels.icon",stylers:[{visibility:"off"}]},
  {featureType:"transit.station",elementType:"labels.text.fill",stylers:[{color:"#5d607d"}]},
  {featureType:"water",elementType:"geometry",stylers:[{color:"#bcd8df"}]},
  {featureType:"water",elementType:"labels.text.fill",stylers:[{color:"#3d6471"}]},
 ],
 minimal:[{elementType:"geometry",stylers:[{color:"#e7edf1"}]},{elementType:"labels.text.fill",stylers:[{color:"#52616c"}]},{featureType:"poi",stylers:[{visibility:"off"}]},{featureType:"road",elementType:"geometry",stylers:[{color:"#ffffff"}]},{featureType:"water",elementType:"geometry",stylers:[{color:"#c1d7e3"}]}],
 navy: [
  {elementType:"geometry",stylers:[{color:"#18283e"}]},
  {elementType:"labels.text.fill",stylers:[{color:"#dce7f2"}]},
  {elementType:"labels.text.stroke",stylers:[{color:"#18283e"},{weight:3}]},
  {featureType:"administrative",elementType:"geometry.stroke",stylers:[{color:"#52657b"}]},
  {featureType:"poi",elementType:"labels",stylers:[{visibility:"off"}]},
  {featureType:"poi.park",elementType:"geometry",stylers:[{color:"#233e46"}]},
  {featureType:"road",elementType:"geometry",stylers:[{color:"#30465f"}]},
  {featureType:"road",elementType:"geometry.stroke",stylers:[{color:"#1a2d45"}]},
  {featureType:"road.highway",elementType:"geometry",stylers:[{color:"#63758d"}]},
  {featureType:"road",elementType:"labels.text.fill",stylers:[{color:"#dce7f2"}]},
  {featureType:"transit",elementType:"labels.icon",stylers:[{visibility:"off"}]},
  {featureType:"transit.station",elementType:"labels.text.fill",stylers:[{color:"#b9c9ed"}]},
  {featureType:"water",elementType:"geometry",stylers:[{color:"#0c1a30"}]},
  {featureType:"water",elementType:"labels.text.fill",stylers:[{color:"#a5c4e0"}]},
 ],
};
export function mapTypeForStyle(style:string){return CUSTOM_MAP_STYLES[style]?`rf-${style}`:["satellite","hybrid","terrain"].includes(style)?style:"roadmap";}

export function normalizeMapStyle(value: string | null) { return MAP_STYLES.some(style => style.value === value) ? value! : "standard"; }
