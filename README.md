# 묻지 않은 동네 — 상가 계약·간판 전날, 1인 매장 사장님의 10초 사각지대 진단

**상가 계약·간판 전날, 1인 매장 사장님이 "우리 동네 내 업종은 AI가 아예 안 묻는 사각지대인가?"를 10초 만에 진단하고, 빠진 질문 제안을 바로 접수하는 순간.** 동네·업종 두 칸 → ① 측정 중/사각지대 판정 ② 주민 10만 명당 AI 질문 수 ③ GenRank.com 질문 제안 문장 복사 → `/ko-kr/proposals`.
배포 https://adqwzx.github.io/unasked-neighborhood/ · 데이터 **출처 GenRank.com** (2026-53주 · week_start 2026-12-27 · 방법론 v7.2) + **행정안전부 주민등록 인구통계 2026-11-30** · GenRank.com 공모전 개발 트랙 참가번호 0755

## 빠른 실행 (3줄)
```bash
pip install -r requirements.txt && python3 scripts/build.py && python3 -m http.server 8000 --directory docs
```
새 측정 주만 받을 때: `export GENRANK_API_KEY=...` → `python3 scripts/fetch.py` → `python3 scripts/build.py`. 인구 JSON 재생성: `python3 scripts/build_population.py`.

## 쓴 GenRank.com API v2 경로
| 경로 | 파라미터 | 쓰임 |
|---|---|---|
| `GET /api/v2/runs` | `language=ko&scope=regional&weeks=12` | 완료된 측정 주·지역 문항 수(3,612) |
| `GET /api/v2/regions` | `language=ko` | 75개 동네, (동네·업종) 쌍 3,591, `published`·`weeks_measured` |
| `GET /api/v2/categories` | `language=ko&limit=1000` | 분류 622개 → 업종 91개 이름·분야 |
| `GET /api/v2/models` | `language=ko&scope=regional` (+`scope=national`) | 지역 패널 6곳 이름·가중치 |
| `GET /api/v2/methodology` | `language=ko` | 방법론 v7.2 |
| `GET /api/v2/categories/{key}/questions` | `language=ko&region_id={slug}` | 질문 문장 꼴 확인 샘플 5쌍 |

## 상태 · 빈 결과 · 오류 처리 (`src/app.js`의 `UIState`, `data-state` 속성으로 구분)
| 상황 | 화면에 보이는 것 | 처리 |
|---|---|---|
| 정상 ↔ 지연·실패 | 정상 띠 "데이터 상태 정상 · 2026-53주 · 항목 7/7 통과" / 1.5초 "느리다", 4초에 끊고 "4초 넘게 응답 없음 [다시 확인]" / 실패 시 붉은 띠·"상태 확인 실패(HTTP/네트워크)" | `scripts/build.py` → `docs/status.json` · `AbortController`+타이머 (`data-state="ok|slow|error"`) |
| 빈 결과 (검색·없는 조합) | "‘zzzz’와 맞는 동네·업종이 없습니다…" 안내 상자 | `UIState.panelHTML("empty", …)` (`data-state="empty"`) |
| 잘못된 URL(`?region=abc`) | "주소에 있는 동네 ‘abc’를 찾을 수 없습니다…" | `UIState.fill(…, "notfound", …)` (`data-state="notfound"`) |
| GPS 권한 거부·실패·8초 초과·미지원·75곳 밖 | 상황별 문구 + "위 ‘내 동네’에서 직접 고르세요" | `UIState.line(…, "gps-denied|gps-unavailable|gps-timeout|gps-unsupported|gps-outside", …)` |
| 질문 없는 조합(구멍) ↔ 측정 중 | '사각지대' ↔ '측정 중' 도장 + 제안 문장·질문 원문 | `#quick-out[data-state="hole|measured"]` · 404 페이지 |

## 자동 갱신 · 출처 · 데이터 정합성
| 항목 | 내용 |
|---|---|
| 자동 갱신 | `.github/workflows/weekly.yml` — **매주 월 06:00 KST** (cron `0 21 * * 0`): `/runs` 확인 → `scripts/fetch.py` → `scripts/build.py` → `data/snapshot/<주>/`·`docs/` 커밋. 시크릿 `GENRANK_API_KEY` 없으면 실패 없이 건너뜀 |
| GenRank.com | **출처: GenRank.com** — API v2 응답을 `data/raw/`·`data/snapshot/<week>/`에 저장, 런타임 API 호출 0, 키는 저장소·화면에 없음 |
| 인구 | **행정안전부 주민등록 인구통계 2026-11-30(2026년 11월 말일) 기준** · https://jumin.mois.go.kr/statMonth.do · `data/population.json`(75곳 인구·출처·기준일·URL) · 원문 `data/raw/mois_population_2026-11.csv` · 계산표 `docs/data/population.json` · 위치 좌표 OpenStreetMap Nominatim (ODbL) |
| 공식 | 주민 10만 명당 질문 수 = (GenRank 지역 지수 업종 수 ÷ 주민등록 인구) × 100,000 · 전국 기준선 **7.03개** = 3,591쌍 ÷ 51,064,455명 × 100,000 · 성북 0.95개 vs 강남 10.71개 (**11.3배**) |
| 정합성 점검 | `docs/status.json` **7/7** — 동네 75 · 업종 91 · 쌍 합계 3,591 · **인구 75곳 결합·좌표 75곳** · 측정 완료 · 직전 스냅샷 비교 · 수집 오류 없음 |

---

## 10초 사각지대 진단 — 첫 화면에서 위에서 바로 쓰기

첫 화면(`/`) 맨 위에 **진단기**가 있다. 페르소나는 하나다 — **상가 계약·간판 전날의 1인 매장 사장님**. 질문은 하나다 — **"우리 동네 내 업종은 AI가 아예 안 묻는 사각지대인가?"** 결과는 10초 안에 세 가지로 나온다.

1. **① 판정** — 고른 동네·업종이 GenRank.com 지역 지수에 있으면 `측정 중`(질문 원문·지역 결과 링크), 없으면 `사각지대`(제안 문장).
2. **② 인구 대비 불균형** — 주민등록 인구 / 이 동네 질문 업종 수 / **주민 10만 명당 AI 업종 질문 수** / 전국 기준선 7.03개 대비 부족(또는 많음)을 4칸 수치로 보여 준다.
3. **③ 원클릭 질문 제안** — `성북 미용실 추천해 줘` 같은 문장을 `[문장 복사]` 하고 `[GenRank.com 질문 제안으로 →]`(`https://www.genrank.com/ko-kr/proposals`)로 바로 접수한다.

곁들인 도구:

| 도구 | 동작 | 기기·브라우저 기능 |
|---|---|---|
| `◎ 내 위치로 10초 진단` | 75개 동네 중심 좌표까지 직선거리로 가장 가까운 동네를 골라 진단한다. 권한 거부·실패·8초 초과·미지원·75곳 밖은 각각 다른 문구로 안내 | `navigator.geolocation` |
| `진단서 이미지 저장(PNG)` | 1080×1350 진단서 카드(판정 도장·4칸 수치·제안 문장·출처)를 만들어 내려받는다 | Canvas 2D + `toBlob` |
| `★ 핀 저장` · `결과 주소 복사` · `다음 갱신 캘린더(.ics)` · `인쇄` | 다시 찾아올 이유: 핀(localStorage)·지난 방문 비교·이번 주 이 동네 변화·다음 갱신(2027-01-04 월 06:00 KST) 알림·주소 공유 `?region=…&industry=…` | localStorage · Clipboard · Blob(.ics) · `window.print()` |
| `이름으로 찾기` | 동네·업종 이름 일부로 검색, 빈 결과는 안내 상자 | `UIState` |

정적 HTML만으로도 기본값(성북 × 미용실)의 판정·수치·제안 문장·원문 링크가 그대로 보인다. JS는 이 진단기를 움직이고, 모든 빈 결과·오류·GPS 상태는 `UIState` 한 곳에서 같은 모양의 안내 상자(`data-state`)로 그린다.

## 인구 교차분석 — AI 질문 불균형 지수와 가장 억울한 사각지대 TOP 10

**AI 질문 불균형 지수 = (그 동네의 GenRank.com 지역 지수 업종 수 ÷ 그 동네 주민등록 인구) × 100,000** — 주민 10만 명당 질문 업종 수. 낮을수록 AI에게 이름을 들을 기회가 적은 ‘사각지대’다.

- 분자: GenRank.com API v2 `/regions`의 `leaves` 개수(2026-53주 · 2026-12-27 측정)
- 분모: **행정안전부 주민등록 인구통계 월간현황(시군구 이상) 2026년 11월** — 2026-11-30 기준, `https://jumin.mois.go.kr/statMonth.do` (`downloadCsv.do?searchYearMonth=month&xlsStats=2`, 전체시군구현황)
- 전국 기준선: **7.03개** = 3,591쌍 ÷ 전국 주민등록 인구 51,064,455명 × 100,000 (75개 동네 중 25곳, 서울 25개 구 중 12곳이 기준선보다 낮음)
- 서울 기준선 7.24개 = 671쌍 ÷ 서울 25개 구 9,267,084명 × 100,000 · 75개 동네 지수 산술평균 10.79개
- 기대 대비 부족 = (인구 × 7.03 ÷ 100,000) − 실제 질문 업종 수

**가장 얇은 10곳 (2026-53주)**

| 순위 | 동네 | 주민등록 인구 | 질문 업종 | 10만 명당 | 기준선 대비 | 기대 대비 부족 |
|---:|---|---:|---:|---:|---:|---:|
| 1 | 성북구 | 420,278명 | 4개 | **0.95개** | 0.14배 | 25.6개 |
| 2 | 도봉구 | 297,061명 | 5개 | 1.68개 | 0.24배 | 15.9개 |
| 3 | 대전 서구(둔산) | 464,249명 | 8개 | 1.72개 | 0.25배 | 24.6개 |
| 4 | 중랑구 | 377,237명 | 7개 | 1.86개 | 0.27배 | 19.5개 |
| 5 | 은평구 | 453,455명 | 9개 | 1.98개 | 0.28배 | 22.9개 |
| 6 | 인천광역시 | 3,072,459명 | 76개 | 2.47개 | 0.35배 | 140.1개 |
| 7 | 부산광역시 | 3,224,242명 | 86개 | 2.67개 | 0.38배 | 140.7개 |
| 8 | 서울 강서구 | 547,559명 | 20개 | 3.65개 | 0.52배 | 18.5개 |
| 9 | 대구광역시 | 2,344,141명 | 89개 | 3.80개 | 0.54배 | 75.8개 |
| 10 | 용인시 | 1,088,278명 | 54개 | 4.96개 | 0.71배 | 22.5개 |

- 같은 서울: **성북구 420,278명 · 4개(0.95개) vs 강남구 550,804명 · 59개(10.71개)** — 인구는 1.3배 차이인데 질문 밀도는 **11.3배**.
- 반대쪽(가장 촘촘): 강릉시 29.70 · 목포시 27.75 · 구리시 24.46 · 순천시 22.35 · 종로구 22.16개.
- 화면에는 TOP 10 SVG 막대 차트(전국 기준선 7.03 점선), **인구 × 질문 수 산점도**(75개 동네, 로그 가로축, 서울 25개 구 붉은 점), 서울만의 5곳·반대쪽 5곳, 분자/분모/공식/원문 링크가 모두 있다. 원문은 `docs/data/population.json`(계산표)에도 있다.
- 대응 규칙: 서울 25개 구·광역시·도는 그 자치구·시도 인구. 동탄(화성시)·일산(고양시)·분당(성남시 분당구)·송도(연수구)·서면(부산진구)·둔산(대전 서구)·상무(광주 서구)는 GenRank이 밝힌 행정구역 인구. 2026년 행정통합으로 전남광주통합특별시가 출범해 CSV에 광주광역시 시도 줄이 없어 **‘광주광역시’는 광주 지역 5개 구(동·서·남·북·광산구) 합 1,379,524명**을 썼고, 전남 목포·여수·순천은 통합시 산하 줄을 썼다.
- 한계: 인구는 주민등록 인구(거주자+거주불명자+재외국민, 외국인 제외), 기준일 2026-11-30으로 GenRank 측정일(2026-12-27)과 약 한 달 차이. 질문 업종 수는 업종 규모로 가중하지 않은 단순 개수. 광역시와 산하 구가 함께 있는 75개 동네 인구를 단순 합하면 44,022,655명으로 중복이 생기므로 전국 기준선 분모는 중복 없는 전국 인구 51,064,455명을 썼다.

## 이번 주 바뀐 것 — SVG 변화 추적

2026-52주(week_start 2026-12-20) 스냅샷과 2026-53주(2026-12-27) 스냅샷을 실제 응답 그대로 비교하고, 첫 화면에 **SVG 선 그래프(발행 기준 통과 3,326 → 3,590, +264쌍)** 와 **막대 그래프(미통과 265 → 1쌍)** 로 그린다. 스냅샷이 쌓일수록 `data/snapshot/*/snapshot.json` 전부를 읽어 그래프 점이 늘어난다.

- 발행 기준 통과 3,326 → **3,590(99.97%)** · 새로 통과 265쌍(식당 75·한식당 59·양식당 47·중식당 46·일식당 37 + 군포시 비뇨의학과 1) · 미통과로 돌아간 1쌍(포항시 산후조리원 및 산후도우미)
- 측정 주차 264쌍이 3주 → 4주 · 75곳 모두 1–5쌍 변화 · `/runs` 지역 문항 3,611 → 3,612

## GenRank.com 원문 링크 규칙 (2026-12-27 실제로 열어 확인)

데이터를 보여 주는 곳마다 그 데이터가 나온 GenRank.com 페이지로 가는 링크를 답니다. 측정 중인 (동네·업종) 쌍만 질문·지역 결과 페이지가 열리고, 없는 쌍은 GenRank.com이 “질문을 찾을 수 없습니다”를 돌려주므로 **업종 지수·지역 지수·질문 제안**으로 연결합니다.

| 데이터 | GenRank.com 원문 주소 | 예 |
|---|---|---|
| 동네 지역 지수 | `/ko-kr/r/{동네 slug}` | https://www.genrank.com/ko-kr/r/seoul-seongbuk |
| 업종 지수 | `/ko-kr/c/{업종 key}` | https://www.genrank.com/ko-kr/c/services-beauty-hair |
| 동네×업종 지역 결과 | `/ko-kr/c/{업종 key}/r/{동네 slug}` | https://www.genrank.com/ko-kr/c/services-beauty-hair/r/seoul-gangnam |
| 질문 원문 | `/ko-kr/q/{업종 key}--{동네 slug}` | https://www.genrank.com/ko-kr/q/services-beauty-hair--seoul-gangnam |
| 질문 제안 | `/ko-kr/proposals` | https://www.genrank.com/ko-kr/proposals |

첫 화면 첫 HTML부터 동네 75곳·업종 91개 줄마다, 10초 진단 결과, 지도 안내판, 동네 75장, 업종 91장, 매트릭스, 방법론까지 같은 규칙으로 링크가 들어 있습니다.

## 데이터에서 찾은 것 (2026-53주, `/regions` 기준)

- 75개 동네 가운데 **대구광역시 89개**, 대전·부산 86개, 광주 79개, 수원 78개 … **성북구 4개, 도봉구 5개, 중랑구 7개, 은평구 9개**.
- 서울 25개 구는 구당 평균 **26.8개**로 17개 시도 가운데 가장 적고, 비서울 50곳 평균은 **58.4개**(서울의 2.2배). 서울 25개 구는 전체 질문 쌍의 **18.7%**만 갖고 있다.
- **주민 10만 명당 질문 수** 전국 기준선 7.03개 — 성북 0.95 vs 강남 10.71(11.3배), 서울 25개 구 중 12개 구가 기준선 미만. 가장 얇은 곳 성북·도봉·대전 서구(둔산)·중랑·은평 (위 표).
- 서울 25개 구에는 **질문이 하나도 없는 업종이 26개** — 골프장(전국 38곳)·자동차 정비소(37곳)·이삿짐센터(32곳)·세탁 서비스(23곳) 등.
- 서울에서 통째로 빈 분야: 장소 및 위치(골프장)·이사 및 물류(이삿짐센터)는 25개 구 전부 0개, 여행 및 교통 21개 구, 법률 서비스 18개 구, 자동차 서비스 18개 구. 서울에서 의료 서비스 질문이 0개인 구는 도봉 하나뿐.
- 성북구는 16개 분야 가운데 13개가 통째로 비어 있다. 미용실(73/75)처럼 50곳 넘는 동네가 묻는데 성북에 없는 업종이 33개.
- 미용실(73/75)이 없는 동네는 **성북구·은평구** 둘뿐. 91개 업종 중 75곳 모두에 질문이 있는 업종은 식당·카페 2개. 입시학원·조경·정원관리 업체는 1곳뿐.
- **발행 기준 통과 3,590쌍(99.97%)**. 아직 통과하지 못한 1쌍은 포항시의 산후조리원 및 산후도우미.

## 주간 자동 갱신 · 스냅샷

- `.github/workflows/weekly.yml` — 매주 **월요일 06:00 KST**(cron `0 21 * * 0`, 일요일 21:00 UTC)에 `/runs?language=ko&scope=regional`로 새로 완료된 주가 있는지 확인하고, 있으면 `scripts/fetch.py` → `scripts/build.py` → `data/snapshot/<week_start>/`와 `docs/` 커밋. 저장소 시크릿 `GENRANK_API_KEY`가 없으면 실패하지 않고 조용히 건너뜁니다. 다음 갱신 예정: **2027-01-04 (월) 06:00 KST**(측정 주 2027-01-03).
- `data/snapshot/2026-12-20/`(2026-52주)과 `data/snapshot/2026-12-27/`(2026-53주)을 함께 보관합니다. 빌드가 두 스냅샷을 비교해 `data/snapshot/<week>/week_diff.json`과 `docs/data/week-diff.json`을 만들고, 첫 화면 ‘이번 주 바뀐 것’ 그래프·동네 페이지 ‘이번 주 이 동네 변화’·즉시 확인 칸의 ‘이번 주 이 조합’이 이를 씁니다.
- 2026-12-27 08:47 KST에 6개 경로(`/runs`, `/regions`, `/categories`, `/methodology`, `/models`×2)를 다시 받아 2026-53주 스냅샷을 만들었습니다(일요일 한도 분당 10·하루 100건 안에서 6회).

## 상태 처리 — 빈 결과 · 느린 응답 · API 오류를 화면에

정적 사이트라 평소에는 GenRank.com API를 부르지 않습니다. 빌드가 데이터를 점검해 `docs/status.json`을 만들고, 브라우저의 `src/app.js`가 접속마다 그 파일을 한 번 읽어 지연·실패를 화면에 알립니다. 모든 안내 상자·상태 표시는 `UIState` 한 곳(`panelHTML` / `fill` / `line`)에서 그리고 `data-state` 속성으로 구분하므로 검사·스타일·문구가 한 모양입니다.

| 상황 | 화면 표시 | 처리 위치 |
|---|---|---|
| 모든 점검 통과 | 머리말 아래 띠 “데이터 상태 정상 · 2026-53주 스냅샷 · 점검 시각 · 항목 7/7 통과” | `scripts/build.py` → `docs/status.json` (`ok`) |
| 빌드 점검 실패(동네 75·업종 91·쌍 합계·인구 75·이번 주 측정 완료·직전 스냅샷·수집 오류) | 모든 페이지 띠가 붉게 바뀌고 “데이터 점검 실패 N건 — 실패 항목 …” | 모든 템플릿 `#status-strip` (`error`) |
| 주간 수집 API 오류(429/503 재시도 후 실패 포함) | `data/snapshot/fetch_error.json`에 시각·경로·오류 기록 → 다음 빌드 띠에 표시 | `scripts/fetch.py` |
| `status.json` 요청 실패(네트워크 끊김·HTTP 오류) | “상태 확인 실패(HTTP 500/네트워크 오류) — 화면은 저장본(2026-53주)으로 동작합니다. [다시 확인]” 버튼 | `src/app.js` (`fetch` 실패 → `.catch`) |
| 응답이 1.5초/4초 초과 | “응답이 느립니다 — 저장본으로 계속 표시 중…” → 4초에 끊고 “4초 넘게 응답 없음 … [다시 확인]” | `src/app.js` (`AbortController`+타이머, `slow`/`error`) |
| 이름 검색 결과 없음 (빈 결과) | “‘ㅇㅇ’와 맞는 동네·업종이 없습니다. 이름의 일부만 넣어 보세요 — 예: ‘성북’, ‘미용’, ‘강남’.” + [검색 지우기] | `UIState.panelHTML("empty", …)` |
| 주소의 `?region`/`?industry`가 잘못됨 | “주소에 있는 동네 ‘abc’를 찾을 수 없습니다 …” 안내 상자 | `UIState.fill(…, "notfound", …)` |
| 위치 권한 거부 / 실패 / 8초 초과 / 미지원 / 75곳 밖 | 각각 다른 문구 + “위 ‘내 동네’에서 직접 고르세요” | `UIState.line(…, "gps-denied|gps-unavailable|gps-timeout|gps-unsupported|gps-outside", …)` |
| 질문이 없는 (동네·업종) ↔ 측정 중 | ‘사각지대’(또는 ‘측정 중’) 도장 + “∅에는 ∅ 질문이 없습니다” + 제안 문장 / 질문 원문 링크 | 즉시 확인 · 동네 페이지 (`hole`/`measured`) |
| 진단서 PNG 저장 실패 | “진단서 그림을 만들지 못했습니다 — 화면을 캡처해 주세요” | `src/app.js` `drawDiagnosisCanvas()` |
| `localStorage`가 막힌 브라우저 | “이 브라우저에서는 저장(localStorage)이 막혀 있어 핀을 남길 수 없습니다 …” | `src/app.js` try/catch |
| 없는 주소 | 404 “그런 동네는 없습니다” + 목록·첫 화면 링크 | `templates/404.html` |

`/methodology/#states`에 같은 표가 있고, `/methodology/#health`에 빌드 점검 7항목의 현재 결과가 있습니다.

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
python3 scripts/build.py                # 정적 HTML 170장 + OG 169장 + SVG 차트 + woff2 5개 + status.json
python3 -m http.server 8000 --directory docs
```

데이터를 새로 받을 때(선택):

```bash
export GENRANK_API_KEY=...              # 환경변수로만. 파일에 저장하지 않음
python3 scripts/fetch.py                # ETag/If-None-Match 캐시, 429/503 재시도, 실패 시 data/snapshot/fetch_error.json
python3 scripts/build_population.py     # data/raw/mois_population_2026-11.csv + centers_nominatim.json → data/population.json
python3 scripts/build.py
```

빌드 첫 회에는 `fonts-src/`에 Noto Serif KR·Noto Sans KR 가변 폰트(Google Fonts, OFL)가 없으면 `scripts/fonts.py`가 필요로 합니다 — `fonts-src/`는 `.gitignore`되어 있어 새로 클론한 곳에서는 아래처럼 받아 주세요 (`.github/workflows/weekly.yml`도 같은 일을 합니다).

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
  index.html                 첫 화면 (10초 진단 · 이번 주 그래프 · 발견 · 사각지대 TOP 10 + SVG 차트 · 지도 · 목록 · 상태)
  r/<slug>/index.html        동네 75장
  u/<key>/index.html         업종 91장
  matrix/index.html          커버리지 매트릭스
  methodology/index.html     방법론·인구·상태 처리·건강 점검
  status.json                빌드 점검 결과 + 다음 갱신
  data/week-diff.json        지난주 스냅샷과의 비교
  data/population.json       인구 계산표 (순위·인구·질문 수·10만 명당·부족·GenRank 링크)
  404.html · robots.txt · sitemap.xml · .nojekyll
  og/*.png                   1200×630 OG 이미지 169장
  assets/                    style.css · app.js · favicon.svg · fonts/*.woff2 (5개)
data/raw/                    GenRank API 응답 원문 + ETag, MOIS 인구 CSV, Nominatim 좌표 JSON
data/population.json         행정안전부 주민등록 인구(75곳) + 출처·기준일·URL + 중심 좌표
data/snapshot/<week_start>/  주간 스냅샷 (snapshot.json, meta.json, week_diff.json)
scripts/fetch.py             API 수집 (ETag, 백오프, 키는 env만, 실패 기록)
scripts/build_population.py  MOIS CSV + Nominatim → population.json (재현 가능)
scripts/model.py             파생 모델 (75 동네 · 91 업종 · 16 분야 · 인구 지수 · 순위 · 제안 문장)
scripts/charts.py            인라인 SVG 차트 (주간 선·막대, TOP 10 막대, 인구×질문 산점도)
scripts/build.py             정적 생성기 (Jinja2 + Pillow OG + 폰트 서브셋 + 상태 점검 + 주간 비교 + sitemap)
scripts/og.py                OG 카드 (Pillow)
scripts/fonts.py             가변 폰트 → 정적 인스턴스 → woff2 서브셋
templates/                   Jinja2 템플릿 (base · index · region · industry · matrix · methodology · 404)
src/                         style.css · app.js (docs/assets로 복사)
fonts-src/                   가변 폰트 + OFL 고지 (.ttf는 .gitignore, 클론 후 받음)
.github/workflows/weekly.yml 주간 갱신 (월 06:00 KST)
```

## 검색 노출 · 정적 생성

- 모든 페이지가 **빌드 때 정적 HTML로 생성**됩니다. 본문은 JS 없이도 첫 HTML에 들어 있습니다. 10초 진단·검색·핀·번들·위치·PNG 저장은 JS 향상이고, JS가 없어도 첫 화면 기본 결과와 동네 페이지마다 묻는 업종·빠진 업종·질문 초안·인구·GenRank 링크가 그대로 있습니다.
- 페이지마다 고유 `<title>`, `<meta name="description">`, `<link rel="canonical">`, `og:image`(1200×630 PNG), `twitter:card`.
- 주소가 따로 있는 것: 동네 75(`/r/<slug>/`), 업종 91(`/u/<key>/`), 매트릭스, 방법론.
- `robots.txt` 허용 + `sitemap.xml` 169 URL. `noindex`는 404뿐.
- **`출처: GenRank.com`** 문구가 모든 페이지 머리말·꼬리말에 보입니다. 측정 주(`2026-53주 · 2026-12-27 측정`), 방법론 버전(v7.2), 인구 출처(행정안전부 2026-11-30)도 함께 적힙니다.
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
| 글꼴 | Noto Serif KR(제목) + Noto Sans KR(본문), OFL 1.1, 쓰인 글자만 woff2 |
| 모바일 | 360–390px 기준 가로 넘침 0, 첫 화면 스크롤 없이 진단 결과, 버튼 44px↑, 본문 16px, 차트는 모바일용 좁은 SVG로 교체 |

## QA (2026-12-27, v3 재제출 전)

- `python3 scripts/build.py` → HTML 170장 · OG 169장 · sitemap 169 URL · `status ok 7/7` · `week_diff yes` · SVG 차트 8개(주간 선 2·막대 2·TOP 10 2·산점도 2)
- 정적 검사: `grk_`/키 흔적 0 · 템플릿 잔여물(`{{`, `{%`) 0 · 첫 화면 HTML에 인구 수치·TOP 10 표·산점도·GenRank 링크·`data-state` 속성 포함
- 브라우저(배포본) 검사: 390px·1440px 첫 화면에서 진단 결과가 스크롤 없이 보임 · 390px 6쪽 가로 넘침 0 · 상태 띠 7/7 · 즉시 진단 전환(성북×미용실 → 사각지대, 강남×미용실 → 측정 중) · 인구 4칸 수치 · 위치 찾기(허용 좌표 → 성북 선택, 거부 → `gps-denied` 문구) · 진단서 PNG(1080×1350) 저장 · 검색 빈 결과(`empty`) · 잘못된 URL(`notfound`) · 핀 복원 · .ics · 번들 · 404
- 상세 결과는 `공모전_준비/GenRank/제출용/2026-12-28_v3_재제출_준비.md`

## 데이터 출처 · 라이선스

- **데이터: 출처 GenRank.com** — GenRank.com API v2 응답. [이용약관](https://www.genrank.com/terms) 3조(데이터 라이선스)에 따라 출처를 밝혀 인용하며, 원 지수 전체를 다시 파는 데이터베이스 사이트로 제공하지 않습니다. AI 추천은 품질·판매 순위가 아닙니다.
- **인구: 행정안전부 주민등록 인구통계** (2026년 11월 말일 기준, 2026-11-30) — https://jumin.mois.go.kr/statMonth.do 월간현황(시군구 이상) CSV. 공공데이터포털·행정안전부 공개 통계이며 출처를 표시하고 인용합니다.
- **위치 좌표: OpenStreetMap Nominatim** — © OpenStreetMap contributors, ODbL 1.0 (`data/raw/centers_nominatim.json`).
- 지도는 실제 행정 경계 데이터가 아닌 **도식 타일 배치**입니다(위치 찾기 좌표만 Nominatim).
- 코드: MIT (`LICENSE`). 글꼴: SIL OFL 1.1 (`fonts-src/OFL-NotoSerifKR.txt`, `fonts-src/OFL-NotoSansKR.txt`).

## 만든 사람 · AI 사용 범위

- **기획 · 검수 · 제출**: 하재언 (참가번호 0755)
- **코드 · 문안 초안**: AI 어시스턴트 **Pickle**(Anthropic Claude 기반)이 데이터 수집 스크립트, 정적 사이트 생성기, 템플릿·CSS·JS, 차트, 문장 초안을 작성했고 사람이 검토·확정했습니다.
- **외부 데이터**: GenRank.com API v2 · 행정안전부 주민등록 인구통계(2026-11-30) · OpenStreetMap Nominatim 좌표(ODbL)
