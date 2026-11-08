import { translateServer as translateUI } from "@/lib/i18n/server";
import type { Metadata } from "next";
import { CONTACT_EMAIL } from "@/lib/legal";
import { LegalPage } from "@/components/legal/legal-page";
export function generateMetadata():Metadata {return {title:translateUI("개인정보처리방침")};}
export default function PrivacyPage() {
    return (<LegalPage title={translateUI("개인정보처리방침")} updated="2026년 11월 7일">
      <section>
        <p>{translateUI("Resfeber(이하 &quot;서비스&quot;)는 이용자의 개인정보를 소중히 다루며, 서비스 제공에 필요한 최소한의 정보만 수집합니다.")}</p>
      </section>
      <section>
        <h2>{translateUI("1. 수집하는 정보")}</h2>
        <ul>
          <li>{translateUI("Google 로그인 시: 이메일 주소, 이름, 프로필 사진")}</li>
          <li>{translateUI("이용자가 직접 입력한 정보: 여행 일정, 장소·코멘트, 항공편, 지출 내역, 체크리스트, 투표, 업로드한 사진")}</li>
          <li>{translateUI("송금 링크용으로 이용자가 선택해 입력한 토스 ID·카카오페이 송금 코드")}</li>
          <li>{translateUI("위치 공유를 켠 경우의 현재 위치 (같은 여행 멤버에게 실시간으로만 전달되며 서버에 저장하지 않습니다)")}</li>
        </ul>
      </section>
      <section>
        <h2>{translateUI("2. 이용 목적")}</h2>
        <ul>
          <li>{translateUI("회원 식별 및 로그인 유지")}</li>
          <li>{translateUI("여행 멤버 간 지도·일정·정산 정보 공유")}</li>
          <li>{translateUI("교통비 계산, 날씨·환율·항공편 상태 등 부가 정보 제공")}</li>
        </ul>
      </section>
      <section>
        <h2>{translateUI("3. 보관 및 파기")}</h2>
        <p>{translateUI("정보는 회원 탈퇴 또는 삭제 요청 시까지 보관하며, 요청을 받으면 지체 없이 파기합니다. 여행에서 나가면 해당 여행 멤버 목록에서 제외됩니다.")}</p>
      </section>
      <section>
        <h2>{translateUI("4. 처리 위탁 및 외부 서비스")}</h2>
        <ul>
          <li>{translateUI("Supabase: 인증, 데이터베이스, 파일 저장")}</li>
          <li>{translateUI("Vercel: 웹 호스팅")}</li>
          <li>{translateUI("Google Maps Platform: 지도, 장소 검색, 경로 계산")}</li>
          <li>{translateUI("OpenWeatherMap, Open Exchange Rates, AviationStack: 날씨·환율·항공편 정보 조회 (개인정보는 전달하지 않습니다)")}</li>
        </ul>
      </section>
      <section>
        <h2>{translateUI("5. 제3자 제공")}</h2>
        <p>{translateUI("법령에 따른 경우를 제외하고 이용자의 개인정보를 제3자에게 제공하지 않습니다.")}</p>
      </section>
      <section>
        <h2>{translateUI("6. 이용자의 권리")}</h2>
        <p>{translateUI("이용자는 언제든지 자신의 정보 열람·수정·삭제를 요청할 수 있습니다. 아래 연락처로 요청해 주세요.")}</p>
      </section>
      <section>
        <h2>{translateUI("7. 문의")}</h2>
        <p>{translateUI("개인정보 관련 문의:")}<a href={`mailto:${CONTACT_EMAIL}`} className="underline">{translateUI(CONTACT_EMAIL)}</a>
        </p>
      </section>
    </LegalPage>);
}
