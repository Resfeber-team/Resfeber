export const MAP_STYLES=[
 {value:"standard",label:"기본 지도",color:"#e6eedf"},
 {value:"light",label:"밝은 지도",color:"#f4f5f2"},
 {value:"minimal",label:"미니멀",color:"#e7edf1"},
 {value:"warm",label:"따뜻한 지도",color:"#efe5d5"},
 {value:"dark",label:"야간 지도",color:"#263447"},
 {value:"satellite",label:"위성 사진",color:"#52704c"},
 {value:"hybrid",label:"위성 · 도로명",color:"#4c6558"},
 {value:"terrain",label:"지형 지도",color:"#c9d6b6"},
] as const;
export const CUSTOM_MAP_STYLES:Record<string,google.maps.MapTypeStyle[]>={
 light:[{elementType:"geometry",stylers:[{color:"#f4f5f2"}]},{featureType:"water",elementType:"geometry",stylers:[{color:"#cce8ef"}]},{featureType:"road",elementType:"geometry",stylers:[{color:"#ffffff"}]},{featureType:"poi",elementType:"labels.icon",stylers:[{visibility:"off"}]}],
 minimal:[{elementType:"geometry",stylers:[{color:"#e7edf1"}]},{elementType:"labels.text.fill",stylers:[{color:"#52616c"}]},{featureType:"poi",stylers:[{visibility:"off"}]},{featureType:"road",elementType:"geometry",stylers:[{color:"#ffffff"}]},{featureType:"water",elementType:"geometry",stylers:[{color:"#c1d7e3"}]}],
 warm:[{elementType:"geometry",stylers:[{color:"#efe5d5"}]},{elementType:"labels.text.fill",stylers:[{color:"#75634f"}]},{featureType:"road",elementType:"geometry",stylers:[{color:"#fffaf0"}]},{featureType:"water",elementType:"geometry",stylers:[{color:"#b9d9d2"}]},{featureType:"poi.park",elementType:"geometry",stylers:[{color:"#d1dabc"}]}],
};
export function mapTypeForStyle(style:string){return CUSTOM_MAP_STYLES[style]?`rf-${style}`:["satellite","hybrid","terrain"].includes(style)?style:"roadmap";}
