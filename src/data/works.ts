// Every fact below comes from the private career canon (canon/00_경력정본.md).
// Keep each claim's condition (period, "계산상", status) when editing.
export type Shot = { src: string; width: number; height: number; alt: string; caption: string };

/** How the parts work together: the steps in a row, the part that does each of them below, and the questions of the design with my answers. */
export type Plan = {
  note: string;
  /** `ask`: the numbers of the questions that belong here. */
  steps: { name: string; detail: string; ask?: number[] }[];
  /** From which step on, and over how many. There are four steps (Plan.astro). */
  parts: { name: string; detail: string; from: number; over: number }[];
  asks: { question: string; answer: string }[];
};

/** One thing measured at growing amounts of work (Loads.astro). `waits` are seconds, one for each time it was measured. */
export type Loads = {
  title: string;
  body: string[];
  /** What the graph shows, in one sentence. */
  finding: string;
  caption: string;
  keys: { kept: string; over: string; goal: string };
  columns: { load: string; wait: string; kept: string };
  goal: number;
  max: number;
  ticks: number[];
  rows: { load: number; waits: number[] }[];
  note: string;
};

export type Work = {
  id: string;
  /** The background of its product (--tone-* in DESIGN.md). Without one it stays aqua. */
  tone?: string;
  title: string;
  context: string;
  background: string;
  /** One line for the list on the home page. */
  summary: string;
  /** What I did, and how: with an AI coding agent or by hand. */
  role: string;
  /** What others did, so that the words above are not read as all of it. On the page of the work only. */
  together?: string;
  /** The words beside the board on the home page, for the main cases. */
  home?: {
    title: string;
    /** Two or three sentences. The button to the page of the work comes right after them, so they stay short enough to have it in sight on a phone. */
    lead: string;
    /** What to do with the controls, right above them. */
    hint: string;
    /** What the scene on the home page needs to say about itself, when the page of the work shows another one. */
    note?: string;
    /** What I made, decided and solved, shorter than on the page of the work. */
    role: string;
  };
  /** Set for the works that have a scene on the board. */
  scene?: { /** The scene of its page, when it is not the one of the home page. */ id?: string; /** What the marks on the board mean. */ key?: string; note?: string; /** What one part of the scene has to say about itself. It is there only while that part is chosen. */ notes?: Record<string, string> };
  shot?: Shot;
  problem: string;
  turn: string;
  result: string;
  /** What else I did there, apart from the one problem above. */
  /** One paragraph a line. */
  more?: { title: string; body: string };
  note?: string;
  link?: { href: string; label: string };
  plan?: Plan;
  loads?: Loads;
};

/** The cases on the home page, the widest responsibility first. */
export const MAIN = ["tbn-app", "qr-session", "cs-answer", "myd-app"];
/** The works in the list below them: each one a different kind of work. The first is shown large.
    All others are folded: the two repairs that the case of MyD already shows, the SDK that was never delivered, and personal projects. */
export const LISTED = ["web-deploy", "sdk-flaky", "tbn-force-update", "ci-disk", "repo-office"];

export const works: Work[] = [
  {
    id: "tbn-app",
    tone: "tbn",
    title: "13개 지역의 방송과 교통 제보를 담은 tbn교통방송 앱",
    context: "tbn교통방송, React Native, 2025.09 – 2026.10",
    background:
      "tbn교통방송은 13개 지역의 FM 라이브 방송, 편성표, 교통 제보를 담은 앱입니다. 도로교통공단이 발주해 React Native로 다시 만들었고, 저는 동료와 함께 개발하며 주력 개발자를 맡았습니다.",
    summary: "주력 개발자로 동료와 함께 만들고, 앱 서명과 심사까지 진행해 iOS·Android에 정식 출시했습니다.",
    role: "현재 위치로 지역을 판정하는 코드를 직접 작성했고, 본인인증과 로그인은 앱 쪽을 만들었습니다. 방송 재생, 편성표, 교통 제보, 푸시는 동료와 함께 개발했습니다. 앱 서명과 스토어 심사도 맡았습니다.",
    together: "방송, 편성, 교통 제보, 푸시는 동료가 먼저 만들었고, 제가 이어받아 함께 개발했습니다. 서버는 다른 개발자가 맡았습니다.",
    home: {
      title: "13개 지역의 교통방송 앱을 다시 만들어 출시했습니다",
      lead: "13개 지역의 방송을 듣고 교통 상황을 제보하는 앱을 주력 개발자로 동료와 함께 다시 만들었습니다. 처음에는 가장 가까운 방송국을 골라서, 충남 천안에서 이웃한 충북 방송이 나왔습니다. 지금 있는 시·도의 방송이 나오게 제가 직접 고쳤습니다.",
      hint: "지역을 고르거나 지도의 자동차를 끌면, 앱이 그 지역에 맞게 바뀝니다.",
      note: "",
      role: "앱 서명과 스토어 심사를 맡아 2026년 5월 iOS와 Android에 정식 출시했습니다. 본인인증과 로그인은 앱 쪽을 제가 만들었고, 방송 재생과 교통 제보, 푸시는 동료와 함께 개발했습니다. 오래된 버전에 업데이트를 요구하는 기능은, 버전을 확인하지 못해도 앱이 열리게 제가 설계했습니다. 발주처와 요구사항·일정을 조율하는 일은 처음에는 PM을 도왔고, PM이 빠진 뒤에는 제가 전담했습니다.",
    },
    scene: {
      id: "tbn-border",
      note: "주황색으로 켜진 곳은 고치기 전에 이웃 지역의 방송이 나오던 곳입니다. 지도와 방송국 위치는 어림잡아 그렸습니다.",
    },
    problem: "처음에는 현재 위치에서 직선거리로 가장 가까운 방송국을 골랐습니다. 그래서 지역 경계에서는 다른 지역을 고르기도 했습니다. 예를 들어 천안에서 앱을 켜면 충북 방송이 나왔습니다.",
    turn:
      "지역을 거리로 고르는 것이 원인이었습니다. 가장 가까운 방송국이 다른 지역의 방송국일 수 있어, 거리만으로는 경계 근처를 맞게 고를 수 없습니다. 그래서 현재 위치가 어느 시·도 안에 있는지를 지도 경계로 판정하는 코드를 직접 작성했습니다. 판정한 지역은 기본 방송국, 푸시 알림, 제보 전화에 연결했습니다.",
    result:
      "앱은 2026년 5월 28일 iOS·Android에 정식 출시했고, 지역 판정은 출시한 뒤인 6월에 고쳤습니다. 이제 천안에서는 충남 방송이 나옵니다. 지역을 맞게 고르는지 확인하는 자동 테스트(Jest)도 추가했습니다.",
    more: {
      title: "이 앱에서 맡은 다른 일",
      body: "가입, 아이디 찾기, 비밀번호 찾기, 로그인이 만료된 뒤의 재인증에 본인인증을 적용했습니다. 서버는 다른 개발자가 맡았고, 저는 앱 쪽을 만들었습니다. Apple 로그인은 네이티브 모듈로 바꿔, 회원이 탈퇴할 때 서버가 Apple 계정 연결을 끊을 수 있게 했습니다.\n여러 요청이 동시에 나가면 요청마다 로그인 토큰을 따로 갱신하던 문제가 있었습니다. 갱신을 한 번만 하고 나머지 요청은 기다리게 바꿨고, 갱신이 실패하면 기다리던 요청도 함께 실패로 처리합니다.\n홈 화면의 이모티콘 16개는 SVG 그림이었습니다. 이 앱에서는 SVG 속 도형마다 화면 요소(네이티브 뷰)가 하나씩 만들어져서, 이모티콘 16개에 요소가 1,500여 개 생겼습니다. 그림 한 장에 요소가 하나만 생기는 PNG로 바꿔 16개로 줄였습니다. 그림의 구조로 계산한 값이고, 기기에서 재지는 않았습니다. Apple 로그인을 네이티브 모듈로 바꾼 코드와 토큰 갱신, 이모티콘을 바꾼 코드에는 AI 코딩 에이전트를 썼습니다.\n출시한 뒤에는 오래된 버전에 업데이트를 요구하는 기능을 더했습니다. 버전을 확인하지 못했다고 모든 사람이 막히지 않도록, 그때는 앱을 그대로 열게 제가 설계했고 코드는 AI 코딩 에이전트로 작성했습니다.\n발주처와 요구사항·일정을 조율하는 일은 처음에는 PM을 도왔고, PM이 빠진 뒤에는 제가 전담했습니다.",
    },
    shot: {
      src: "/shots/tbn-traffic.webp",
      width: 456,
      height: 998,
      alt: "tbn교통방송 앱의 실시간 교통정보 화면. 지도 위에 제보가 표시되고 아래에 방송 재생 막대가 있다.",
      caption: "tbn교통방송 · App Store 공개 화면",
    },
    link: { href: "https://apps.apple.com/kr/app/id969867489", label: "App Store에서 보기" },
  },
  {
    id: "qr-session",
    tone: "id",
    title: "장병e음 앱의 모바일 신분증",
    context: "장병e음 모바일 신분증, iOS·Android, 2024.11 – 2025.11",
    background: "장병e음은 국방부의 장병용 앱입니다. 저는 회사 제품인 모바일 신분증 솔루션의 iOS 코드를 직접 만들어 이 앱에 통합했습니다.",
    summary: "신분증의 iOS 코드를 직접 만들어 통합하고, QR이 바뀌어도 신분 확인이 끊기지 않게 했습니다.",
    role:
      "신분증 발급과 재발급, 온라인·오프라인 확인, 앱 잠금을 iOS로 개발했습니다. QR이 바뀌면 진행 중이던 신분 확인이 끊기던 문제는 Android에서 발견해 원인을 찾고 고쳤습니다. 같은 구조를 iOS에 반영할 때는 AI 코딩 에이전트를 썼습니다.",
    together: "Android의 핵심 흐름은 다른 개발자가 만들었고, 저는 기능 단위로 보완했습니다.",
    home: {
      title: "국방부 앱의 모바일 신분증을 iOS로 만들었습니다",
      lead: "장병e음은 국방부의 장병용 앱입니다. 회사 제품인 모바일 신분증 솔루션의 iOS 코드를 직접 만들어 이 앱에 통합했습니다. 앱에서 신분증을 발급받고, 인터넷이 없는 곳에서도 QR로 신분을 확인할 수 있습니다.",
      hint: "이름을 써서 신분증을 발급받고, QR로 확인해 보세요.",
      note: "실제 앱을 본뜬 체험용 장면이고, 실제 신분 확인이 아닙니다. 쓴 이름은 이 브라우저에서만 쓰고, 탭을 닫으면 사라집니다.",
      role: "신분증의 QR은 30초마다 새것으로 바뀝니다. 그때 진행 중이던 신분 확인이 끊기는 문제를 Android에서 찾아, 신분을 한 번 확인할 때마다 연결을 따로 만드는 방식으로 고쳤습니다. 같은 구조를 iOS에 반영할 때는 AI 코딩 에이전트를 썼습니다. 온라인 확인, 앱 잠금, 신분증 무효화와 재발급도 개발했습니다.",
    },
    scene: {
      id: "qr-phone",
      note: "실제 앱을 본뜬 체험용 장면이고, 실제 신분 확인이 아닙니다.",
      notes: { pass: "확인하는 시간은 실제보다 줄였습니다. 휴대폰을 연결하는 QR은 실제로 작동합니다." },
    },
    plan: {
      note: "인터넷에 연결된 상태에서 신분을 확인하는 과정입니다. QR이 바뀌어도 확인이 끊기지 않게 고친 뒤의 구조입니다.",
      steps: [
        { name: "QR 보여 주기", detail: "30초마다 새 QR", ask: [1] },
        { name: "읽기를 기다림", detail: "상대가 QR을 읽을 때까지", ask: [2] },
        { name: "증명 제출", detail: "신분증의 증명을 보냄" },
        { name: "검증", detail: "제한 시간 15초", ask: [3] },
      ],
      parts: [
        { name: "신분증 앱", detail: "신분을 확인받을 QR을 보여 줍니다", from: 1, over: 1 },
        { name: "연결(WebSocket)", detail: "신분을 한 번 확인할 때마다 하나씩 만듭니다", from: 2, over: 3 },
      ],
      asks: [
        { question: "QR이 바뀌면 진행 중이던 확인은 어떻게 되나?", answer: "확인할 때마다 연결을 따로 만들어, 새 QR이 나와도 먼저 시작한 확인이 자기 연결에서 이어지게 했습니다." },
        { question: "여러 연결을 무엇으로 구분하나?", answer: "확인마다 붙는 고유 번호로 구분합니다. 이 번호를 받기 전에는 임시 번호로 시작하고, 받으면 바꿉니다." },
        { question: "끝나지 않은 연결은 언제 정리하나?", answer: "45초가 지나면 정리합니다. QR 하나가 유효한 30초에, 검증에 주는 15초를 더한 시간입니다." },
      ],
    },
    problem: "신분증 주인이 QR을 보여 주면, 상대가 그 QR을 읽어 신분을 확인합니다. QR은 30초마다 새것으로 바뀌는데, 확인하는 도중에 바뀌면 진행 중이던 확인이 끊겼습니다.",
    turn: "확인에 쓰는 연결(WebSocket)이 하나뿐이라, 새 QR이 나오면 그 연결을 차지하는 것이 원인이었습니다. 새 QR이 진행 중인 확인을 건드리지 않게, 확인할 때마다 연결을 따로 만들었습니다. 검증에는 제한 시간 15초를 두고, 끝나지 않은 연결은 45초가 지나면 정리하게 했습니다.",
    result:
      "QR이 바뀌어도 먼저 시작한 확인은 자기 연결에서 끝까지 이어집니다. 같은 구조를 iOS에도 반영했습니다.",
    more: {
      title: "모바일 신분증에서 맡은 다른 일",
      body: "디지털 신원(DID)과 디지털 증명서(VC)를 다루는 신분증 발급 모듈을 직접 만들어 Swift·SwiftUI 앱에 통합했습니다. 발급은 사진 등록부터 신분증 정보 등록까지 6단계로 진행됩니다.\n인터넷이 없을 때는 증명을 QR에 담아 보여 주고, 상대 기기가 서버에 묻지 않고 그 증명을 검사합니다. 원래 값을 드러내지 않고 맞는지만 확인하는 방식(영지식 증명)을 썼고, 암호 라이브러리는 외부 것을 썼습니다. 서버를 거치는 온라인 확인도 구현했습니다.\n앱 잠금과, 신분증을 무효로 만들거나 다시 발급받는 기능을 개발했습니다. 보안 SDK 2종을 통합하고 보안 취약점 점검에 대응했습니다.",
    },
    link: { href: "https://apps.apple.com/kr/app/id6744992032", label: "App Store에서 보기" },
  },
  {
    id: "cs-answer",
    tone: "ai",
    title: "FAQ에서 근거를 찾아 답하는 고객 문의 서버",
    context: "MyD 고객 문의 자동 답변, 개발 2026.06 – 2026.07, 운영 2026.10까지",
    background: "MyD 앱의 고객 문의에 FAQ를 근거로 답하는 사내 AI 서버입니다(RAG 방식). 이 서버를 맡아 실제 운영에 적용했습니다.",
    summary: "FAQ를 근거로 답하고, 근거가 기준보다 약하면 사람에게 넘기는 AI 답변 서버를 실제 운영에 적용했습니다.",
    role: "근거가 약하면 답하지 않고 운영자에게 넘긴다는 조건을 제가 정하고, 구현 결과를 검증했습니다. 구현은 AI 코딩 에이전트가 했습니다.",
    home: {
      title: "FAQ 근거가 약하면 AI가 답하지 않고 사람에게 넘기게 했습니다",
      lead: "회사 앱 MyD의 고객 문의에 FAQ를 근거로 답하는 사내 AI 서버를 맡아 실제 운영에 적용했습니다. 근거가 약하면 틀린 답이 나갈 수 있어, 그런 문의는 사람에게 넘긴다는 조건을 제가 정했습니다.",
      hint: "AI가 답할 기준 점수를 옮겨, 예시 질문 30개가 AI와 사람에게 어떻게 나뉘는지 보세요.",
      role: "답할 수 있는 문의에는 문의를 관리하는 도구(Jira)에 댓글로 답을 달고, 나머지는 사내 메신저(Slack)로 운영자에게 넘기게 했습니다. 구현은 AI 코딩 에이전트가 했고, 결과는 제가 검증했습니다.",
    },
    scene: {
      notes: {
        line: "질문과 점수, 기준은 예시입니다.",
        exam: "샘플 FAQ로 만든 질문으로 시험한 실제 기록입니다. 그림에 놓인 순서는 임의입니다.",
      },
    },
    plan: {
      note: "문의 하나가 처리되는 과정입니다.",
      steps: [
        { name: "문의 접수", detail: "MyD 고객 문의" },
        { name: "근거 찾기", detail: "FAQ에서 검색", ask: [1] },
        { name: "기준과 비교", detail: "근거가 충분한지 판단", ask: [2] },
        { name: "답변 또는 전달", detail: "둘 중 하나만", ask: [3] },
      ],
      parts: [
        { name: "답변 서버", detail: "문의를 받아 AI가 답할지 정하는 사내 서버입니다", from: 1, over: 3 },
        { name: "Jira 또는 Slack", detail: "답은 문의 관리 도구 Jira에 댓글로 달고, 넘길 문의는 메신저 Slack으로 운영자에게 보냅니다", from: 4, over: 1 },
      ],
      asks: [
        { question: "AI는 무엇을 근거로 답하나?", answer: "FAQ에서 문의에 맞는 내용을 찾고, 그 내용을 근거로 답을 씁니다." },
        { question: "답할지 넘길지는 어떻게 정하나?", answer: "근거 점수가 기준 이상이면 답하고, 기준보다 낮으면 넘깁니다. 기준을 낮추면 틀린 답이 나갈 수 있고, 높이면 답할 수 있는 문의까지 사람이 맡게 됩니다." },
        { question: "답하지 않은 문의는 누가 맡나?", answer: "Slack으로 전달받은 운영자가 이어받습니다." },
      ],
    },
    problem: "FAQ에서 찾은 근거가 약한데도 AI가 답하면, 고객이 틀린 답을 받을 수 있습니다. 답할 문의와 사람에게 넘길 문의를 나눠야 했습니다.",
    turn: "FAQ에서 찾은 근거에 점수를 매기고, 점수가 기준보다 낮으면 답하지 않고 운영자에게 넘기게 했습니다.",
    result: "운영하기 전에, 샘플 FAQ로 만든 시험 질문 30개로 확인했습니다. FAQ에 답이 있는 27개는 맞는 FAQ를 찾았고, 답이 없는 3개에는 답하지 않았습니다. 2026년 6~7월에 개발해 실제 운영에 적용했고, 2026년 10월까지 운영했습니다.",
  },
  {
    id: "myd-app",
    tone: "myd",
    title: "데이터를 제공하고 포인트를 받는 MyD 앱",
    context: "MyD, iOS, 2022.06 – 2026.10",
    background: "MyD는 데이터를 기업에 제공하고 포인트를 받는 앱입니다. 저는 2022년 6월부터 2026년 10월까지 iOS 기능 개발, 데이터·인증 연동, 심사·배포, 운영을 맡았습니다.",
    summary: "4년 4개월 동안 MyD의 iOS 기능 개발, 데이터·인증 연동, 심사·배포, 운영을 맡았습니다.",
    role:
      "데이터 거래를 개편할 때 핵심 화면 6개(메인, 조회, 제공 동의, 완료, 오류, 거래 가능 여부)를 만들고 서버 API와 연결했습니다. 쇼핑·건강검진·진료기록 데이터를 앱에 연결하는 기능도 개발했습니다. iOS 26.4에서 앱이 시작 화면에 멈춘 문제와 큰 공지 이미지가 앱을 종료시킨 문제는 제가 발견해 수정 코드를 직접 작성했습니다. 공지 이미지 문제의 원인은 AI 코딩 에이전트가 찾았습니다.",
    home: {
      title: "MyD 앱에서 데이터를 거래하는 화면을 만들었습니다",
      lead: "MyD는 데이터를 기업에 제공하고 포인트를 받는 앱입니다. 이 데이터 거래를 개편할 때 제공 동의와 완료 화면을 포함한 iOS 핵심 화면 6개를 만들고 서버와 연결했습니다.",
      hint: "데이터를 골라 기업에 제공해 보세요.",
      role: "iOS 26.4가 나온 뒤 앱이 시작 화면에서 멈췄습니다. 실기기 점검에서 발견해 수정 코드를 직접 작성했고, 고친 버전을 긴급 심사에 제출한 지 8시간 만에 배포했습니다. 쇼핑, 건강검진, 진료기록 데이터를 앱에 연결하는 기능도 개발했습니다. 2022년 6월 이후 팀에서 출시한 iOS 87개 버전의 심사 제출은 대부분 제가 했고, 배포와 운영도 맡았습니다.",
    },
    scene: {
      notes: {
        trade: "거래 순서만 줄여 옮긴 그림이고, 데이터 종류와 포인트 수는 예시입니다.",
        image: "653MB와 3MB는 이미지의 크기로 계산한 값입니다. 3MB는 화면 너비 393pt, 3배율 기기를 기준으로 했습니다.",
      },
    },
    problem: "아이폰의 운영체제(iOS)가 업데이트되면 실제 기기로 앱을 다시 점검합니다. iOS 26.4가 나온 뒤 이 점검에서 앱이 시작 화면에 멈추는 것을 발견했습니다.",
    turn:
      "앱은 켜질 때 인터넷 연결을 확인하고 나서 시작할 준비를 합니다. iOS 26.4에서는 연결을 알려 주는 첫 신호가 이 확인보다 늦게 왔습니다. 앱은 연결을 확인하지 못해 준비를 건너뛰었고, 신호가 온 뒤에도 다시 하지 않았습니다. 그래서 신호가 늦게 와도 시작할 수 있게, 신호가 온 뒤에 준비를 다시 실행하도록 고쳤습니다.",
    result:
      "연결 신호가 늦게 와도 앱이 시작 화면에서 멈추지 않고 열리게 됐습니다. 고친 버전은 긴급 심사에 제출한 지 8시간 만에 배포했습니다. 이 수정 뒤에 나타난 문제 두 가지도 이어진 두 버전에서 고쳤고, 네트워크 상황 6가지를 기준으로 확인했습니다.",
    more: {
      title: "이 앱에서 맡은 다른 일",
      body: "2022년 6월 이후 팀에서 iOS 87개 버전을 출시했고, 심사 제출은 대부분 제가 했습니다. 2026년 7~9월에는 iOS 앱을 사용한 횟수(세션)의 99.8%에서 앱이 갑자기 꺼지지 않았습니다(Crashlytics 기준).\nMyD는 Swift로 만든 앱이고, Flutter로 만든 화면도 섞여 있습니다. Flutter 화면을 보고 홈으로 돌아온 뒤 뒤로 가기로 화면을 밀면, 화면과 터치가 멈추는 문제가 있었습니다. 홈에는 돌아갈 화면이 없는데도 뒤로 가기를 받는 것이 원인이었습니다. 돌아갈 화면이 있을 때만 받게 고치고, 이 조건을 확인하는 자동 테스트 3개를 추가했습니다. 원인 분석과 수정 코드에는 AI 코딩 에이전트를 함께 썼습니다.\n앱을 배포할 때 쓰는 인증서 2개의 이름이 같아 앱 서명이 실패한 적이 있습니다. 이름 대신 인증서마다 다른 고유값으로 지정해 해결했습니다. 내부 테스트용 앱을 TestFlight에 올리는 일은 Fastlane과 GitLab CI로 구성했습니다.",
    },
    shot: {
      src: "/shots/myd-trade.webp",
      width: 432,
      height: 705,
      alt: "MyD 앱의 홈 화면. 참여할 데이터 거래 목록과 거래마다 받을 포인트가 보인다.",
      caption: "MyD · App Store 공개 화면",
    },
    link: { href: "https://apps.apple.com/kr/app/id1576612543", label: "App Store에서 보기" },
  },
  {
    id: "ios-26-4",
    tone: "myd",
    title: "iOS 26.4 업데이트 뒤 시작 화면에서 멈춘 앱",
    context: "MyD, iOS, 2026",
    background: "MyD는 데이터를 기업에 제공하고 포인트를 받는 앱입니다. 저는 2022년 6월부터 2026년 10월까지 iOS 기능 개발, 심사·배포, 운영을 맡았습니다.",
    summary: "OS 업데이트로 멈춘 앱을 실기기 점검에서 발견하고, 고친 버전을 긴급 심사에 제출한 지 8시간 만에 배포했습니다.",
    role: "문제를 발견해 수정 코드를 직접 작성했고, 긴급 심사 제출과 배포도 제가 했습니다.",
    scene: {
      note: "앱을 켜는 순서만 옮긴 시뮬레이션입니다. 시간 눈금은 실제 측정값이 아닙니다.",
    },
    shot: {
      src: "/shots/myd-trade.webp",
      width: 432,
      height: 705,
      alt: "MyD 앱의 홈 화면. 참여할 데이터 거래 목록과 거래마다 받을 포인트가 보인다.",
      caption: "MyD · App Store 공개 화면",
    },
    problem: "OS가 업데이트되면 실기기로 앱을 다시 점검합니다. iOS 26.4가 나온 뒤 이 점검에서 앱이 시작 화면(스플래시)에 멈추는 것을 발견했습니다.",
    turn:
      "원인은 네트워크 상태를 확인하는 시점이었습니다. iOS 26.4에서는 첫 NWPathMonitor callback이 스플래시의 SwiftUI .task보다 늦게 왔습니다. 그래서 앱은 연결을 확인하기 전에 초기화를 건너뛰었고, 신호가 온 뒤에도 다시 실행하지 않았습니다.",
    result:
      "첫 callback이 온 뒤에 다시 실행되도록 .task(id:)로 바꾸고, 긴급 심사에 제출한 지 8시간 만에 고친 버전을 배포했습니다. 뒤따른 회귀(iOS 18의 검정 화면, 로컬 서버 포트 충돌)는 3.3.18·3.3.19 버전에서 고쳤고, 네트워크 상황 6가지를 기준으로 확인했습니다.",
  },
  {
    id: "imageio",
    tone: "myd",
    title: "앱을 종료시킨 공지 이미지 한 장",
    context: "MyD, iOS, 2026",
    background: "MyD iOS 앱은 공지를 팝업 이미지로 보여 줍니다. 저는 이 앱의 iOS 기능 개발, 심사·배포, 운영을 맡았습니다.",
    summary: "크기가 너무 큰 공지 이미지 한 장 때문에 앱이 강제 종료되던 문제를, 화면에 맞춰 줄여 읽게 고쳤습니다.",
    role: "테스트하다가 문제를 발견했고, 수정 코드를 직접 작성했습니다. 원인은 AI 코딩 에이전트가 찾았습니다.",
    problem: "공지 팝업의 9432×17328px 이미지를 원본 크기로 디코딩하면 계산상 약 653MB가 되어, 앱이 강제 종료(SIGKILL)됐습니다.",
    turn: "이미지를 화면에 맞게 줄여서 디코딩하게 고쳤습니다. ImageIO 썸네일 다운샘플러로 긴 변을 화면 너비×배율 픽셀로 제한하고, 원본 캐시를 껐습니다.",
    result:
      "393pt·3배율 기기에서 계산상 642×1179, 약 3MB로 디코딩합니다. 정상·nil·손상 데이터 등 테스트 6개를 추가하고, 로딩 상태 갱신을 메인 액터로 고정했습니다.",
    note: "수정 뒤 메모리 사용량은 다시 재지 않았습니다. 위 숫자는 모두 계산값입니다.",
  },
  {
    id: "web-deploy",
    tone: "myd",
    title: "공개된 파일의 해시로 웹 배포 확인하기",
    context: "MyD 웹, 배포, 2026",
    background:
      "MyD 웹 프론트 3종(앱 WebView, 관리자 웹, 기업 고객용 웹)의 배포 방식을 다시 설계했습니다. 앱 업무와 병행한 일입니다.",
    summary: "예전에는 배포 작업이 끝나면 성공으로 봤습니다. 사용자가 받는 파일이 빌드한 파일과 같을 때만 성공으로 판정하게 바꿨습니다.",
    role: "에이전트에게 맡길 작업의 조건을 정하고 운영 배포를 실행했으며, 실제 배포 결과를 대조해 확인했습니다. 분석과 구현은 대부분 AI 코딩 에이전트가 했습니다.",
    scene: {
      note: "두 파일과 200 응답은 예시입니다. SHA-256은 지금 이 브라우저가 실제로 계산합니다.",
    },
    problem: "기존 배포는 파일을 서버로 보낸 Job이 끝나면 성공으로 처리했습니다. 사용자가 실제로 받는 파일은 확인하지 않았습니다.",
    turn:
      "HTTP 200은 CDN 캐시나 SPA 대체 응답에서도 나오기 때문에 성공 기준으로 쓸 수 없었습니다. 그래서 공개 URL의 HTML·JS·CSS SHA-256이 빌드 산출물과 같을 때만 성공으로 판정하게 바꿨습니다. 운영 배포는 검증한 커밋에 고정하고 수동 실행만 허용합니다.",
    result:
      "개발 배포 Job 3개에서 수동 배포가 성공했고, 서버 파일 해시와 공개 HTML·진입 JS/CSS를 산출물 목록(manifest)과 대조했습니다. 운영은 검증 전용 실행 3회가 성공한 뒤 GitLab으로 옮기면서 적용했습니다.",
  },
  {
    id: "tbn-force-update",
    tone: "tbn",
    title: "버전 조회가 실패해도 앱이 열리게 설계한 강제 업데이트",
    context: "tbn교통방송, React Native, 2026",
    background: "tbn교통방송 앱을 2026년 5월 28일 정식 출시한 뒤에 더한 기능입니다. 저는 이 앱을 함께 만든 주력 개발자였습니다.",
    summary: "오래된 버전에만 업데이트를 요구하는 기능입니다. 버전 조회가 실패했을 때 모든 사람이 막히지 않도록, 그때는 앱을 그대로 여는 방식을 설계했습니다.",
    role: "실패했을 때의 처리 방식과 권한 요청 순서는 제가 설계했고, 코드는 AI 코딩 에이전트로 작성했습니다.",
    scene: {
      key: "주황색 사람은 최소 버전보다 낮은 앱을 쓰는 사람입니다. 위쪽 표시는 조회가 성공했는지 보여 주고, 오른쪽 방은 앱입니다.",
      note: "판정 규칙을 옮긴 시뮬레이션입니다. 사람 수는 예시입니다.",
    },
    shot: {
      src: "/shots/tbn-traffic.webp",
      width: 456,
      height: 998,
      alt: "tbn교통방송 앱의 실시간 교통정보 화면. 지도 위에 제보가 표시되고 아래에 방송 재생 막대가 있다.",
      caption: "tbn교통방송 · App Store 공개 화면",
    },
    problem: "앱이 시작할 때 Firebase Remote Config에서 최소 버전을 조회해 현재 버전과 비교합니다. 이 조회가 실패할 때도 앱을 막으면, 조회 장애 하나로 이 기능이 들어간 버전의 앱이 모두 막힙니다.",
    turn:
      "'조회 실패'와 '업데이트 필요'를 서로 다른 상태로 나눴습니다. 조회(시간 제한 3초)가 실패하면 앱에 들어가게 하고(fail-open) 다음 실행에서 다시 확인합니다. 마지막 정책을 캐시하는 방식은 캐시 수명과 풀린 차단까지 다뤄야 해서 1차 범위에서 뺐습니다. 권한 요청은 판정 뒤로 옮겼습니다. iOS에서는 권한 요청을 한 번만 띄울 수 있어서, 스토어로 떠날 사용자에게 먼저 띄우지 않으려고 정한 순서입니다.",
    result:
      "2026년 6월에 서버를 고치지 않고 앱과 Remote Config만으로 추가해 iOS 2.1.1·Android 4.1.1부터 적용했습니다. 최소 버전보다 낮다고 확인될 때만 진입을 막고 스토어로 보내며, 판정 로직은 단위 테스트로 고정했습니다.",
    note: "조회가 실패해도 앱이 막히지 않는 것은 설계 의도이고, 실제 조회 실패 횟수는 재지 않았습니다. 5월 28일 출시본에는 이 기능이 없어 업데이트를 강제할 수 없습니다.",
  },
  {
    id: "ios-sdk",
    title: "고객사 앱에 넣는 iOS SDK 배포 형태",
    context: "B2B 데이터 수집 SDK, iOS, 2026",
    background:
      "공공기관 데이터를 고객사 앱으로 연결하는 B2B SDK입니다.",
    summary: "고객사 앱에 넣을 SDK를 어떤 형태로 전달할지 정하고 샘플 앱으로 확인했습니다. SDK는 고객사에 전달하기 전에 중단됐습니다.",
    role: "설계와 검증을 맡아 배포 형태를 정하고 샘플 앱으로 결과물을 확인했습니다. 구현은 주로 AI 코딩 에이전트가 했습니다.",
    problem:
      "고객사 앱에 넣을 iOS SDK를 어떤 형태로 배포할지 정해야 했습니다.",
    turn:
      "Swift SDK 앞에 Objective-C facade를 두고, Swift Package와 XCFramework(기기·시뮬레이터)로 배포하는 형태로 정했습니다. 결과물에는 checksum과 privacy manifest가 들어갑니다.",
    result: "샘플 앱 3개가 같은 RC 결과물을 받아 동작하는지 검증했습니다. SDK는 Android 1.0.0과 iOS RC 단계에서 공급 계약이 무산되어, 고객사에 전달하기 전에 중단됐습니다.",
  },
  {
    id: "ci-disk",
    title: "디스크가 가득 차 빌드가 멈춘 CI 서버",
    context: "사내 CI, 인프라, 2026",
    background:
      "프로젝트 30여 개가 있는 사내 GitLab의 CI 서버입니다. 저는 앱 업무와 병행해 사내 인프라와 CI/CD를 맡았습니다.",
    summary: "사내 빌드 서버의 디스크가 가득 차 빌드가 멈췄습니다. 쓰이지 않는 볼륨과 이미지만 지워 사용률을 100%에서 43%로 낮추고, 쓰이지 않는 볼륨은 5분마다 확인해 자동으로 지우게 했습니다.",
    role: "지우면 안 되는 것을 정하고, 정리 방식을 실제 서버에 적용한 뒤 디스크 사용률로 결과를 확인했습니다. 분석과 구현은 대부분 AI 코딩 에이전트가 했습니다.",
    problem: "CI 서버의 디스크 사용률이 100%가 되어 빌드가 멈췄습니다.",
    turn:
      "원인은 어떤 작업도 참조하지 않는 CI 볼륨과 태그 없는 이미지가 쌓인 것이었습니다. 지우지 않을 것(공유 캐시, Runner 설정, 컨테이너가 참조하는 볼륨, 태그·참조 이미지)을 정하고, 참조되지 않는 것만 정리했습니다.",
    result:
      "디스크 사용률이 100%에서 43%가 됐습니다. 재발을 막으려고 5분마다 도는 자동 정리기를 붙였습니다. 사용률이 높아질수록 볼륨 보존 시간을 줄이고(평상시 72시간, 75%에서 24시간, 90%에서 6시간 이상 쓰지 않은 볼륨), 한 번에 지우는 볼륨 수에 상한을 뒀습니다.",
  },
  {
    id: "smallnext",
    title: "플래너의 LLM 생성·검사 시간 줄이기",
    context: "smallnext, 개인 프로젝트, 2026",
    background:
      "큰 목표를 지금 할 수 있는 작은 다음 행동으로 바꾸는 플래너입니다(SwiftUI + Rust API, 개발 중·미출시).",
    summary: "큰 목표를 작은 행동으로 나눠 주는 플래너입니다. AI가 답을 만들고 검사하는 시간의 중앙값을 50.7초에서 42.1초로 줄였습니다(로컬에서 순서를 바꿔 4쌍 측정).",
    role: "설계는 제가 했고, 구현은 AI 코딩 에이전트가 했습니다.",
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
    title: "다른 프로젝트의 서버에 붙고도 성공으로 끝나던 실행 도구",
    context: "Runstir, 개인 오픈소스, 2026",
    background:
      "앱 개발 환경 준비와 실행을 줄여 주는 Swift 오픈소스 도구입니다. React Native 표본 앱만 검증한 alpha 단계입니다.",
    summary: "앱이 다른 프로젝트의 서버에 잘못 붙어도 실행 도구가 성공이라고 알리던 문제를, 이 프로젝트의 서버인지까지 확인하게 고쳤습니다.",
    role: "제가 만드는 개인 오픈소스입니다. 목표와 범위, 주요 결정, 결과 검증은 제가 했고, 구현은 주로 AI 코딩 에이전트가 했습니다.",
    problem:
      "앱이 다른 프로젝트의 개발 서버(Metro)에 붙어 오류 화면이 떴는데도, 도구는 성공(exit 0)으로 끝났습니다.",
    turn:
      "기존 판정은 서버가 켜져 있는지만 봤습니다. 모든 프로젝트의 서버가 같은 답을 주기 때문에 구분할 수 없었습니다. 서버 응답 헤더에 있는 프로젝트 경로를 읽어 이 프로젝트의 서버인지 판정하게 했습니다. 띄운 프로세스 번호를 기록하는 방식도 검토했지만, 번호가 맞지 않게 될 수 있고 손으로 띄운 서버를 다룰 수 없어 쓰지 않았습니다.",
    result:
      "서버의 상태를 다섯 가지로 나눠 판정하고, 이 판정을 확인하는 테스트도 추가했습니다. 대신 종료 명령은 이 프로젝트의 서버라면 손으로 띄운 것도 함께 끕니다.",
    link: { href: "https://github.com/minjunkim-labs/mobile-runtime", label: "저장소 보기" },
  },
  {
    id: "repo-office",
    title: "이슈를 리뷰까지 마친 PR로 만드는 에이전트 작업",
    context: "repo-office, 개인 프로젝트, 2026",
    background: "AI 코딩 에이전트에게 맡기는 작업을 단계로 나눠 돌린 개인 실험입니다. 저장소는 공개이고 2026년 11월에 보관했습니다.",
    summary: "AI 코딩 에이전트에게 맡긴 일을 설계, 승인, 구현, 검사, 리뷰로 나눠 돌린 실험입니다. 2026년 11월 16일에 확인했을 때, 14일부터 연 PR 23개 중 20개를 사람이 병합한 상태였습니다.",
    role: "설계와 기준은 제가 정했고, 구현은 AI 코딩 에이전트가 했습니다.",
    problem: "에이전트에게 일을 맡길 때 설계 승인, 리뷰, 병합을 누가 언제 할지 정해 둘 필요가 있었습니다.",
    turn:
      "엔진이 일을 설계, 승인, 구현, 검사, PR, 리뷰 순서로 진행하고, 설계·구현·리뷰 때마다 Claude Code 작업자를 띄웠다가 닫았습니다. 승인할 때 설계 문서의 해시(내용이 바뀌면 달라지는 값, sha256)를 기록해, 승인 뒤 설계가 바뀌면 다시 승인을 받게 했습니다. 리뷰는 구현과 다른 세션이 했습니다. 처음에는 설계 승인과 병합을 모두 사람이 했습니다. 11월 19일부터 간단히 되돌릴 수 있는 설계는 엔진이 승인하고, 간단히 되돌릴 수 있는 PR은 리뷰와 자동 검사를 통과하면 엔진이 병합 대기열에 넣게 바꿨습니다. 되돌리기 어려운 설계와 PR은 그대로 사람이 승인하고 병합하게 뒀습니다.",
    result:
      "실제 저장소 3곳에 연결해 돌렸습니다. 규칙을 바꾸기 전인 2026년 11월 16일에 확인했을 때, 14일부터 연 PR 23개 중 20개를 사람이 병합했고 3개는 열려 있었습니다. 같은 날 단위 테스트는 84개 중 83개가 통과했고, 1개는 건너뛰었습니다.",
    note: "PR 품질, 재작업 비율, 과제당 시간은 아직 재지 않았습니다.",
    link: { href: "https://github.com/minjunkim-labs/repo-office", label: "저장소 보기" },
  },
  {
    id: "queue-lab",
    title: "LLM 호출 작업 큐를 일부러 깨뜨려 본 기록",
    context: "queue-lab, 개인 프로젝트, 2026",
    background: "LLM 호출처럼 느린 작업을 큐로 처리하는 개인 프로젝트입니다. 단계마다 만들고 일부러 깨뜨려 결과를 재는 방식으로 진행합니다. 저장소는 비공개입니다.",
    summary: "AI 호출처럼 느린 작업을 줄 세워 처리하는 큐를 만들었습니다. 작업을 처리하는 워커를 다섯 번 강제로 꺼도, 접수한 작업 1,000개를 하나도 잃지 않았습니다(모의 LLM, 컴퓨터 한 대).",
    role: "범위·목표와 주요 선택은 제가 정하고 검토·병합했습니다. 설계안 작성·구현·측정은 AI 코딩 에이전트가 했습니다.",
    scene: {
      key: "맨 위가 대기열, 가운데가 워커, 그 아래가 완료, 오른쪽 맨 아래가 실패 큐입니다. 두 색인 작업은 한 번이라도 끊겼던 작업입니다. 큰 보드에서는 워커 상자를 눌러도 꺼집니다.",
      note: "화면은 시뮬레이션입니다. 글의 수치는 모의 LLM으로 컴퓨터 한 대에서 쟀습니다(초당 작업 5개, 아래 그래프는 최대 5.5개).",
    },
    problem:
      "LLM 호출처럼 오래 걸리는 작업(mock 기준 중앙값 8초, p95 30초)을 요청 안에서 기다리면, 접수 응답이 그 지연과 같아집니다. 5 jobs/s에서 동기 처리의 접수 응답 p95는 26.9~31.9초였습니다.",
    turn:
      "접수 API는 작업을 Redis Streams에 넣고 바로 응답하고, 처리는 워커가 따로 하게 나눴습니다. 그다음 단계마다 일부러 깨뜨렸습니다. Idempotency-Key 50개로 같은 요청을 여러 번씩 동시에 보내자, 확인과 저장을 따로 하던 코드에서는 41~48개 키에서 작업이 중복으로 만들어졌습니다. 두 동작을 Lua 스크립트 하나로 묶은 뒤에는 중복이 0이 됐습니다. 워커를 kill -9로 죽이면 처음 설정(전달 횟수 제한 3)은 정상 작업의 2.6~4.1%를 실패 큐로 보냈습니다. 제한만 10으로 바꿔 같은 시나리오를 다섯 번 다시 쟀을 때는 정상 작업이 모두 끝났습니다. 코드의 기본값은 3 그대로입니다.",
    result:
      "접수 응답 p95는 0.97~1.16ms입니다(5분 5회). 워커 kill 5회(작업 1,000개)에서 접수한 작업 유실은 0이었고, Redis를 kill -9한 뒤 100만 개 데이터에서 처리를 다시 시작하기까지 최대 3.25초였습니다. Redis Streams·RabbitMQ·Postgres를 같은 시나리오로 비교했더니 이 부하에서는 셋 모두 목표를 만족해, Redis 유지를 제안했습니다(시나리오당 1~3회).",
    note: "LLM은 mock이고 모두 컴퓨터 한 대에서 쟀습니다(5 jobs/s, 위 그래프는 최대 5.5 jobs/s). 전원 손실은 재지 않았습니다.",
    loads: {
      title: "작업이 얼마나 몰리면 2초 넘게 기다릴까",
      body: [
        "작업이 몰리면 줄이 길어져, 처리를 시작하기까지 더 오래 기다립니다. 어디까지 괜찮은지 알아보려고, 들어오는 작업을 워커가 처리할 수 있는 최대치의 25%에서 95%까지 일곱 가지로 나눠 작업량마다 다섯 번씩 쟀습니다. 목표는 작업 100개 중 95개가 2초 안에 처리를 시작하는 것입니다. 실제 AI는 부르지 않고, 늦게 오는 응답을 흉내 낸 모의 LLM을 썼습니다.",
        "최대치의 85%(초당 4.92개)까지는 다섯 번 모두 목표를 지켰습니다. 90%에서는 두 번만 지켰고, 95%에서는 한 번도 지키지 못했습니다.",
        "2초라는 목표는 제가 정했고, 작업량별로 나눠 재는 것은 AI와 상의해 정했습니다. 측정은 AI 코딩 에이전트가 했습니다.",
      ],
      finding: "작업량 85%까지는 잴 때마다 목표를 지켰습니다",
      caption: "점 하나가 한 번 잰 값입니다. 작업 100개 중 95개는 이 시간 안에 처리를 시작했습니다.",
      keys: { kept: "2초 안에 든 측정", over: "2초를 넘긴 측정", goal: "목표 2초" },
      columns: { load: "작업량", wait: "기다린 시간", kept: "지킨 횟수" },
      goal: 2,
      max: 12,
      ticks: [0, 2, 6, 12],
      // From the measurement records of queue-lab, in the order they were taken.
      rows: [
        { load: 25, waits: [0.001, 0.001, 0.001, 0.001, 0.001] },
        { load: 50, waits: [0.001, 0.001, 0.001, 0.001, 0.001] },
        { load: 75, waits: [0.001, 0.001, 0.001, 0.026, 0.342] },
        { load: 80, waits: [0.002, 0.106, 0.001, 1.154, 0.001] },
        { load: 85, waits: [0.71, 0.409, 0.971, 0.336, 0.648] },
        { load: 90, waits: [1.916, 0.526, 3.408, 2.052, 4.682] },
        { load: 95, waits: [11.436, 2.09, 6.439, 10.879, 3.627] },
      ],
      note: "컴퓨터 한 대에서 여러 작업량을 동시에 돌려 한 번에 15분씩 쟀고, 처음 5분은 뺐습니다. 작업은 무작위 간격으로 보냈고, 최대치(100%)는 직접 잰 값이 아니라 계산한 값입니다. 85%만 따로 한 번 다시 재니 1.34초로, 목표 안이지만 위의 다섯 값보다 길었습니다.",
    },
  },
  {
    id: "sdk-flaky",
    title: "2,400번 중 15번만 실패하던 테스트",
    context: "B2B 데이터 수집 SDK, Android, 2026",
    background:
      "고객사 앱에 넣으려고 만들던 B2B 데이터 수집 SDK에서 Android 테스트가 가끔 실패했습니다.",
    summary: "가끔 실패하던 테스트의 원인을 AI 코딩 에이전트가 찾아 고쳤습니다. 저는 같은 2,400번을 다시 돌려 한 번도 실패하지 않는 것을 확인했습니다.",
    role: "고친 결과를 검증했습니다. 같은 2,400번에서 실패가 없는지, 테스트 묶음이 25회 연속 통과하는지, 수정을 되돌리면 새 검사가 매번 실패하는지 확인했습니다. 원인을 찾고 고친 것은 AI 코딩 에이전트입니다.",
    scene: {
      note: "테스트를 여기서 돌리지는 않습니다. Android 테스트에서 잰 횟수를 다시 보여 주고, 실패한 자리는 임의로 뽑습니다. SDK는 고객사 전달 전에 중단됐습니다.",
    },
    problem:
      "세션 종료 기록(telemetry) 테스트가 2,400세션 중 15건(0.63%)에서 간헐적으로 실패했습니다.",
    turn:
      "원인은 제품 코드의 실행 순서 경합이었습니다. 잠금 안에서 종료 이벤트를 먼저 내보내고, 잠금이 풀린 뒤에 audit 기록을 남기고 있었습니다. 세션마다 audit 기록이 끝날 때까지 종료 이벤트 발행을 붙잡도록 고쳤습니다.",
    result:
      "2,400건에서 실패가 0건이 됐고, Android 테스트 묶음이 25회 연속 통과했습니다. 수정을 되돌리면 새 검사가 매번 실패합니다.",
    note: "수정한 것은 Android(Kotlin)뿐이고, 테스트에서 잰 결과입니다. SDK는 고객사 전달 전에 중단됐습니다.",
  },
];
