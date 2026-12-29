// Every fact below comes from the private career canon (canon/00_경력정본.md).
// Keep each claim's condition (period, "계산상", status) when editing.
/** One box of a flow: a short label and at most about two lines. */
export type Step = { label: string; text: string };
/** `steps` run in order. `branches` are the possible endings when the result depends on the case. */
export type Flow = { steps: Step[]; branches?: Step[] };
export type Shot = { src: string; width: number; height: number; alt: string; caption: string };

export type Work = {
  id: string;
  tags: string[];
  title: string;
  context: string;
  background: string;
  featured?: { role: string; summary: string; flow: Flow; shot?: Shot };
  problem: string;
  turn: string;
  result: string;
  note?: string;
  link?: { href: string; label: string };
};

export const works: Work[] = [
  {
    id: "ios-26-4",
    tags: ["모바일"],
    title: "iOS 26.4 업데이트 직후 멈춘 스플래시",
    context: "MyD · iOS · 2026",
    background:
      "MyD는 데이터를 기업에 제공하고 포인트를 받는 iOS 앱입니다(Swift 앱에 Flutter·React Native 모듈이 섞인 구조). 저는 2022년 6월부터 이 앱에서 iOS 기능 개발, 심사·배포, 운영을 했습니다.",
    featured: {
      role: "iOS 기능 개발, 심사·배포, 운영",
      summary: "OS 업데이트로 멈춘 앱을 실기기 점검에서 발견했고, 제출 8시간 만에 패치를 배포했습니다.",
      flow: {
        steps: [
          { label: "문제", text: "iOS 26.4에서 앱이 스플래시에 멈춤" },
          { label: "원인", text: "첫 네트워크 확인이 화면 시작보다 늦게 와서 초기화를 건너뜀" },
          { label: "조치", text: "확인이 온 뒤 초기화를 다시 실행" },
          { label: "결과", text: "긴급 심사 제출 8시간 만에 배포" },
        ],
      },
      shot: {
        src: "/shots/myd-finance.webp",
        width: 432,
        height: 705,
        alt: "MyD 앱의 금융 마이데이터 화면. 은행·카드, 증권, 보험 항목이 카드로 나뉘어 있다.",
        caption: "MyD · App Store 공개 화면",
      },
    },
    problem:
      "iOS 26.4가 나오자 앱이 스플래시에서 멈췄습니다. OS 업데이트 뒤에는 실기기로 앱을 점검하는 습관이 있었고, 그 점검에서 발견했습니다.",
    turn:
      "원인은 네트워크 상태를 확인하는 타이밍이었습니다. iOS 26.4에서는 첫 NWPathMonitor callback이 스플래시의 SwiftUI .task보다 늦게 와서, 연결 확인 전에 초기화를 건너뛰고 다시 실행하지 않았습니다.",
    result:
      "첫 callback 뒤에 다시 실행되도록 .task(id:)로 바꾸고, 긴급 심사로 제출 8시간 만에 패치를 배포했습니다. 뒤따른 회귀(iOS 18의 검정 화면, 로컬 서버 포트 충돌)는 3.3.18·3.3.19 버전에서 고쳤고, 네트워크 경우 6가지를 기준으로 확인했습니다.",
  },
  {
    id: "tbn-force-update",
    tags: ["모바일"],
    title: "버전 조회가 실패해도 앱이 열리게 설계한 강제 업데이트",
    context: "tbn교통방송 · React Native · 2026",
    background:
      "tbn교통방송은 13개 지역의 FM 라이브 방송을 듣는 앱으로, 도로교통공단이 발주해 React Native로 다시 만들었습니다. 저는 공동 개발 중 주력 개발자였고 앱 서명과 스토어 심사를 직접 해 2026년 5월 28일 iOS·Android에 정식 출시했습니다.",
    featured: {
      role: "공동 개발의 주력 개발자. 조회 실패 처리 방식과 권한 요청 순서를 설계, 코드는 AI 코딩 에이전트로 작성",
      summary: "최소 버전보다 낮다고 확인될 때만 막고, 조회가 실패하면 앱을 엽니다.",
      flow: {
        steps: [{ label: "앱 시작", text: "최소 버전을 조회해 현재 버전과 비교" }],
        branches: [
          { label: "조회 실패", text: "앱을 열고 다음 실행에서 다시 확인" },
          { label: "버전 충분", text: "앱을 엶" },
          { label: "버전 낮음", text: "진입을 막고 스토어로 보냄" },
        ],
      },
      shot: {
        src: "/shots/tbn-traffic.webp",
        width: 456,
        height: 998,
        alt: "tbn 앱의 실시간 교통정보 화면. 지도 위에 제보가 표시되고 아래에 방송 재생 막대가 있다.",
        caption: "tbn · App Store 공개 화면",
      },
    },
    problem:
      "출시 뒤 강제 업데이트를 추가했습니다. 앱이 시작할 때 최소 버전을 조회해 현재 버전과 비교하는데, 조회가 실패할 때도 앱을 막으면 조회 장애 하나로 모든 사용자가 앱을 열 수 없게 됩니다.",
    turn:
      "'조회 실패'와 '업데이트 필요'를 나눴습니다. 조회(시간 제한 3초)가 실패하면 들어가게 하고(fail-open) 다음 실행에서 다시 확인합니다. 실패 때도 막는 방식은 조회 장애가 전체 차단이 되므로 쓰지 않았습니다. 마지막 정책을 캐시하는 방식은 캐시 수명과 풀린 차단까지 다뤄야 해 1차 범위에서 뺐습니다. 권한 요청은 판정 뒤로 옮겼습니다. iOS에서 한 번만 띄울 수 있는 권한 요청을 스토어로 떠날 사용자에게 쓰지 않으려는 순서입니다.",
    result:
      "2026년 6월에 서버를 고치지 않고 앱과 Firebase Remote Config로 추가해 iOS 2.1.1·Android 4.1.1부터 적용했습니다. 최소 버전보다 낮다고 확인될 때만 진입을 막고 스토어로 보내며, 판정 로직은 단위 테스트로 고정했습니다. fail-open 방식과 판정 뒤 권한 요청 순서는 제가 설계했고, 코드는 AI 코딩 에이전트로 작성했습니다.",
    note: "조회가 실패해도 앱이 막히지 않는 것은 설계 의도이고, 실제 조회 실패 횟수는 재지 않았습니다. 5월 28일 출시본에는 이 기능이 없어 업데이트를 강제할 수 없습니다.",
    link: { href: "https://minjunkim-dev.github.io/writing/react-native-force-update-fail-open/", label: "글 보기" },
  },
  {
    id: "imageio",
    tags: ["모바일"],
    title: "공지 이미지 한 장이 앱을 종료시킬 때",
    context: "MyD · iOS · 2026",
    background:
      "MyD iOS 앱의 공지 팝업 화면에서 있었던 일입니다. 이 앱에서 제가 한 일은 iOS 기능 개발, 심사·배포, 운영입니다.",
    problem:
      "공지 팝업의 9432×17328px 이미지를 원본 크기로 디코딩하면 계산상 약 653MB가 되어, 앱이 강제 종료(SIGKILL)됐습니다. 테스트 중에 제가 발견했습니다.",
    turn:
      "원인은 AI 코딩 에이전트가 찾았습니다. 이미지를 화면에 맞게 줄여서 디코딩하면 됩니다. ImageIO 썸네일 다운샘플러로 긴 변을 화면 너비×배율 픽셀로 제한하고, 원본 캐시를 껐습니다.",
    result:
      "393pt·3배율 기기에서 계산상 642×1179, 약 3MB로 디코딩합니다. 정상·nil·손상 데이터 등 테스트 6개를 붙이고, 로딩 상태 갱신을 메인 액터로 고정했습니다.",
    note: "수정 뒤 메모리 사용량은 다시 재지 않았습니다. 위 숫자는 모두 계산값입니다.",
  },
  {
    id: "qr-session",
    tags: ["모바일"],
    title: "30초마다 바뀌는 QR, 끊기는 검증",
    context: "장병e음 모바일 신분증 · Android·iOS · 2025",
    background:
      "국방부 장병체감형 원스톱 서비스 플랫폼 구축사업의 앱 안 모바일 신분증 솔루션입니다. QR로 신분을 확인하는 검증 흐름을 Android·iOS에서 다뤘습니다.",
    problem: "QR이 30초마다 갱신될 때, 진행 중이던 검증이 끊겼습니다.",
    turn:
      "Android에서 이 문제를 발견해 원인을 찾았습니다. WebSocket 세션이 하나뿐인 구조였습니다.",
    result:
      "거래 ID별로 세션을 나누고(임시 ID를 실제 거래 ID로 교체), 단계별 timeout을 명시했습니다(QR 대기 45초, proof 30초, 검증 15초). 만료된 연결은 45초(QR 유효 30초 + 검증 15초)에 정리합니다. 같은 구조를 iOS에도 반영했고, iOS 구현에는 에이전트를 썼습니다.",
  },
  {
    id: "ios-sdk",
    tags: ["모바일", "서버·SDK"],
    title: "고객사 앱에 넣는 iOS SDK 배포 형태",
    context: "B2B 데이터 수집 SDK · iOS · 2026",
    background:
      "공공기관 데이터를 고객사 앱으로 연결하는 B2B SDK입니다. 저는 설계와 검증을 맡았고, 구현은 AI 코딩 에이전트가 주로 했습니다.",
    problem:
      "고객사 앱에 넣을 iOS SDK를 어떤 형태로 배포할지 정해야 했습니다.",
    turn:
      "Swift SDK 앞에 Objective-C facade를 두고, Swift Package와 XCFramework(기기·시뮬레이터)로 배포하는 형태로 정했습니다. 결과물에는 checksum과 privacy manifest가 들어갑니다.",
    result:
      "구현은 에이전트 위주로 했습니다. 저는 sample host 3개가 같은 RC 결과물을 받아 동작하는지 검증했습니다. SDK는 Android 1.0.0과 iOS RC 단계에서 공급 계약 무산으로 고객사 전달 전 중단됐습니다.",
  },
  {
    id: "web-deploy",
    tags: ["인프라·배포"],
    title: "HTTP 200은 배포 성공이 아니다",
    context: "MyD 웹 · 배포 · 2026",
    background:
      "MyD 웹 프론트 3종(앱 WebView, 관리자 웹, 기업 고객용 웹)의 배포를 Jenkins에서 GitLab CI로 옮기던 때입니다. 앱 업무와 병행했고, 에이전트가 지킬 조건을 정하고 운영 배포를 실행·검증한 것이 제 몫입니다.",
    featured: {
      role: "작업 조건 결정, 운영 배포 실행·검증. 분석과 구현은 대부분 AI 코딩 에이전트",
      summary: "사용자가 받는 파일이 빌드한 파일과 같을 때만 배포 성공으로 봅니다.",
      flow: {
        steps: [
          { label: "빌드", text: "HTML·JS·CSS의 SHA-256을 기록" },
          { label: "배포", text: "공개 URL에서 같은 파일을 받아 SHA-256을 비교" },
        ],
        branches: [
          { label: "같음", text: "배포 성공" },
          { label: "다름", text: "HTTP 200이어도 배포 실패" },
        ],
      },
    },
    problem:
      "웹 프론트 3종의 배포 성공 기준이 '업로드 작업이 끝났다'였습니다. 파일을 서버로 보낸 Job이 끝나면 성공으로 보았고, 사용자가 받는 파일은 확인하지 않았습니다.",
    turn:
      "HTTP 200은 CDN 캐시나 SPA 대체 응답에도 오기 때문에 기준으로 쓰지 않았습니다. 대신 공개 URL의 HTML·JS·CSS SHA-256이 빌드 산출물과 같을 때만 성공으로 판정하게 바꿨습니다. 운영 배포는 검증한 커밋에 고정하고 수동 실행만 허용합니다.",
    result:
      "개발 배포 Job 3개에서 수동 배포가 성공했고, 서버 파일 해시와 공개 HTML·진입 JS/CSS를 산출물 목록(manifest)과 대조했습니다. 운영은 검증 전용 실행 3회가 성공한 뒤 GitLab으로 옮기면서 적용했습니다. 분석과 구현은 대부분 AI 코딩 에이전트가 했고, 저는 작업 조건을 정하고 실제 배포 결과를 대조해 확인했습니다.",
    link: { href: "https://minjunkim-dev.github.io/writing/web-deploy-verify-public-sha256/", label: "글 보기" },
  },
  {
    id: "ci-disk",
    tags: ["인프라·배포"],
    title: "CI 서버 디스크 100%, 멈춘 빌드",
    context: "사내 CI · 인프라 · 2026",
    background:
      "사내 GitLab 프로젝트 30여 개가 쓰는 CI 서버에서 있었던 일입니다. 앱 업무와 병행해 사내 인프라·CI/CD를 맡았습니다.",
    problem: "CI 서버 디스크가 100%가 되어 빌드가 멈췄습니다.",
    turn:
      "원인은 어떤 작업도 참조하지 않는 CI 볼륨과 태그 없는 이미지가 쌓인 것이었습니다. 지우지 않을 것(공유 캐시, Runner 설정, 컨테이너가 참조하는 볼륨, 태그·참조 이미지)을 정하고, 참조되지 않는 것만 정리했습니다.",
    result:
      "디스크 사용률이 100%에서 43%가 됐습니다. 재발을 막으려고 5분마다 도는 자동 정리기를 붙였습니다. 사용률이 높아질수록 볼륨 보존 시간을 줄이고(평상시 72시간, 75%에서 24시간, 90%에서 6시간 이상 쓰지 않은 볼륨), 한 번에 지우는 볼륨 수에 상한을 뒀습니다. 분석과 구현은 대부분 AI 코딩 에이전트가 했고, 저는 지우지 않을 조건을 정하고 실제 서버에 적용한 뒤 사용률로 확인했습니다.",
  },
  {
    id: "sdk-flaky",
    tags: ["서버·SDK"],
    title: "2,400번 중 15번만 실패하는 테스트",
    context: "B2B 데이터 수집 SDK · Android · 2026",
    background:
      "B2B 데이터 수집 SDK의 Android 테스트에서 있었던 일입니다(출시 전). 원인은 AI 코딩 에이전트가 찾았고, 저는 결과를 검증했습니다.",
    problem:
      "세션 종료 기록(telemetry) 테스트가 2,400세션 중 15건(0.63%)에서 간헐적으로 실패했습니다.",
    turn:
      "원인은 제품 코드의 실행 순서 경합이었습니다. 잠금 안에서 종료 이벤트를 먼저 내보내고, 잠금이 풀린 뒤에 audit 기록을 남기고 있었습니다. 세션마다 audit 기록이 끝날 때까지 종료 이벤트 발행을 붙잡도록 고쳤습니다. 원인을 찾고 고친 것은 AI 코딩 에이전트입니다.",
    result:
      "2,400건에서 실패가 0건이 됐고, Android 테스트 묶음이 25회 연속 통과했습니다. 수정을 되돌리면 새 검사가 매번 실패하는 것도 확인했습니다. 저는 이 결과를 검증했습니다.",
    note: "수정은 Android(Kotlin)만이고 출시 전 테스트 기준입니다. SDK는 고객사 전달 전에 중단됐습니다.",
  },
  {
    id: "smallnext",
    tags: ["AI", "서버·SDK"],
    title: "LLM 생성·검사 시간을 50.7초에서 42.1초로",
    context: "smallnext · 개인 프로젝트 · 2026",
    background:
      "큰 목표를 지금 할 수 있는 작은 다음 행동으로 바꾸는 플래너입니다(SwiftUI + Rust API, 개발 중·미출시). 설계는 제가 했고 구현은 AI 코딩 에이전트가 했습니다.",
    problem:
      "LLM이 다음 행동을 만들고, 다른 LLM 호출이 그 결과를 검사합니다. 이 두 단계를 합친 시간의 중앙값이 50.7초였습니다.",
    turn:
      "검사 단계의 구간별 측정에서 추론 토큰이 시간 대부분을 차지했습니다. 생성기가 5개 필드만 정하게 줄이고, 검사 판정을 1회로 묶었습니다. 처음 시도한 지시문 변경은 빠르게 보였지만, 순서를 바꿔 잰 비교에서 약 6.6% 느려 되돌렸습니다.",
    result:
      "생성·검사 전체 시간의 중앙값이 42.1초가 됐습니다(−16.9%). 줄어든 시간은 대부분 생성 단계에서 나왔고, 품질 검사 47건은 모두 통과했습니다.",
    note: "로컬에서 Claude Code CLI로 순서를 바꿔 가며 4쌍을 잰 값입니다. 운영에 쓸 API로는 아직 재지 않았습니다.",
    link: { href: "https://github.com/minjunkim-labs/smallnext", label: "저장소 보기" },
  },
  {
    id: "runstir",
    tags: ["모바일"],
    title: "다른 프로젝트의 서버에 붙고도 성공이라던 실행 도구",
    context: "Runstir · 개인 오픈소스 · 2026",
    background:
      "앱 개발 환경 준비와 실행을 줄여 주는 Swift 오픈소스 도구입니다. React Native 표본 앱만 검증한 alpha 단계입니다.",
    problem:
      "앱이 다른 프로젝트의 개발 서버(Metro)에 붙어 오류 화면이 떴는데도, 도구는 성공(exit 0)으로 끝났습니다.",
    turn:
      "기존 판정은 서버가 켜져 있는지만 봤습니다. 모든 프로젝트의 서버가 같은 답을 주기 때문에 구분할 수 없었습니다. 서버 응답 헤더에 있는 프로젝트 경로를 읽어 이 프로젝트의 서버인지 판정하게 했습니다. 띄운 프로세스 번호를 기록하는 방식은 번호가 낡고 손으로 띄운 서버를 다룰 수 없어 버렸습니다.",
    result:
      "서버의 상태를 다섯 가지로 나눠 판정하고, 판정 테스트를 같은 수정에 넣었습니다. 대신 종료 명령은 이 프로젝트의 서버라면 손으로 띄운 것도 함께 끕니다.",
    link: { href: "https://github.com/minjunkim-labs/mobile-runtime", label: "저장소 보기" },
  },
  {
    id: "queue-lab",
    tags: ["서버·SDK", "인프라·배포"],
    title: "LLM 호출 작업 큐, 일부러 깨뜨려 본 기록",
    context: "queue-lab · 개인 프로젝트 · 2026",
    background:
      "LLM 호출 같은 느린 작업을 큐로 처리하는 개인 프로젝트로, 단계마다 만들고 깨뜨려 재는 방식입니다. 범위·목표와 주요 선택은 제가 정하고 검토·병합했고, 설계안 작성·구현·측정은 AI 코딩 에이전트가 했습니다.",
    problem:
      "LLM 호출처럼 오래 걸리는 작업(mock 기준 중앙값 8초, p95 30초)을 요청 안에서 기다리면, 접수 응답이 그 지연과 같아집니다. 5 jobs/s에서 동기 처리의 접수 응답 p95는 26.9~31.9초였습니다.",
    turn:
      "접수 API는 Redis Streams에 넣고 바로 응답하고, 워커가 따로 처리하게 나눴습니다. 그다음 단계마다 일부러 깨뜨렸습니다. 같은 Idempotency-Key 동시 요청 50개를 보내자, 확인과 저장을 따로 하던 코드에서 41~48개 키가 중복 작업이 됐습니다. 둘을 Lua 한 번으로 묶어 0이 됐습니다. 워커를 kill -9로 죽이면 처음 설정(전달 횟수 제한 3)은 정상 작업의 2.6~4.1%를 실패 큐로 보냈고, 제한을 10으로 올렸습니다.",
    result:
      "접수 응답 p95는 0.97~1.16ms입니다(5분 5회). 워커 kill 5회(작업 1,000개)에서 접수한 작업 유실은 0이었고, Redis를 kill -9한 뒤 100만 개 데이터에서 처리를 다시 시작하기까지 최대 3.25초였습니다. Redis Streams·RabbitMQ·Postgres를 같은 시나리오로 비교했더니 이 부하에서는 셋 모두 목표를 넘어, Redis 유지를 제안했습니다(시나리오당 1~3회).",
    note: "LLM은 mock이고 모두 한 머신에서 쟀습니다(5 jobs/s). 전원 손실은 재지 않았습니다. 범위·목표와 주요 선택은 제가 정하고 검토·병합했고, 설계안 작성·구현·측정은 AI 코딩 에이전트(Claude Code)가 했습니다. 저장소는 비공개입니다.",
  },
  {
    id: "repo-office",
    tags: ["AI"],
    title: "이슈 하나를, 리뷰까지 끝난 PR로",
    context: "repo-office · 개인 프로젝트 · 2026",
    background:
      "에이전트에게 맡기는 작업을 단계로 나눠 돌리는 개인 실험이고 저장소는 공개입니다. 설계와 기준은 제가 정했고 구현은 AI 코딩 에이전트가 했습니다.",
    problem:
      "에이전트에게 일을 맡기면 설계 승인, 리뷰, 병합의 경계가 흐려지기 쉽습니다.",
    turn:
      "엔진이 단계(설계 → 사람 승인 → 구현 → 검사 → PR → 리뷰)마다 Claude Code 작업자를 띄웠다가 닫습니다. 승인은 설계 문서의 sha256에 묶어, 승인 뒤 설계가 바뀌면 다시 승인을 받습니다. 리뷰는 구현과 다른 세션이 하고, 병합은 사람이 합니다. 설계와 기준은 제가 정했습니다. 코드는 에이전트가 썼습니다.",
    result:
      "실제 저장소 3곳에 연결해 2026년 11월 14~16일에 PR 23개를 열었고, 20개를 사람이 병합했습니다. 단위 테스트 84개가 통과합니다(1개 건너뜀, 2026-11-16).",
    note: "PR 품질, 재작업 비율, 과제당 시간은 아직 재지 않았습니다.",
    link: { href: "https://github.com/minjunkim-labs/repo-office", label: "저장소 보기" },
  },
];
