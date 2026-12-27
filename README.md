# 묻지 않은 동네 — GenRank.com 지역 지수 커버리지 도판

**같은 서울인데, 강남은 59개 업종을 묻고 성북은 4개만 묻는다.**

「묻지 않은 동네」는 GenRank.com 지역 지수(2026-53주 · 2026-12-27 측정)의 **75개 동네 × 91개 업종, 3,591개 (동네·업종) 쌍**을 뒤집어 **어느 동네에 어떤 업종의 질문이 없는지(구멍)**를 지도·표로 보여 주고, 빠진 업종은 GenRank.com [질문 제안](https://www.genrank.com/ko-kr/proposals)에 그대로 붙일 문장으로 만들어 주는 정적 웹 앱입니다.

- 배포 주소: **https://adqwzx.github.io/unasked-neighborhood/**
- 공모전: GenRank.com 개발·영상 공모전 2027 — 개발 트랙 (참가번호 0755)
- 데이터: **출처: GenRank.com** — GenRank.com API v2, 2026-12-27 받음 · 2026-53주(week_start 2026-12-27) · 방법론 v7.2
- 지난주 스냅샷(2026-52주, week_start 2026-12-20)을 함께 보관해 **매주 실제 변화를 자동 비교**합니다.

![첫 화면 OG 카드](docs/og/home.png)

## 무엇을 하는 앱인가

| 화면 | 하는 일 |
|---|---|
| 첫 화면 `/` — **01 내 동네 × 업종** | 화면 맨 위에서 동네·업종 두 칸만 고르면 바로 **측정 중 / 구멍** + 제안 문장 + GenRank.com 원문 링크. 고른 조합을 **핀**(`localStorage`)으로 저장, **지난 방문과 비교**, **결과 주소 복사**(`?region=…&industry=…`), **다음 갱신을 캘린더(.ics)에 넣기**, 인쇄, 이름 검색(빈 결과 안내 포함) |
| 첫 화면 — **02 이번 주 바뀐 것** | 2026-52주 → 2026-53주 스냅샷 비교: 발행 기준 통과 3,326 → 3,590, 새로 통과 265쌍, 미통과로 돌아간 1쌍, 측정 주차 3→4주, /runs 문항 3,611 → 3,612 |
| 첫 화면 — **03 두드러진 발견** | 서울 격차 14.8배, 서울에 질문이 하나도 없는 업종 26개, 서울에서 통째로 빈 분야, 성북의 빈 분야 13/16 등 — 모두 실제 응답에서 계산 |
| 첫 화면 — **04 지도** | 서울 25개 구·전국 50개 동네 타일 지도. 짚으면 안내판이 바뀌고 GenRank.com 지역 지수 원문 링크가 붙는다 |
| 첫 화면 — **05 동네 75곳 · 06 업종 91개** | 줄마다 이 사이트 페이지 + **GenRank↗** 원문 링크(`/ko-kr/r/{동네}`, `/ko-kr/c/{업종}`) |
| 첫 화면 — **07 측정 주 · 데이터 상태** | 측정 주, 데이터 건강 점검 6항목, 다음 자동 갱신, 패널 가중치 |
| 동네 `/r/<slug>/` (75장) | 이번 주 이 동네 변화 · 묻는 업종 표(질문 원문·지역 결과 링크) · 빠진 업종(업종 지수 링크) · **질문 제안 번들**(여러 업종 문장 한 번에 복사) · 같은 시도 비교 · 진단서 인쇄 |
| 업종 `/u/<key>/` (91장) | 75개 동네 커버리지 격자 + **75개 동네별 GenRank.com 원문 주소 표**(질문 원문·지역 결과·지역 지수) · 시도별 표 |
| 매트릭스 `/matrix/` | 75개 동네 × 16개 분야 히트 표. 행마다 GenRank 지역 지수 링크, 열마다 GenRank 카테고리 링크 |
| 방법론 `/methodology/` | 정의·API 경로·**GenRank.com 원문 주소 규칙**·이번 주 변경·**상태 처리와 오류 안내**·데이터 건강 점검·한계·주간 갱신 |
| 404 `/404.html` | “그런 동네는 없습니다” + 동네·업종 목록·첫 화면으로 가는 길 |

**구멍 찾기**에서 동네와 업종을 고르면 — 예: 성북 × 미용실 — `구멍` 도장과 함께 GenRank.com 질문 제안에 붙일 문장이 나옵니다.

> 성북 미용실 추천해 줘

[문장 복사] → GenRank.com 질문 제안에 붙여 넣으면 됩니다. GenRank.com의 실제 지역 질문 문장 꼴(`{동네} {업종} 추천해 줘`, 예: `강남 미용실 추천해 줘`, `성북 카페 추천해 줘`)을 따랐습니다. 측정 중인 쌍이면 **질문 원문**(`/ko-kr/q/{업종}--{동네}`)과 **지역 결과**(`/ko-kr/c/{업종}/r/{동네}`)로 바로 갑니다.

## GenRank.com 원문 링크 규칙 (2026-12-27 실제로 열어 확인)

데이터를 보여 주는 곳마다 그 데이터가 나온 GenRank.com 페이지로 가는 링크를 답니다. 측정 중인 (동네·업종) 쌍만 질문·지역 결과 페이지가 열리고, 없는 쌍은 GenRank.com이 “질문을 찾을 수 없습니다”를 돌려주므로 **업종 지수·지역 지수·질문 제안**으로 연결합니다.

| 데이터 | GenRank.com 원문 주소 | 예 |
|---|---|---|
| 동네 지역 지수 | `/ko-kr/r/{동네 slug}` | https://www.genrank.com/ko-kr/r/seoul-seongbuk |
| 업종 지수 | `/ko-kr/c/{업종 key}` | https://www.genrank.com/ko-kr/c/services-beauty-hair |
| 동네×업종 지역 결과 | `/ko-kr/c/{업종 key}/r/{동네 slug}` | https://www.genrank.com/ko-kr/c/services-beauty-hair/r/seoul-gangnam |
| 질문 원문 | `/ko-kr/q/{업종 key}--{동네 slug}` | https://www.genrank.com/ko-kr/q/services-beauty-hair--seoul-gangnam |
| 질문 제안 | `/ko-kr/proposals` | https://www.genrank.com/ko-kr/proposals |

첫 화면 첫 HTML부터 동네 75곳·업종 91개 줄마다, 즉시 확인 결과, 지도 안내판, 동네 75장, 업종 91장, 매트릭스, 방법론까지 같은 규칙으로 링크가 들어 있습니다(첫 화면 HTML에만 GenRank.com 원문 링크 170개 이상).

## 데이터에서 찾은 것 (2026-53주, `/regions` 기준)

- 75개 동네 가운데 **대구광역시 89개**, 대전·부산 86개, 광주 79개, 수원 78개 … **성북구 4개, 도봉구 5개, 중랑구 7개, 은평구 9개**.
- 서울 25개 구는 구당 평균 **26.8개**로 17개 시도 가운데 가장 적고, 비서울 50곳 평균은 **58.4개**(서울의 2.2배). 서울 25개 구는 전체 질문 쌍의 **18.7%**만 갖고 있다.
- 서울 25개 구에는 **질문이 하나도 없는 업종이 26개** — 골프장(전국 38곳)·자동차 정비소(37곳)·이삿짐센터(32곳)·세탁 서비스(23곳) 등.
- 서울에서 통째로 빈 분야: 장소 및 위치(골프장)·이사 및 물류(이삿짐센터)는 25개 구 전부 0개, 여행 및 교통 21개 구, 법률 서비스 18개 구, 자동차 서비스 18개 구. 서울에서 의료 서비스 질문이 0개인 구는 도봉 하나뿐.
- 성북구는 16개 분야 가운데 13개가 통째로 비어 있다. 미용실(73/75)처럼 50곳 넘는 동네가 묻는데 성북에 없는 업종이 33개.
- 미용실(73/75)이 없는 동네는 **성북구·은평구** 둘뿐. 91개 업종 중 75곳 모두에 질문이 있는 업종은 식당·카페 2개. 입시학원·조경·정원관리 업체는 1곳뿐.
- **발행 기준 통과 3,590쌍(99.97%)**. 아직 통과하지 못한 1쌍은 포항시의 산후조리원 및 산후도우미.
- **이번 주(2026-52주 → 2026-53주)**: 발행 기준 통과 3,326 → 3,590(+264). 지난주 미통과였던 265쌍(식당 75·한식당 59·양식당 47·중식당 46·일식당 37 + 군포시 비뇨의학과 1)이 이번 주 통과했고, 포항시 산후조리원 및 산후도우미 1쌍은 미통과로 돌아갔다. 264쌍이 3주 → 4주차가 됐고, 75곳 모두 1–5쌍이 바뀌었다. `/runs` 지역 문항은 3,611 → 3,612.

## 주간 자동 갱신 · 스냅샷

- `.github/workflows/weekly.yml` — 매주 **월요일 06:00 KST**(cron `0 21 * * 0`, 일요일 21:00 UTC)에 `/runs?language=ko&scope=regional`로 새로 완료된 주가 있는지 확인하고, 있으면 `scripts/fetch.py` → `scripts/build.py` → `data/snapshot/<week_start>/`와 `docs/` 커밋. 저장소 시크릿 `GENRANK_API_KEY`가 없으면 실패하지 않고 조용히 건너뜁니다. 다음 갱신 예정: **2027-01-04 (월) 06:00 KST**(측정 주 2027-01-03).
- `data/snapshot/2026-12-20/`(2026-52주)과 `data/snapshot/2026-12-27/`(2026-53주)을 함께 보관합니다. 빌드가 두 스냅샷을 비교해 `data/snapshot/<week>/week_diff.json`과 `docs/data/week-diff.json`을 만들고, 첫 화면 ‘이번 주 바뀐 것’·동네 페이지 ‘이번 주 이 동네 변화’·즉시 확인 칸의 ‘이번 주 이 조합’이 이를 씁니다.
- 2026-12-27 08:47 KST에 6개 경로(`/runs`, `/regions`, `/categories`, `/methodology`, `/models`×2)를 다시 받아 2026-53주 스냅샷을 만들었습니다(일요일 한도 분당 10·하루 100건 안에서 6회).

## 상태 처리 — 빈 결과 · 느린 응답 · API 오류를 화면에

정적 사이트라 평소에는 GenRank.com API를 부르지 않습니다. 빌드가 데이터를 점검해 `docs/status.json`을 만들고, 브라우저의 `src/app.js`가 접속마다 그 파일을 한 번 읽어 지연·실패를 화면에 알립니다.

| 상황 | 화면 표시 | 처리 위치 |
|---|---|---|
| 모든 점검 통과 | 머리말 아래 띠 “데이터 상태 정상 · 2026-53주 스냅샷 · 점검 시각 · 항목 6/6 통과” | `scripts/build.py` → `docs/status.json` |
| 빌드 점검 실패(동네 75·업종 91·쌍 합계·이번 주 측정 완료·직전 스냅샷·수집 오류) | 모든 페이지 띠가 붉게 바뀌고 “데이터 점검 실패 N건 — 실패 항목 …” | 모든 템플릿 `#status-strip` |
| 주간 수집 API 오류(429/503 재시도 후 실패 포함) | `data/snapshot/fetch_error.json`에 시각·경로·오류 기록 → 다음 빌드 띠에 표시 | `scripts/fetch.py` |
| `status.json` 요청 실패(네트워크 끊김·HTTP 오류) | “상태 확인 실패(HTTP 500/네트워크 오류) — 화면은 저장본(2026-53주)으로 동작합니다. [다시 확인]” 버튼 | `src/app.js` (`fetch` 실패) |
| 응답이 1.5초/4초 초과 | “응답이 느립니다 — 저장본으로 계속 표시 중…” → 4초에 끊고 “4초 넘게 응답 없음 … [다시 확인]” | `src/app.js` (`AbortController`+타이머) |
| 이름 검색 결과 없음 | “‘ㅇㅇ’와 맞는 동네·업종이 없습니다. 이름의 일부만 넣어 보세요 — 예: ‘성북’, ‘미용’, ‘강남’.” | `src/app.js` 검색 |
| 주소의 `?region`/`?industry`가 잘못됨 | “주소에 있는 동네 ‘abc’를 찾을 수 없습니다 …” 안내 상자 | `src/app.js` URL 매개변수 검사 |
| 질문이 없는 (동네·업종) | ‘구멍’ 도장 + “∅에는 ∅ 질문이 없습니다” + 제안 문장 | 즉시 확인 · 동네 페이지 |
| `localStorage`가 막힌 브라우저 | “이 브라우저에서는 저장(localStorage)이 막혀 있어 핀을 남길 수 없습니다 …” | `src/app.js` try/catch |
| 없는 주소 | 404 “그런 동네는 없습니다” + 목록·첫 화면 링크 | `templates/404.html` |

`/methodology/#states`에 같은 표가 있고, `/methodology/#health`에 빌드 점검 6항목의 현재 결과가 있습니다.

## 쓴 GenRank.com API v2 경로

| 경로 | 파라미터 | 무엇을 가져왔나 |
|---|---|---|
| `GET /api/v2/runs` | `language=ko&scope=regional&weeks=12` | 완료된 최신 측정 주(`week_start 2026-12-27`)와 문항 수(3,612, 지난주 3,611) |
| `GET /api/v2/regions` | `language=ko` | 84개 지역 → 75개 동네, (동네·업종) 쌍 3,591, `published`·`weeks_measured` |
| `GET /api/v2/categories` | `language=ko&limit=1000` | 분류 622개 이름·레벨·상위 분류 → 업종 91개 이름/분야 매핑 |
| `GET /api/v2/models` | `language=ko&scope=regional` (+ `scope=national`) | 지역 패널 6곳 이름·가중치 |
| `GET /api/v2/methodology` | `language=ko` | 방법론 버전 7.2 |
| `GET /api/v2/categories/{key}/questions` | `language=ko&region_id={slug}` | 질문 문장 꼴 확인 샘플 5쌍 (2026-12-26) |

응답 원문은 `data/raw/`, 주차 스냅샷은 `data/snapshot/<week_start>/`. API 문서: https://www.genrank.com/api/v2/docs.md

**키는 저장소에 없습니다.** 스크립트는 환경변수 `GENRANK_API_KEY`만 읽고, 사이트는 저장본 JSON으로만 빌드됩니다 — 런타임 API 호출 0, 브라우저로 키가 가지 않습니다. `.env`는 `.gitignore`에 있고 `.env.example`만 커밋됩니다.

## 실행 방법

필요: Python 3.11+ — `jinja2`, `Pillow`, `fonttools`, `brotli`

```bash
pip install -r requirements.txt

# 1) 데이터 (선택: data/raw/ 에 캐시가 있음. 새 주를 받을 때만)
export GENRANK_API_KEY=...              # 환경변수로만. 파일에 저장하지 않음
python3 scripts/fetch.py                # ETag/If-None-Match 캐시, 429/503는 Retry-After만큼 대기, 실패 시 data/snapshot/fetch_error.json

# 2) 사이트 빌드 → docs/
python3 scripts/build.py
#    HTML 170장(홈·동네 75·업종 91·매트릭스·방법론·404) + OG PNG 169장
#    + woff2 5개(쓰인 글자만 서브셋) + status.json + data/week-diff.json + sitemap.xml + robots.txt + .nojekyll + favicon.svg

# 3) 미리 보기
python3 -m http.server 8000 --directory docs
```

빌드 첫 회에는 `fonts-src/`에 Noto Serif KR·Noto Sans KR 가변 폰트(Google Fonts, OFL)가 없으면 `scripts/fonts.py`의 `ensure_instances()`가 필요로 합니다 — `fonts-src/`는 `.gitignore`되어 있어 새로 클론한 곳에서는 아래처럼 받아 주세요 (`.github/workflows/weekly.yml`도 같은 일을 합니다).

```bash
mkdir -p fonts-src
curl -sL -o fonts-src/NotoSerifKR-VF.ttf "https://raw.githubusercontent.com/google/fonts/main/ofl/notoserifkr/NotoSerifKR%5Bwght%5D.ttf"
curl -sL -o fonts-src/NotoSansKR-VF.ttf  "https://raw.githubusercontent.com/google/fonts/main/ofl/notosanskr/NotoSansKR%5Bwght%5D.ttf"
curl -sL -o fonts-src/OFL-NotoSerifKR.txt "https://raw.githubusercontent.com/google/fonts/main/ofl/notoserifkr/OFL.txt"
curl -sL -o fonts-src/OFL-NotoSansKR.txt  "https://raw.githubusercontent.com/google/fonts/main/ofl/notosanskr/OFL.txt"
```

## 구조

```
docs/                        배포되는 정적 사이트 (GitHub Pages: main 브랜치 /docs)
  index.html                 첫 화면 (즉시 확인 · 이번 주 변화 · 발견 · 지도 · 목록 · 상태)
  r/<slug>/index.html        동네 75장
  u/<key>/index.html         업종 91장
  matrix/index.html          커버리지 매트릭스
  methodology/index.html     방법론·데이터·상태 처리·건강 점검
  status.json                빌드 점검 결과 + 다음 갱신 (브라우저가 읽어 느린 응답·오류 표시)
  data/week-diff.json        지난주 스냅샷과의 비교
  404.html · robots.txt · sitemap.xml · .nojekyll
  og/*.png                   1200×630 OG 이미지 169장
  assets/                    style.css · app.js · favicon.svg · fonts/*.woff2 (5개)
data/raw/                    GenRank API 응답 원문 (키 없음) + ETag
data/snapshot/<week_start>/  주간 스냅샷 (snapshot.json, meta.json, week_diff.json)
scripts/fetch.py             API 수집 (ETag, 백오프, 키는 env만, 실패 기록)
scripts/model.py             파생 모델 (75 동네 · 91 업종 · 16 분야 · 순위 · 공백 통계 · 제안 문장)
scripts/build.py             정적 생성기 (Jinja2 + Pillow OG + 폰트 서브셋 + 상태 점검 + 주간 비교 + sitemap)
scripts/og.py                OG 카드 (Pillow)
scripts/fonts.py             가변 폰트 → 정적 인스턴스 → woff2 서브셋
templates/                   Jinja2 템플릿 (base · index · region · industry · matrix · methodology · 404)
src/                         style.css · app.js (docs/assets로 복사)
fonts-src/                   가변 폰트 + OFL 고지 (.ttf는 .gitignore, 클론 후 받음)
.github/workflows/weekly.yml 주간 갱신 (월 06:00 KST)
```

## 검색 노출 · 정적 생성

- 모든 페이지가 **빌드 때 정적 HTML로 생성**됩니다. 본문은 JS 없이도 첫 HTML에 들어 있습니다. 즉시 확인·검색·핀·번들은 JS 향상이고, JS가 없어도 동네 페이지마다 묻는 업종·빠진 업종·질문 초안·GenRank 링크가 표로 있습니다.
- 페이지마다 고유 `<title>`, `<meta name="description">`, `<link rel="canonical">`, `og:image`(1200×630 PNG — 동네·업종마다 따로 그림), `twitter:card`.
- 주소가 따로 있는 것: 동네 75(`/r/<slug>/`), 업종 91(`/u/<key>/`), 매트릭스, 방법론.
- `robots.txt` 허용 + `sitemap.xml` 169 URL. `noindex`는 404뿐.
- **`출처: GenRank.com`** 문구가 모든 페이지 머리말·꼬리말에 보입니다. 측정 주(`2026-53주 · 2026-12-27 측정`)와 방법론 버전(v7.2)도 함께 적힙니다.
- 데이터를 보여 주는 모든 곳에서 GenRank.com 원문 링크: 동네 `/ko-kr/r/{slug}`, 업종 `/ko-kr/c/{key}`, 동네×업종 결과 `/ko-kr/c/{key}/r/{slug}`, 질문 원문 `/ko-kr/q/{key}--{slug}`, 질문 제안 `/ko-kr/proposals`.

## 디자인 자가점검 (공모전 금지 목록)

| 항목 | 결과 |
|---|---|
| 보라/파랑 그라데이션 | 없음 (단색 종이 바탕 · 검정 잉크 · 주홍 한 색) |
| 이모지 아이콘 | 없음 (UI 크롬 전체) |
| 한쪽 색 띠 카드 | 없음 (표 · 괘선 · 목록) |
| 똑같은 카드 격자 | 없음 |
| 빛나는 유리 상자 | 없음 |
| “AI 기반 · 한눈에 · 인사이트 · 스마트한” | 없음 |
| 글꼴 | Noto Serif KR(제목) + Noto Sans KR(본문), OFL 1.1, 쓰인 글자만 woff2(39–85 KB) |
| 모바일 | 360–390px 기준 가로 넘침 0 (지도·표는 가로 스크롤 상자 안), 버튼 44px↑, 본문 16px |

## QA (2026-12-27, 재제출 전)

- `python3 scripts/build.py` → HTML 170장 · OG 169장 · sitemap 169 URL · `status ok 6/6` · `week_diff yes`
- 정적 검사: `grk_`/키 흔적 0 · 템플릿 잔여물(`{{`, `{%`) 0 · 페이지별 필수 태그 균형 · 첫 화면 첫 HTML에 GenRank.com 원문 링크 170개 이상
- 브라우저(배포본) 검사: 390px iframe 6쪽(home·동네·업종·방법론·매트릭스·404) `scrollWidth = clientWidth = 375`(390 프레임) · 넘침 요소 0 · 6쪽 모두 상태 띠가 `데이터 상태 정상 · 2026-53주 … 6/6 통과`로 갱신 · 즉시 확인 전환(강남×미용실 → 측정 중, 질문 원문·지역 결과 링크) · 검색(`성북`→1곳, `미용`→8개, `zzzz`→빈 결과 문구) · 잘못된 주소(`?region=abc&industry=zzz`) 안내 상자 · 핀 저장/새로고침 뒤 복원 · 이번 주 변화 문구 · 질문 제안 번들(상위 5개 → 5줄 생성·`5개 고름 — 5줄`) · 404 페이지 모두 확인. 임시 QA 하네스(`docs/qa.html`)는 검사 뒤 삭제했다.

## 데이터 출처 · 라이선스

- **데이터: 출처 GenRank.com** — GenRank.com API v2 응답. [이용약관](https://www.genrank.com/terms) 3조(데이터 라이선스)에 따라 출처를 밝혀 인용하며, 원 지수 전체를 다시 파는 데이터베이스 사이트로 제공하지 않습니다. AI 추천은 품질·판매 순위가 아닙니다.
- 지도는 실제 행정 경계 데이터가 아닌 **도식 타일 배치**입니다(외부 지도 데이터 없음).
- 코드: MIT (`LICENSE`). 글꼴: SIL OFL 1.1 (`fonts-src/OFL-NotoSerifKR.txt`, `fonts-src/OFL-NotoSansKR.txt`).

## 만든 사람 · AI 사용 범위

- **기획 · 검수 · 제출**: 하재언 (참가번호 0755)
- **코드 · 문안 초안**: AI 어시스턴트 **Pickle**(Anthropic Claude 기반)이 데이터 수집 스크립트, 정적 사이트 생성기, 템플릿·CSS·JS, 문장 초안을 작성했고 사람이 검토·확정했습니다.
- **외부 데이터**: 없음 (GenRank.com API v2만).
