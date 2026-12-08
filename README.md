# Resfeber

> 스웨덴어로 "여행이 시작되기 전 여행자의 가슴이 두근거리는 그 감정"

**친구와 함께 만드는 여행 지도.** 여행 장소·교통·항공편을 Google Maps 위에서 실시간으로 공유하는 모바일 웹 서비스입니다.

## 주요 기능

| 탭 | 기능 |
|----|------|
| 지도 | 카테고리별 마커, 장소 검색(Places Autocomplete), 날짜 필터, 코멘트, 영업시간·영업 상태, 사진, 여기까지 교통비, 근처 추천, 실시간 위치 공유·합류 핀 |
| 일정 | 날짜별 타임라인(좌우 스와이프), 아침·점심·저녁 식사 슬롯, 타베로그 검색 연동, 드래그 정렬, 날씨 위젯, 일자별 교통비 요약 |
| 정산 | 지출 등록(현지 통화 → 원화 환산), 1/N·직접 분배, 최소 송금 정산, 토스·카카오페이 송금 링크 |
| 더보기 | 항공편(D-day·운항 상태), 체크리스트(공용·개인·템플릿), 투표, 환율 계산기, 여행 리포트, 설정 |

- Supabase Realtime으로 마커·일정·정산·투표가 즉시 동기화됩니다.
- PWA로 홈 화면에 설치할 수 있고, 저장한 여행 데이터는 오프라인에서도 볼 수 있습니다.

## 기술 스택

- Next.js 14 (App Router) + TypeScript
- Tailwind CSS + shadcn/ui (Radix, vaul)
- Supabase — Auth(Google OAuth), PostgreSQL, Realtime, Storage
- Google Maps Platform — Maps JavaScript API, Places API (New), Routes API, Geocoding API
- Open Exchange Rates, OpenWeatherMap, AviationStack
- Vercel, @ducanh2912/next-pwa

## 로컬 실행

```bash
npm install
cp .env.example .env.local   # 아래 환경 변수 채우기
npm run dev
```

로컬 Supabase를 쓰려면 Docker 실행 후:

```bash
npx supabase start          # supabase/migrations 가 자동 적용됨
npx supabase status         # API URL, anon key 확인
```

## 환경 변수

| 이름 | 설명 | 필수 |
|------|------|------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase 프로젝트 URL | ✅ |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key | ✅ |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | 브라우저용 키 (HTTP 리퍼러 제한) — Maps JavaScript, Places (New) | ✅ |
| `NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID` | 벡터 지도 Map ID (Advanced Marker용, 없으면 데모 ID 사용) | |
| `GOOGLE_MAPS_SERVER_KEY` | 서버용 키 — Routes API, Geocoding API | 교통비·여행지 좌표 |
| `OPEN_EXCHANGE_RATES_APP_ID` | 실시간 환율 (없으면 참고용 기본 환율) | |
| `OPENWEATHERMAP_API_KEY` | 날씨 예보 | |
| `AVIATIONSTACK_API_KEY` | 항공편 운항 상태 | |
| `ODPT_CONSUMER_KEY` | 일본 대중교통 실시간 운행·다음 열차·버스 ([공공교통 오픈데이터 센터](https://developer.odpt.org/) 무료 등록, 없으면 기능 숨김) | |
| `LLM_BASE_URL` / `LLM_API_KEY` / `LLM_MODEL` / `LLM_FAST_MODEL` | 여행 비서·일정 추천·영수증 인식·교통비 요약 (Messages API 호환 엔드포인트, 없으면 해당 기능 숨김) | |

## Supabase 설정

1. 프로젝트를 만들고 마이그레이션을 적용합니다.
   ```bash
   npx supabase link --project-ref <project-ref>
   npx supabase db push
   ```
2. **Authentication → Providers → Google** 활성화 후 Google Cloud OAuth 클라이언트 ID/Secret 입력
   - Google Cloud 승인된 리디렉션 URI: `https://<project-ref>.supabase.co/auth/v1/callback`
3. **Authentication → URL Configuration**
   - Site URL: 배포 주소 (예: `https://resfeber.vercel.app`)
   - Redirect URLs: `https://<배포 주소>/auth/callback`, `http://localhost:3000/auth/callback`
4. Storage 버킷 `marker-photos`는 마이그레이션에서 생성됩니다.

## Google Cloud 설정

- 사용 설정할 API: Maps JavaScript API, Places API (New), Routes API, Geocoding API
- 브라우저 키와 서버 키를 분리하고 각각 리퍼러 / API 제한을 걸어 주세요.
- Map Management에서 JavaScript · Vector 타입 Map ID를 만들어 `NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID`에 넣습니다.

## 배포 (Vercel)

1. Vercel에서 GitHub 저장소를 Import
2. Environment Variables에 위 환경 변수 등록
3. 배포 후 Supabase Redirect URLs에 배포 주소의 `/auth/callback` 추가

## 디렉터리 구조

```
src/
  app/                 # 라우트 (App Router)
    trips/[tripId]/    # 지도 · 일정 · 정산 · 더보기
    api/               # 환율, 날씨, 지오코딩, 교통비, 항공편 상태
  components/          # 기능별 UI
  hooks/               # 실시간 쿼리, 환율, 날씨, 장소 정보
  lib/                 # 정산·영업시간·일정 로직, Supabase 클라이언트
supabase/migrations/   # 스키마 · RLS · Realtime
worker/                # 서비스 워커 확장 (알림 클릭)
```

## 협업 방식

- 작업은 Issue 템플릿으로 등록하고, 브랜치는 `feature/#이슈번호-작업명`, `fix/#이슈번호-작업명` 형식으로 만듭니다.
- 커밋 메시지는 Conventional Commits 형식(`feat`, `fix`, `refactor`, `docs`, `chore`)을 따릅니다.
- `main`에는 Pull Request로만 반영하고, PR 본문은 `.github/PULL_REQUEST_TEMPLATE.md` 양식을 사용합니다.
- 병합 전 `npm run lint`와 `npm run build`가 통과하는지 확인합니다.

## 협업 방식

- 작업은 Issue 템플릿으로 등록하고, 브랜치는 `feature/#이슈번호-작업명`, `fix/#이슈번호-작업명` 형식으로 만듭니다.
- 커밋 메시지는 Conventional Commits 형식(`feat`, `fix`, `refactor`, `docs`, `chore`)을 따릅니다.
- `main`에는 Pull Request로만 반영하고, PR 본문은 `.github/PULL_REQUEST_TEMPLATE.md` 양식을 사용합니다.
- 병합 전 `npm run lint`와 `npm run build`가 통과하는지 확인합니다.
# Resfeber

> 스웨덴어로 "여행이 시작되기 전 여행자의 가슴이 두근거리는 그 감정"

**친구와 함께 만드는 여행 지도.** 여행 장소·교통·항공편을 Google Maps 위에서 실시간으로 공유하는 모바일 웹 서비스입니다.

## 주요 기능

| 탭 | 기능 |
|----|------|
| 지도 | 카테고리별 마커, 장소 검색(Places Autocomplete), 날짜 필터, 코멘트, 영업시간·영업 상태, 사진, 여기까지 교통비, 근처 추천, 실시간 위치 공유·합류 핀 |
| 일정 | 날짜별 타임라인(좌우 스와이프), 아침·점심·저녁 식사 슬롯, 타베로그 검색 연동, 드래그 정렬, 날씨 위젯, 일자별 교통비 요약 |
| 정산 | 지출 등록(현지 통화 → 원화 환산), 1/N·직접 분배, 최소 송금 정산, 토스·카카오페이 송금 링크 |
| 더보기 | 항공편(D-day·운항 상태), 체크리스트(공용·개인·템플릿), 투표, 환율 계산기, 여행 리포트, 설정 |

- Supabase Realtime으로 마커·일정·정산·투표가 즉시 동기화됩니다.
- PWA로 홈 화면에 설치할 수 있고, 저장한 여행 데이터는 오프라인에서도 볼 수 있습니다.

## 기술 스택

- Next.js 14 (App Router) + TypeScript
- Tailwind CSS + shadcn/ui (Radix, vaul)
- Supabase — Auth(Google OAuth), PostgreSQL, Realtime, Storage
- Google Maps Platform — Maps JavaScript API, Places API (New), Routes API, Geocoding API
- Open Exchange Rates, OpenWeatherMap, AviationStack
- Vercel, @ducanh2912/next-pwa

## 로컬 실행

```bash
npm install
cp .env.example .env.local   # 아래 환경 변수 채우기
npm run dev
```

로컬 Supabase를 쓰려면 Docker 실행 후:

```bash
npx supabase start          # supabase/migrations 가 자동 적용됨
npx supabase status         # API URL, anon key 확인
```

## 환경 변수

| 이름 | 설명 | 필수 |
|------|------|------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase 프로젝트 URL | ✅ |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key | ✅ |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | 브라우저용 키 (HTTP 리퍼러 제한) — Maps JavaScript, Places (New) | ✅ |
| `NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID` | 벡터 지도 Map ID (Advanced Marker용, 없으면 데모 ID 사용) | |
| `GOOGLE_MAPS_SERVER_KEY` | 서버용 키 — Routes API, Geocoding API | 교통비·여행지 좌표 |
| `OPEN_EXCHANGE_RATES_APP_ID` | 실시간 환율 (없으면 참고용 기본 환율) | |
| `OPENWEATHERMAP_API_KEY` | 날씨 예보 | |
| `AVIATIONSTACK_API_KEY` | 항공편 운항 상태 | |
| `ODPT_CONSUMER_KEY` | 일본 대중교통 실시간 운행·다음 열차·버스 ([공공교통 오픈데이터 센터](https://developer.odpt.org/) 무료 등록, 없으면 기능 숨김) | |
| `LLM_BASE_URL` / `LLM_API_KEY` / `LLM_MODEL` / `LLM_FAST_MODEL` | 여행 비서·일정 추천·영수증 인식·교통비 요약 (Messages API 호환 엔드포인트, 없으면 해당 기능 숨김) | |

## Supabase 설정

1. 프로젝트를 만들고 마이그레이션을 적용합니다.
   ```bash
   npx supabase link --project-ref <project-ref>
   npx supabase db push
   ```
2. **Authentication → Providers → Google** 활성화 후 Google Cloud OAuth 클라이언트 ID/Secret 입력
   - Google Cloud 승인된 리디렉션 URI: `https://<project-ref>.supabase.co/auth/v1/callback`
3. **Authentication → URL Configuration**
   - Site URL: 배포 주소 (예: `https://resfeber.vercel.app`)
   - Redirect URLs: `https://<배포 주소>/auth/callback`, `http://localhost:3000/auth/callback`
4. Storage 버킷 `marker-photos`는 마이그레이션에서 생성됩니다.

## Google Cloud 설정

- 사용 설정할 API: Maps JavaScript API, Places API (New), Routes API, Geocoding API
- 브라우저 키와 서버 키를 분리하고 각각 리퍼러 / API 제한을 걸어 주세요.
- Map Management에서 JavaScript · Vector 타입 Map ID를 만들어 `NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID`에 넣습니다.

## 배포 (Vercel)

1. Vercel에서 GitHub 저장소를 Import
2. Environment Variables에 위 환경 변수 등록
3. 배포 후 Supabase Redirect URLs에 배포 주소의 `/auth/callback` 추가

## 디렉터리 구조

```
src/
  app/                 # 라우트 (App Router)
    trips/[tripId]/    # 지도 · 일정 · 정산 · 더보기
    api/               # 환율, 날씨, 지오코딩, 교통비, 항공편 상태
  components/          # 기능별 UI
  hooks/               # 실시간 쿼리, 환율, 날씨, 장소 정보
  lib/                 # 정산·영업시간·일정 로직, Supabase 클라이언트
supabase/migrations/   # 스키마 · RLS · Realtime
worker/                # 서비스 워커 확장 (알림 클릭)
```
