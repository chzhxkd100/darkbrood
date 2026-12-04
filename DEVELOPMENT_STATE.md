# 🤖 Project Development State & AI Hand-off Context
*이 문서는 개발 현황과 아키텍처를 하나의 파일로 요약하여, 다음 세션의 AI 어시스턴트가 프로젝트 상태를 즉시 파악하고 이어서 작업할 수 있도록 돕는 핸드오프(Hand-off) 문서입니다.*

> [!IMPORTANT]
> **AI 어시스턴트 지침 (AI Assistant Guidelines)**
> 1. 이 문서는 현재 프로젝트 구조의 핵심 정보원(Single Source of Truth)입니다. 새로운 작업을 시작하기 전에 반드시 이 문서 전체를 읽고 숙지하십시오.
> 2. **기능을 추가, 변경 또는 삭제하는 작업을 완료한 후에는 반드시 이 `DEVELOPMENT_STATE.md` 문서도 최신 구현 상태에 맞게 업데이트해야 합니다.** 새로운 경로(Route), EJS 템플릿, DB 스키마, 특이 사항 등을 정확히 반영해 다음 세션의 AI 및 개발자에게 전달하십시오.
> 3. **자가 검증 배포 및 능동적 검증 (Self-Verifying Work & Proactive Testing)**:
>    - 빌드나 배포 이슈를 수정할 때는 사용자가 수동으로 진행 상황을 확인하도록 요구하지 마십시오. **AI 스스로 API 폴링용 일회성 스크립트(Node.js 등)를 작성하여 실행하거나, 브라우저 대리인 도구(Browser Subagent)를 띄워 GitHub Actions 페이지의 실시간 로그를 끝까지 모니터링하여 성공/실패 결과를 스스로 분석하고 조치해야 합니다.**
>    - API 호출 제한(Rate Limit) 등 장벽이 발생하면 즉시 브라우저 컨트롤 도구를 이용해 웹페이지의 렌더링된 텍스트 및 로그를 스크래핑 및 시각적으로 확인해 대응 방식을 끊임없이 업데이트해야 합니다.
> 4. **점진적 깃 커밋/푸시 및 배포 검증 (Incremental Commits & Continuous Integration)**:
>    - 논리적 단위의 기능 개발이나 오류 수정이 완료될 때마다 즉시 **Git 커밋 후 원격(origin main)으로 푸시하여 CI/CD 배포 파이프라인을 작동시키고 무중단 서비스에 정상 배포되는 것까지 직접 단계별로 확인**해야 합니다. 한 번에 너무 방대한 변경 사항을 모아서 푸시하는 것을 지양하십시오.

---

## 1. 프로젝트 개요 (Overview)
- **프로젝트 명**: DarkBrood Abyss (어둠과 고독의 심연)
- **디자인 테마**: Vista/Aero 스타일의 다크 글래스모피즘 (Glassmorphism), 네온 레드 및 보라색 그라데이션 광원 적용.
- **주요 스택**: Node.js, Express, EJS (템플릿 엔진), Google Cloud Platform (Firestore, GCS), Firebase Hosting.

---

## 2. 데이터베이스 & 파일 저장소 이중화 (Local vs GCP Prod)
이 프로젝트는 GCP 인프라 없이도 로컬에서 즉시 실행이 가능하도록 모킹(Mocking)되어 있습니다. `src/db.js`와 `src/storage.js`가 이 처리를 담당합니다.

| 구분 | 로컬 개발 환경 (`NODE_ENV` != 'production') | GCP 프로덕션 환경 (`NODE_ENV` == 'production') |
| :--- | :--- | :--- |
| **데이터베이스** | `db.json` 로컬 파일에 CRUD 데이터 저장 (Firestore 문법 모킹) | GCP Native Firestore (`databaseId: 'darkbrood-db'`) |
| **이미지/스토리지** | `public/uploads/` 폴더에 로컬 파일 저장 | Google Cloud Storage (GCS) 버킷 (`allUsers` 일반 공개) |

---

## 3. 핵심 기능별 경로 및 아키텍처

### 1) 신전 (Notice & Intro - `/`)
- **설명**: 메인 대시보드로, 데이터베이스의 `posts` 컬렉션 중 `type: 'notice'` 필터링 공지사항을 노출하고 관리자 인트로 메시지를 출력합니다. 최근 안내 사항은 최신순 5개 노출 제한이 적용됩니다.
- **템플릿**: `views/index.ejs`, `views/notice.ejs`

### 2) 사념 (Diary - `/diary`)
- **설명**: 회원가입 및 로그인한 운영자(유저)가 글을 게시하는 블로그 형태의 개인 다이어리 게시판입니다. 
- **인증 경로**: `/login`, `/signup`, `/logout` (EJS: `views/user_login.ejs`)
- **템플릿**: `views/diary.ejs`

### 3) 심연 (Community - `/community`)
- **설명**: 로그인 유저 혹은 완전 익명 사용자가 자유롭게 이미지를 첨부하고 낙서를 하는 게시판입니다.
- **주요 기믹**:
  - **Multer 청크 업로드**: `/upload/chunk`, `/upload/complete` 경로를 통해 대용량 파일을 청크 단위로 나누어 업로드하고 서버 측에서 병합.
  - **EJS 템플릿**: `views/community.ejs` 및 댓글용 `views/partials/comments.ejs`.
  - **이미지 확장 기믹**: 4chan 스타일의 본문 이미지 인라인 토글(클릭 시 확대), 다중 이미지 슬라이드 뷰어(Lightbox Carousel).

### 4) 유저 프로필 (`/profile`, `/profile/:id`)
- **설명**: 가입된 유저의 프로필 사진(아바타), 한 줄 소개(Bio) 수정 기능 및 유저가 작성한 게시글 모아보기 페이징 기능을 제공합니다.
- **템플릿**: `views/profile.ejs`

### 5) 심연의 메아리 (Real-time Chat)
실시간 채팅은 주기적인 폴링(Cursor-based polling) 구조 및 역무한 스크롤(Reverse Infinite Scroll) 페이징을 결합하여 지원하며, 사이드바 위젯과 독립형/OBS 브라우저 소스 전용 화면으로 이원화되어 있습니다.

- **백엔드 경로**:
  - `GET /chat/messages`: 최신 20개 메시지를 불러오거나, `?since={timestamp}` 파라미터 전달 시 그 이후의 신규 메시지를, `?before={timestamp}` 파라미터 전달 시 그 이전의 이전 메시지들(최대 20개)을 DB에서 직접 조회해 오름차순으로 정렬하여 반환합니다.
  - `POST /chat/send`: 메시지 전송. (기존의 24시간 후 자동 파기 제한이 해제되어 모든 채팅 기록이 영구 보존됩니다).
- **사이드바 위젯 UI (`views/header.ejs` & `public/js/global.js`)**:
  - 웹사이트의 좌측 사이드바에 내장되어 있으며, 비활성 탭 상태(`document.hidden`)이거나 3분간 입력이 없는 경우(Idle) 데이터베이스 비용 절감을 위해 폴링이 자동 일시 중지됩니다.
  - 채팅창의 스크롤바가 맨 위(`scrollTop === 0`)에 도달하면 `loadMoreChatMessages` 함수가 격발되어 이전 대화 기록을 fetch해 역무한 스크롤(Reverse Infinite Scroll) 방식으로 마운트하고, 스크롤 포인터가 튀지 않도록 유지합니다.
  - 제목 옆에 독립형 채팅방 바로가기 링크(`↗`)를 제공합니다.
- **독립형 및 OBS 오버레이 (`GET /chat` & `views/chat.ejs`)**:
  - **독립형 화면 (`/chat`)**: 사이드바를 통하지 않고 모바일이나 듀얼 모니터에서 별도로 띄워 채팅을 하거나 모니터링할 수 있는 심플한 채팅방 뷰.
  - **OBS 오버레이 (`/chat?overlay=true`)**: OBS Studio 등 방송 프로그램의 "브라우저 소스"에 최적화된 오버레이 뷰.
    - 입력 폼과 제목 표시줄, 타임스탬프가 숨겨지고, 배경이 완전히 투명(`background: transparent`)해집니다.
    - 채팅 형식은 불필요한 레이아웃 없이 **`닉네임: 채팅내용`** 형태로만 아주 단순하게 출력됩니다.
    - 대기실의 "심연과 동기화 중..." 또는 "침묵만이 흐르는..." 등의 플레이스홀더 텍스트를 제거하여 채팅이 없는 공백 상태에서는 화면이 100% 투명한 공백을 유지하도록 처리되었습니다.
    - 게임 및 방송 화면 위에서도 잘 보이도록 텍스트에 검은색 외곽선 효과(`text-shadow`)가 강하게 적용되어 있습니다.
    - **중요**: OBS의 백그라운드 렌더러 특성상 포커스가 맞추어지지 않아도 실시간으로 채팅이 계속 업데이트되어야 하므로, 오버레이 모드에서는 탭 비활성화 감지(`document.hidden`) 및 Idle 타임아웃 감지 로직을 우회하여 무중단 실시간 폴링이 보장됩니다.

### 6) 실시간 게시글 및 댓글 업데이트 (Real-time Posts & Comments)
수동으로 새로고침하지 않아도 최신 게시물과 댓글이 동적으로 렌더링되며, 스마트 비용 절감형 폴링으로 동작합니다.
- **백엔드 경로**:
  - `GET /posts/updates`: `type` (게시판 종류), `since` (최신 글 시간), `postIds` (현재 화면의 글 목록), `commentsSince` (최신 댓글 시간) 파라미터를 받아 신규 데이터 반환. 세션에 기반해 각 항목의 `canDelete` 권한 미리 계산.
- **프론트엔드 엔진 (`public/js/global.js` & `window.renderPostItem`)**:
  - `global.js`에서 10초 간격으로 `/posts/updates` 호출 (액티브 10초, 백그라운드 30초, Idle 20초).
  - 신규 게시물은 각 EJS 템플릿(광장, 다이어리) 하단에 선언 및 등록된 `window.renderPostItem` 헬퍼 함수를 이용해 동적으로 DOM 조립 및 prepend 처리.
  - 신규 댓글/대댓글은 global.js 단에서 DOM 관계(일반 댓글은 `.comments-list` 맨 뒤, 대댓글은 `#reply-form-parentId` 바로 위)를 파악해 동적 append 처리.

---

### 7) BGM 무작위 순회 재생 및 추천/비추천(점수) 투표
- `public/js/global.js`에서 최초 곡을 무작위로 선택하고, 다음 버튼과 곡 종료 시 아직 선택되지 않은 곡만 무작위로 재생합니다. 저장된 현재 곡이 있으면 이어 듣습니다.
- 한 순회가 끝나면 기록을 초기화합니다. 곡이 두 개 이상이면 순회 경계에서 직전 곡이 연속 재생되지 않습니다.
- 재생 기록은 `localStorage`의 `darkbrood_bgm_played_track_ids`에 저장되어 새로고침 후에도 유지됩니다. 수동 선택 및 업로드 후 재생한 곡도 기록에 포함됩니다.
- 이전 버튼은 현재 페이지 세션의 실제 재생 이력을 따릅니다. 이전 곡을 다시 들어도 다음 버튼은 아직 재생하지 않은 곡을 선택합니다.
- **플레이리스트 추천/비추천 점수 투표 (`src/bgmVotes.js`, `POST /api/bgm/vote/:id`, `views/playlist.ejs`)**:
  - 각 `bgm_tracks` 문서에 `votes: { [voterKey]: 1 | -1 }` 맵과 분리 집계된 `upvotes`, `downvotes`(및 합산 `score`)를 저장합니다. 투표자 키는 로그인 유저(`user_<id>`), 관리자(`admin`), 익명 세션(`anon_<anonId>`)으로 구분됩니다.
  - 플레이리스트 테이블에 `점수` 항목을 표시하고 👍(호버 `+1`) / 👎(호버 `-1`) 각 버튼에 추천 수와 비추천 수를 분리해 노출합니다. 같은 버튼을 다시 누르면 투표가 취소되며, 반대 버튼을 누르면 전환됩니다.
- 검증: `node --test tests/bgm-playback.test.cjs tests/bgm-voting.test.cjs` (재생 8개 + 투표 4개 테스트).

### 8) 게시글 본문 렌더링·미디어 임베드 정렬 정책
- **링크/임베드 포매터 대상 제한 및 중복 방지 (`public/js/global.js`)**: `window.reinitPageContents(root)`는 순수 텍스트 영역(`.post-text-content`, `.comment-text`, `.chat-msg-content`, `.notice-brief-content`)만 대상으로 하며, 이미 `data-formatted="true"`이거나 `a`/`iframe`/`video`/`.media-embed-block`을 포함한 요소는 재치환하지 않습니다. PJAX 페이지 전환 시에는 `#mainContent` 범위만 재초기화하고, 사이드바 활성 메뉴 갱신도 `#navigationMenu .nav-categories a`로 제한해 심연의 메아리(`.chat-widget`) 채팅 링크가 이중 포맷되거나 `nav-inactive` 클래스를 받는 현상을 방지합니다.
- **본문 첫 줄 들여쓰기 방지 (`views/community.ejs`, `views/diary.ejs`, `views/notice.ejs`)**: `.post-text-content`는 `white-space: pre-wrap`을 사용하므로 EJS/동적 렌더링 시 `<div class="post-text-content"><%= post.content %></div>` 형태로 태그 내부 앞뒤 줄바꿈·공백 없이 출력합니다.
- **사진 + 유튜브/미디어 임베드 정렬 (`public/css/global.css`, `public/js/global.js`)**: 본문에 미디어 임베드(`.media-embed-block`, `.youtube-embed`, `.embedded-image`, `.embedded-video`)가 포함된 경우 `.post-body`에 `.has-embed`(및 CSS `:has()`)가 적용되어 썸네일 축소 상태에서도 세로 스택(`flex-direction: column`)으로 정렬되며, 16:9 비율(`aspect-ratio: 16 / 9`)과 인접 줄바꿈 흡수 처리로 불필요한 빈 줄과 문단 분리 현상을 방지합니다.
- **PJAX 글쓰기 폼 초기화**: `diary.ejs`, `community.ejs`, `notice.ejs`의 업로드/붙여넣기 초기화 스크립트는 `document.readyState`를 확인해 최초 로드와 PJAX 이동 모두에서 정상 바인딩됩니다.
- **검증**: `node --test tests/post-rendering.test.cjs` (4개 테스트).

## 4. 고유 아키텍처 특이사항 (AI 필수 참고)

1. **커스텀 쿠키 세션 서명 모듈 (`src/app.js`)**
   - Firebase Hosting 프록시 레이어가 표준 세션 서명 쿠키(`__session.sig`)를 임의로 드롭하는 특성이 있습니다. 이를 방지하기 위해 **HMAC-SHA256 암호화 기반으로 세션 정보를 하나의 `__session` 쿠키에 병합 서명**하는 직접 구현된 미들웨어가 돌고 있습니다. 세션 라이브러리를 절대 교체하지 마십시오.
2. **GCP Firestore 인스턴스 (`src/db.js`)**
   - 프로동작 시 기본 `(default)` DB가 아닌 별도로 생성된 Native Firestore 데이터베이스 ID인 `darkbrood-db`를 주입받아 연결합니다.
3. **GCS 업로드 옵션 (`src/storage.js`)**
   - 버킷에 *균일한 버킷 수준 액세스(Uniform)*가 지정되어 있어 개별 파일 ACL을 직접 지정하는 로직이 있으면 API에서 차단되므로 주의해야 합니다.
4. **배포 트리거**
   - 로컬에서 수정된 내용을 GitHub `main` 브랜치로 `git push`하면, GitHub Actions 워크플로우(`.github/workflows/deploy.yml`)가 자동으로 돌아 Docker 컨테이너를 빌드하고 GCP Cloud Run 및 Firebase Hosting에 무중단 배포를 완료합니다.
5. **Firebase Hosting 배포 오류 방지 및 버전/환경 고정**
   - **이슈 1 (중복 릴리즈 에러)**: Firebase CLI 최신 버전(15.22.3 등)의 버그로 인해 배포가 성공적으로 완료되었음에도 중복 릴리즈 요청이 발생해 `supplied version is the current active version` (400 FAILED_PRECONDITION) 에러와 함께 빌드가 실패 처리되는 현상이 있습니다.
   - **이슈 2 (OAuth 토큰 발급 시 Premature close 에러)**: Node.js 2026년 6월 보안 업데이트(Node 20.x, 22.x 최신 마이너 버전)로 인한 `http.Agent` 동작 변화로, Firebase CLI 내부의 `node-fetch` 모듈이 구글 OAuth 토큰 발급 시 연결을 강제 종료(`Premature close`)하며 인증 실패를 유발합니다.
      - **중요 해결책**: GitHub Actions에서 자바스크립트 액션(예: `action-hosting-deploy`)을 사용하면 러너 호스트의 기본 Node.js 버전을 따르기 때문에 `actions/setup-node` 설정이 무시됩니다. 따라서 써드파티 액션을 걷어내고 **일반 쉘 스크립트 실행(`run`) 단계**로 대체하여 `npx firebase-tools@15.20.0 deploy`를 직접 구동시켰습니다.
      - **Node 22.2.0 고정 및 CLI v15.20.0 선택 사유**: Node `20.15.0` + CLI `13.15.0` 환경에서 `universal-analytics` 등 패키지가 Node >= 22 요건으로 인해 `ERR_REQUIRE_ESM` 에러를 일으켰습니다. 이를 피하기 위해 Node >= 22 요건을 충족하면서 June 2026 보안 패치 이전 버전인 **`Node 22.2.0`**을 사용하고, CLI 버전은 중복 릴리즈 버그가 발생하기 직전의 가장 안정적인 최신 릴리즈인 **`firebase-tools@15.20.0`**으로 상향 조정했습니다.
    - **기타 조치**: 동일 정적 파일 배포 우회를 위해 빌드 시점에 `public/build_timestamp.txt`를 동적 생성하는 처리를 더했습니다. (해당 파일은 `.gitignore`에 등록됨)
