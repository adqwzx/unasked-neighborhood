# 묻지 않은 동네 — GenRank.com 지역 지수 커버리지 도판

**같은 서울인데, 강남은 59개 업종을 묻고 성북은 4개만 묻는다.**

「묻지 않은 동네」는 GenRank.com 지역 지수(2026-52주)의 **75개 동네 × 91개 업종, 3,591개 (동네·업종) 쌍**을 뒤집어 **어느 동네에 어떤 업종의 질문이 없는지(구멍)**를 지도·표로 보여 주고, 빠진 업종은 GenRank.com [질문 제안](https://www.genrank.com/ko-kr/proposals)에 그대로 붙일 문장으로 만들어 주는 정적 웹 앱입니다.

- 배포 주소: **https://adqwzx.github.io/unasked-neighborhood/**
- 공모전: GenRank.com 개발·영상 공모전 2027 — 개발 트랙 (참가번호 0755)
- 데이터: **출처: GenRank.com** — GenRank.com API v2, 2026-12-26 받음 · 2026-52주(week_start 2026-12-20) · 방법론 v7.2

![첫 화면 OG 카드](docs/og/home.png)

## 무엇을 하는 앱인가

| 화면 | 하는 일 |
|---|---|
| 첫 화면 `/` | 강남 59 vs 성북 4 헤드라인 → 서울 25개 구·전국 50개 동네 **타일 지도**(마우스/키보드로 짚으면 91개 업종 점판이 바뀜) → **구멍 찾기**(동네×업종 → 측정 중/구멍 + 제안 문장) → 75개 동네 순위 → 91개 업종 커버리지 → 측정 주 메모 |
| 동네 `/r/<slug>/` (75장) | 이 동네가 묻는 업종 표(측정 주·발행 여부·GenRank 질문 링크), 빠진 업종(분야별), 빠진 업종을 고르면 나오는 질문 제안 초안 + 복사 버튼, 같은 시도 비교 |
| 업종 `/u/<key>/` (91장) | 75개 동네 중 몇 곳이 묻는지, 묻는 동네/안 묻는 동네 칸 격자, 시도별 표 |
| 매트릭스 `/matrix/` | 75개 동네 × 16개 분야 커버리지 히트 표 |
| 방법론 `/methodology/` | 정의·API 경로·한계·주간 갱신·AI 사용 범위 |

**구멍 찾기**에서 동네와 업종을 고르면 — 예: 성북 × 미용실 — `구멍` 도장과 함께 GenRank.com 질문 제안에 붙일 문장이 나옵니다.

> 성북 미용실 추천해 줘

[문장 복사] → GenRank.com 질문 제안에 붙여 넣으면 됩니다. GenRank.com의 실제 지역 질문 문장 꼴(`{동네} {업종} 추천해 줘`, 예: `강남 미용실 추천해 줘`, `성북 카페 추천해 줘`)을 따랐습니다. 측정 중인 쌍이면 질문 페이지(`/ko-kr/q/{업종}--{동네}`)와 지역 지수(`/ko-kr/r/{동네}`)로 바로 갑니다.

## 데이터에서 찾은 것 (2026-52주, `/regions` 기준)

- 75개 동네 가운데 **대구광역시 89개**, 부산·대전 86개, 수원 78개 … **성북구 4개, 도봉구 5개, 중랑구 7개, 은평구 9개**.
- 서울 25개 구는 구당 평균 **26.8개**로 17개 시도 가운데 가장 적다. 경기도 18곳 평균은 54.7개.
- 75곳 전체 평균 47.9개, 중앙값 53개. 55개 이상 34곳, 40–54개 15곳, 25–39개 14곳, 10–24개 7곳, 9개 이하 5곳.
- 미용실(73/75)이 없는 동네는 **성북구·은평구** 둘뿐. 성북구가 묻는 업종은 카페·베이커리, 식당, 에스테틱·피부관리샵, 한의원 4개다.
- 91개 업종 중 75곳 모두에 질문이 있는 업종은 식당·카페 2개. 입시학원·조경·정원관리 업체는 1곳뿐.
- 질문은 있으나 발행 기준 미통과 265쌍은 264쌍이 식당 분야(식당 75·한식당 59·양식당 47·중식당 46·일식당 37), 1쌍은 군포시 비뇨의학과.
- 84개 지역 중 leaves가 있는 곳 75곳(광역 8 + 시군구 67) · 쌍 3,591 · 발행 기준 통과 3,326(92.6%).

## 쓴 GenRank.com API v2 경로

| 경로 | 파라미터 | 무엇을 가져왔나 | 호출 |
|---|---|---|---|
| `GET /api/v2/runs` | `language=ko&scope=regional&weeks=12` | 완료된 최신 측정 주(`week_start 2026-12-20`)와 문항 수(3,611, 지난주 3,601) | 1 |
| `GET /api/v2/regions` | `language=ko` | 84개 지역 → 75개 동네, (동네·업종) 쌍 3,591, `published`, `weeks_measured` | 1 |
| `GET /api/v2/categories` | `language=ko&limit=1000` | 분류 622개 이름·레벨·상위 분류 → 업종 91개 이름/분야 매핑 | 1 |
| `GET /api/v2/models` | `language=ko&scope=regional` (+ `scope=national`) | 지역 패널 6곳 이름·가중치 | 2 |
| `GET /api/v2/methodology` | `language=ko` | 방법론 버전 7.2 | 1 |
| `GET /api/v2/categories/{key}/questions` | `language=ko&region_id={slug}` | 질문 문장 꼴 확인용 샘플 5쌍 | 5 |

2026-12-26 하루 **11회** 호출(개발 트랙 한도 하루 1,000회). 응답 원문은 `data/raw/`, 주차 스냅샷은 `data/snapshot/2026-12-20/`. API 문서: https://www.genrank.com/api/v2/docs.md

**키는 저장소에 없습니다.** 스크립트는 환경변수 `GENRANK_API_KEY`만 읽고, 사이트는 저장본 JSON으로만 빌드됩니다 — 런타임 API 호출 0, 브라우저로 키가 가지 않습니다. `.env`는 `.gitignore`에 있고 `.env.example`만 커밋됩니다. `git log -S grk_`로도 키 흔적이 나오지 않습니다.

## 실행 방법

필요: Python 3.11+ — `jinja2`, `Pillow`, `fonttools`, `brotli`

```bash
pip install -r requirements.txt

# 1) 데이터 (선택: data/raw/ 에 캐시가 이미 있음. 새 주를 받을 때만)
export GENRANK_API_KEY=...              # 환경변수로만. 파일에 저장하지 않음
python3 scripts/fetch.py                # ETag/If-None-Match 캐시, 429/503는 Retry-After만큼 대기

# 2) 사이트 빌드 → docs/
python3 scripts/build.py
#    HTML 170장(홈·동네 75·업종 91·매트릭스·방법론·404) + OG PNG 169장
#    + woff2 5개(쓰인 글자만 서브셋) + sitemap.xml + robots.txt + .nojekyll + favicon.svg

# 3) 미리 보기
python3 -m http.server 8000 --directory docs
```

빌드 첫 회에는 `fonts-src/`에 Noto Serif KR·Noto Sans KR 가변 폰트(Google Fonts, OFL)가 없으면
`scripts/fonts.py`의 `ensure_instances()`가 필요로 합니다 — `fonts-src/`는 `.gitignore`되어 있어
새로 클론한 곳에서는 아래처럼 받아 주세요 (`.github/workflows/weekly.yml`도 같은 일을 합니다).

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
  index.html                 첫 화면 (지도 · 구멍 찾기 · 순위 · 업종 · 측정 주)
  r/<slug>/index.html        동네 75장
  u/<key>/index.html         업종 91장
  matrix/index.html          커버리지 매트릭스
  methodology/index.html     방법론·데이터
  404.html · robots.txt · sitemap.xml · .nojekyll
  og/*.png                   1200×630 OG 이미지 169장 (홈·방법론·매트릭스·동네 75·업종 91)
  assets/                    style.css · app.js · favicon.svg · fonts/*.woff2 (5개)
data/raw/                    GenRank API 응답 원문 (키 없음) + ETag
data/snapshot/<week_start>/  주간 스냅샷 (snapshot.json, meta.json)
scripts/fetch.py             API 수집 (ETag, 백오프, 키는 env만)
scripts/model.py             파생 모델 (75 동네 · 91 업종 · 16 분야 · 순위 · 제안 문장)
scripts/build.py             정적 생성기 (Jinja2 + Pillow OG + 폰트 서브셋 + sitemap)
scripts/og.py                OG 카드 (Pillow)
scripts/fonts.py             가변 폰트 → 정적 인스턴스 → woff2 서브셋
templates/                   Jinja2 템플릿 (base · index · region · industry · matrix · methodology · 404)
src/                         style.css · app.js (docs/assets로 복사)
fonts-src/                   가변 폰트 + OFL 고지 (.ttf는 .gitignore, 클론 후 받음)
.github/workflows/weekly.yml 주간 갱신 (월 06:00 KST)
```

## 검색 노출 · 정적 생성

- 모든 페이지가 **빌드 때 정적 HTML로 생성**됩니다. 본문은 JS 없이도 첫 HTML에 들어 있습니다. ‘구멍 찾기’와 ‘질문 초안’ 선택기는 JS로 덧붙이는 향상이며, JS가 없어도 동네 페이지마다 묻는 업종·빠진 업종·질문 초안이 표와 `<noscript>` 안내로 있습니다.
- 페이지마다 고유 `<title>`, `<meta name="description">`, `<link rel="canonical">`, `og:image`(1200×630 PNG — 동네·업종마다 따로 그림), `twitter:card`.
- 주소가 따로 있는 것: 동네 75(`/r/<slug>/`), 업종 91(`/u/<key>/`), 매트릭스, 방법론.
- `robots.txt` 허용 + `sitemap.xml` 169 URL. `noindex`는 404뿐.
- **`출처: GenRank.com`** 문구가 모든 페이지 머리말·꼬리말에 보입니다. 측정 주(`2026-52주 · 2026-12-20 측정`)와 방법론 버전(v7.2)도 함께 적힙니다.
- 데이터를 보여 주는 모든 곳에서 GenRank.com 원문 링크: 동네 `/ko-kr/r/{slug}`, 업종 질문 `/ko-kr/q/{key}--{slug}`, 카테고리 `/ko-kr/c/{key}`, 질문 제안 `/ko-kr/proposals`.

## 디자인 자가점검 (공모전 금지 목록)

| 항목 | 결과 |
|---|---|
| 보라/파랑 그라데이션 | 없음 (단색 종이 바탕 · 검정 잉크 · 주홍 한 색) |
| 이모지 아이콘 | 없음 (UI 크롬 전체) |
| 한쪽 색 띠 카드 | 없음 (표 · 괘선 · 목록) |
| 똑같은 카드 격자 | 없음 |
| 빛나는 유리 상자 | 없음 |
| “AI 기반 · 한눈에 · 인사이트 · 스마트한” | 없음 |
| 글꼴 | Noto Serif KR(제목) + Noto Sans KR(본문), OFL 1.1, 쓰인 글자만 woff2(36–80 KB) |
| 모바일 | 360px 기준 가로 넘침 0 (지도 두 개는 가로 스크롤 상자 안), 버튼 44px↑, 본문 16px |

## 데이터 출처 · 라이선스

- **데이터: 출처 GenRank.com** — GenRank.com API v2 응답. [이용약관](https://www.genrank.com/terms) 3조(데이터 라이선스)에 따라 출처를 밝혀 인용하며, 원 지수 전체를 다시 파는 데이터베이스 사이트로 제공하지 않습니다. AI 추천은 품질·판매 순위가 아닙니다.
- 지도는 실제 행정 경계 데이터가 아닌 **도식 타일 배치**입니다(외부 지도 데이터 없음).
- 코드: MIT (`LICENSE`). 글꼴: SIL OFL 1.1 (`fonts-src/OFL-NotoSerifKR.txt`, `fonts-src/OFL-NotoSansKR.txt`).

## 만든 사람 · AI 사용 범위

- **기획 · 검수 · 제출**: 하재언 (참가번호 0755)
- **코드 · 문안 초안**: AI 어시스턴트 **Pickle**(Anthropic Claude 기반)이 데이터 수집 스크립트, 정적 사이트 생성기, 템플릿·CSS·JS, 문장 초안을 작성했고 사람이 검토·확정했습니다.
- **외부 데이터**: 없음 (GenRank.com API v2만).

## 주간 갱신

`.github/workflows/weekly.yml` — 매주 **월요일 06:00 KST**(일요일 21:00 UTC)에 `/runs?language=ko&scope=regional`로 새로 완료된 주가 있는지 확인하고, 있으면 `scripts/fetch.py` → `scripts/build.py` → `docs/` 커밋. 저장소 시크릿 `GENRANK_API_KEY`가 없으면 실패하지 않고 조용히 건너뜁니다. 일요일(KST)은 측정일이라 하루 한도가 낮으므로 월요일 아침에 돌립니다.
