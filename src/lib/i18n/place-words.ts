/**
 * 여행지·여행 이름에 자주 쓰는 나라·도시 이름 (한국어 → 영어·일본어).
 * "일본 도쿄", "도쿄 여행"처럼 이 단어들로만 이루어진 글을 번역할 때 쓴다.
 */
export const PLACE_WORDS: Record<string, [en: string, ja: string]> = {
  한국: ["Korea", "韓国"], 서울: ["Seoul", "ソウル"], 부산: ["Busan", "釜山"], 제주: ["Jeju", "済州"], 제주도: ["Jeju Island", "済州島"],
  일본: ["Japan", "日本"], 도쿄: ["Tokyo", "東京"], 오사카: ["Osaka", "大阪"], 교토: ["Kyoto", "京都"], 나라: ["Nara", "奈良"], 고베: ["Kobe", "神戸"],
  후쿠오카: ["Fukuoka", "福岡"], 삿포로: ["Sapporo", "札幌"], 홋카이도: ["Hokkaido", "北海道"], 오키나와: ["Okinawa", "沖縄"], 나고야: ["Nagoya", "名古屋"],
  요코하마: ["Yokohama", "横浜"], 하코네: ["Hakone", "箱根"], 가마쿠라: ["Kamakura", "鎌倉"], 히로시마: ["Hiroshima", "広島"], 나가사키: ["Nagasaki", "長崎"],
  가고시마: ["Kagoshima", "鹿児島"], 마쓰야마: ["Matsuyama", "松山"], 다카마쓰: ["Takamatsu", "高松"], 센다이: ["Sendai", "仙台"], 유후인: ["Yufuin", "由布院"],
  벳푸: ["Beppu", "別府"], 시즈오카: ["Shizuoka", "静岡"], 가나자와: ["Kanazawa", "金沢"],
  대만: ["Taiwan", "台湾"], 타이베이: ["Taipei", "台北"], 가오슝: ["Kaohsiung", "高雄"], 홍콩: ["Hong Kong", "香港"], 마카오: ["Macau", "マカオ"],
  중국: ["China", "中国"], 상하이: ["Shanghai", "上海"], 베이징: ["Beijing", "北京"], 칭다오: ["Qingdao", "青島"],
  태국: ["Thailand", "タイ"], 방콕: ["Bangkok", "バンコク"], 치앙마이: ["Chiang Mai", "チェンマイ"], 푸켓: ["Phuket", "プーケット"],
  베트남: ["Vietnam", "ベトナム"], 다낭: ["Da Nang", "ダナン"], 하노이: ["Hanoi", "ハノイ"], 호치민: ["Ho Chi Minh City", "ホーチミン"], 나트랑: ["Nha Trang", "ニャチャン"], 푸꾸옥: ["Phu Quoc", "フーコック"],
  싱가포르: ["Singapore", "シンガポール"], 필리핀: ["Philippines", "フィリピン"], 세부: ["Cebu", "セブ"], 보라카이: ["Boracay", "ボラカイ"],
  인도네시아: ["Indonesia", "インドネシア"], 발리: ["Bali", "バリ"], 말레이시아: ["Malaysia", "マレーシア"], 쿠알라룸푸르: ["Kuala Lumpur", "クアラルンプール"],
  미국: ["USA", "アメリカ"], 뉴욕: ["New York", "ニューヨーク"], 하와이: ["Hawaii", "ハワイ"], 괌: ["Guam", "グアム"], 사이판: ["Saipan", "サイパン"],
  로스앤젤레스: ["Los Angeles", "ロサンゼルス"], 샌프란시스코: ["San Francisco", "サンフランシスコ"], 라스베이거스: ["Las Vegas", "ラスベガス"],
  캐나다: ["Canada", "カナダ"], 밴쿠버: ["Vancouver", "バンクーバー"], 영국: ["UK", "イギリス"], 런던: ["London", "ロンドン"],
  프랑스: ["France", "フランス"], 파리: ["Paris", "パリ"], 이탈리아: ["Italy", "イタリア"], 로마: ["Rome", "ローマ"], 스페인: ["Spain", "スペイン"],
  바르셀로나: ["Barcelona", "バルセロナ"], 독일: ["Germany", "ドイツ"], 스위스: ["Switzerland", "スイス"], 호주: ["Australia", "オーストラリア"],
  시드니: ["Sydney", "シドニー"], 멜버른: ["Melbourne", "メルボルン"], 유럽: ["Europe", "ヨーロッパ"],
};
const TRIP = new Set(["여행", "투어"]);

/** 나라·도시 이름과 "여행"으로만 된 글을 번역한다. 모르는 단어가 하나라도 있으면 null */
export function translatePlaceWords(value: string, language: "en" | "ja"): string | null {
  const words = value.split(/\s+/).filter(Boolean);
  if (!words.length || words.length > 5) return null;
  const out: string[] = [];
  for (const w of words) {
    if (TRIP.has(w)) out.push(language === "en" ? "Trip" : "旅行");
    else if (PLACE_WORDS[w]) out.push(PLACE_WORDS[w][language === "en" ? 0 : 1]);
    else return null;
  }
  if (!words.some((w) => PLACE_WORDS[w])) return null;
  // 일본어는 "東京旅行"처럼 여행을 붙여 쓴다
  return language === "en" ? out.join(" ") : out.join(" ").replace(/ 旅行/g, "旅行");
}
