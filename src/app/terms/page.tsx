import { translateServer as translateUI } from "@/lib/i18n/server";
import type { Metadata } from "next";
import { CONTACT_EMAIL } from "@/lib/legal";
import { LegalPage } from "@/components/legal/legal-page";
export function generateMetadata():Metadata {return {title:translateUI("이용약관")};}
export default function TermsPage() {
    return (<LegalPage title={translateUI("이용약관")} updated="2026년 11월 7일">
      <section>
        <h2>{translateUI("1. 목적")}</h2>
        <p>{translateUI("이 약관은 Resfeber(이하 &quot;서비스&quot;)의 이용 조건과 이용자·운영자의 권리와 의무를 정합니다.")}</p>
      </section>
      <section>
        <h2>{translateUI("2. 서비스 내용")}</h2>
        <p>{translateUI("서비스는 친구와 함께 여행 장소, 일정, 항공편, 지출을 공유하고 정산하는 기능을 무료로 제공합니다.")}</p>
      </section>
      <section>
        <h2>{translateUI("3. 계정")}</h2>
        <ul>
          <li>{translateUI("Google 계정으로 로그인해 이용합니다.")}</li>
          <li>{translateUI("계정 관리 책임은 이용자에게 있으며, 타인의 계정을 사용해서는 안 됩니다.")}</li>
        </ul>
      </section>
      <section>
        <h2>{translateUI("4. 이용자의 의무")}</h2>
        <ul>
          <li>{translateUI("타인의 권리를 침해하거나 법령에 어긋나는 내용을 올리지 않습니다.")}</li>
          <li>{translateUI("초대 링크는 함께 여행할 사람에게만 공유합니다.")}</li>
        </ul>
      </section>
      <section>
        <h2>{translateUI("5. 정보의 정확성")}</h2>
        <p>{translateUI("영업시간, 교통비, 환율, 날씨, 항공편 상태 등은 외부 서비스에서 받아 온 참고 정보이며 실제와 다를 수 있습니다. 정산 결과 역시 이용자가 입력한 내용을 바탕으로 계산됩니다.")}</p>
      </section>
      <section>
        <h2>{translateUI("6. 서비스 변경 및 중단")}</h2>
        <p>{translateUI("운영상 필요한 경우 서비스의 일부 또는 전부를 변경하거나 중단할 수 있으며, 가능한 한 미리 안내합니다.")}</p>
      </section>
      <section>
        <h2>{translateUI("7. 책임의 제한")}</h2>
        <p>{translateUI("무료로 제공되는 서비스 특성상 고의 또는 중대한 과실이 없는 한 서비스 이용으로 발생한 손해에 대해 책임지지 않습니다.")}</p>
      </section>
      <section>
        <h2>{translateUI("8. 문의")}</h2>
        <p>
          <a href={`mailto:${CONTACT_EMAIL}`} className="underline">{translateUI(CONTACT_EMAIL)}</a>
        </p>
      </section>
    </LegalPage>);
}
