// Every fact below comes from the private career canon. Keep each claim's condition when editing.
export type Product = { from: [number, number]; to: [number, number]; title: string; body: string; /** What others did. Only on the page of the career. */ together?: string; /** Who set the conditions and who built it. Only on the home page: the introduction of /about/ already says it. */ roles?: string; link?: { href: string; label: string } };

export const START: [number, number] = [2022, 6];
export const END: [number, number] = [2026, 10];
export const monthsFrom = ([y, m]: [number, number], [a, b]: [number, number] = START) => (y - a) * 12 + m - b;
export const MONTHS = monthsFrom(END) + 1;
export const period = ({ from, to }: Pick<Product, "from" | "to">) => [from, to].map(([y, m]) => `${y}.${String(m).padStart(2, "0")}`).join(" – ");

export const products: Product[] = [
  {
    from: [2022, 6],
    to: [2026, 10],
    title: "MyD, 데이터를 제공하고 포인트를 받는 앱",
    body: "쇼핑·건강검진·진료기록 데이터를 연동하고, 데이터 거래 개편의 핵심 화면 6개를 개발했습니다. 2022년 6월 이후 팀에서 출시한 iOS 87개 버전의 심사 제출은 대부분 제가 했고, 배포와 운영도 맡았습니다. 2026년 7~9월에는 iOS 앱을 사용한 횟수(세션)의 99.8%에서 앱이 갑자기 꺼지지 않았습니다(Crashlytics 기준).",
    link: { href: "https://apps.apple.com/kr/app/id1576612543", label: "App Store에서 MyD 보기" },
  },
  {
    from: [2024, 11],
    to: [2025, 11],
    title: "장병e음 모바일 신분증",
    body: "회사 제품인 모바일 신분증 솔루션의 iOS 코드를 직접 만들어 국방부 장병e음 앱에 통합했습니다. 신분증 발급, 온라인·오프라인 확인, 앱 잠금을 개발했습니다.",
    together: "Android의 핵심 흐름은 다른 개발자가 만들었고, 저는 기능 단위로 보완했습니다.",
    link: { href: "https://apps.apple.com/kr/app/id6744992032", label: "App Store에서 장병e음 보기" },
  },
  {
    from: [2025, 9],
    to: [2026, 10],
    title: "tbn교통방송 앱, React Native",
    body: "13개 지역의 방송과 교통 제보를 담은 앱을 동료와 함께 다시 만들었고, 제가 주력 개발자였습니다. 방송·오디오, 편성표, 교통 제보, 푸시 알림을 함께 개발했고, 본인인증과 Kakao·Apple 로그인은 앱 쪽을 만들었습니다. 앱 서명과 스토어 심사도 제가 진행해 2026년 5월 28일 iOS·Android에 정식 출시했습니다.",
    together: "방송, 편성, 교통 제보, 푸시는 동료가 먼저 만들었고, 제가 이어받아 함께 개발했습니다. 서버는 다른 개발자가 맡았습니다.",
    link: { href: "https://apps.apple.com/kr/app/id969867489", label: "App Store에서 tbn교통방송 보기" },
  },
  {
    from: [2026, 6],
    to: [2026, 10],
    title: "고객 문의 자동 답변, B2B SDK와 인증 서버, 사내 CI·배포",
    body: "고객 문의에 AI가 FAQ를 근거로 답하는 사내 서버를 실제 운영에 적용했고, 고객사 앱에 넣는 데이터 수집 SDK와 인증 서버를 설계했습니다(SDK는 고객사 전달 전에 중단). 사내 CI·배포·모니터링도 맡았습니다.",
    roles: "세 가지 모두 제가 작업 조건을 정하고 결과를 검증했으며, 구현은 주로 AI 코딩 에이전트에게 맡겼습니다.",
  },
];
