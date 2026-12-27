/* 묻지 않은 동네 — progressive enhancement (v3)
   0) status probe: read status.json; show slow / error states in the header strip (data-state)
   1) atlas inspector (hover / keyboard focus on a tile) + GenRank source link + population line
   2) 10초 사각지대 진단 (home):
        · 동네 × 업종 → ① 측정 중/사각지대 판정 ② 주민 10만 명당 AI 질문 수 ③ 제안 문장 복사 → GenRank /proposals
        · 내 위치로 10초 진단 (navigator.geolocation → 가장 가까운 동네; 권한 거부/실패/밖 안내)
        · 진단서 이미지 저장 (Canvas PNG 1080×1350)
        · 핀(localStorage) · 지난 방문 비교 · 결과 주소 공유 · .ics 캘린더 · 인쇄 · 이름 검색
   3) region page: proposal composer + proposal bundle
   4) copy / print / png
   All empty / error / GPS states go through one helper (UIState) and carry a data-state attribute.
   Without this script every page still shows its full static content. */
(function () {
  "use strict";

  var $ = function (sel, el) { return (el || document).querySelector(sel); };
  var $$ = function (sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var josa = function (word, withB, withoutB) { var ch = String(word).trim().slice(-1); var code = ch.charCodeAt(0); var has = (code >= 0xAC00 && code <= 0xD7A3) ? ((code - 0xAC00) % 28) > 0 : false; return has ? withB : withoutB; };
  var pad = function (n) { return (n < 10 ? "0" : "") + n; };
  var fmt = function (n) { var v = Math.round(Number(n) || 0); return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ","); };
  var num1 = function (n) { return (Math.round(Number(n) * 10) / 10).toFixed(1); };
  var num2 = function (n) { return (Math.round(Number(n) * 100) / 100).toFixed(2); };
  function readJSON(id) { var el = document.getElementById(id); if (!el) return null; try { return JSON.parse(el.textContent); } catch (e) { return null; } }
  function storeGet(key) { try { var v = window.localStorage.getItem(key); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function storeSet(key, val) { try { window.localStorage.setItem(key, JSON.stringify(val)); return true; } catch (e) { return false; } }
  function storeRemove(key) { try { window.localStorage.removeItem(key); return true; } catch (e) { return false; } }

  /* ---------- UIState: one place for empty / notfound / slow / error / GPS states ---------- */
  var UIState = {
    panelHTML: function (kind, title, body, actionsHTML) {
      var role = (kind === "empty" || kind === "busy" || kind === "ok") ? "status" : "alert";
      return '<div class="state-panel state-' + kind + '" data-state="' + kind + '" role="' + role + '">' +
        '<p class="sp-title">' + esc(title) + '</p>' +
        (body ? '<p class="sp-body">' + body + '</p>' : '') +
        (actionsHTML ? '<div class="sp-actions">' + actionsHTML + '</div>' : '') +
        '</div>';
    },
    fill: function (el, kind, title, body, actionsHTML) {
      if (!el) return;
      el.hidden = false;
      el.setAttribute("data-state", kind);
      el.classList.add("state-panel");
      var all = ["state-empty", "state-notfound", "state-ok", "state-error", "state-slow", "state-busy", "state-gps-denied", "state-gps-unavailable", "state-gps-timeout", "state-gps-unsupported", "state-gps-outside"];
      for (var i = 0; i < all.length; i++) el.classList.remove(all[i]);
      el.classList.add("state-" + kind);
      el.innerHTML = '<p class="sp-title">' + esc(title) + '</p>' +
        (body ? '<p class="sp-body">' + body + '</p>' : '') +
        (actionsHTML ? '<div class="sp-actions">' + actionsHTML + '</div>' : '');
    },
    clear: function (el) { if (!el) return; el.hidden = true; el.removeAttribute("data-state"); el.classList.remove("state-panel"); el.innerHTML = ""; },
    line: function (el, kind, text) {
      if (!el) return;
      if (!text) { el.hidden = true; el.removeAttribute("data-state"); el.textContent = ""; el.className = "quick-status state-line"; return; }
      el.hidden = false;
      el.className = "quick-status state-line state-" + kind;
      el.setAttribute("data-state", kind);
      el.textContent = text;
    }
  };

  /* ---------- 0. status probe (every page) ---------- */
  (function statusProbe() {
    var strip = document.getElementById("status-strip");
    if (!strip) return;
    var txt = document.getElementById("status-text");
    var retry = document.getElementById("status-retry");
    var body = document.body;
    var root = body.getAttribute("data-root") || "";
    var wk = strip.getAttribute("data-week-label") || "";
    var ws = strip.getAttribute("data-week-start") || "";
    var staticOk = strip.classList.contains("status-ok");
    var running = false;
    function set(kind, text) {
      strip.className = "status-strip status-" + kind;
      strip.setAttribute("data-state", kind);
      if (txt) txt.textContent = text;
      if (retry) retry.hidden = (kind === "ok");
    }
    function okText(d) {
      return "데이터 상태 정상 · " + d.week_label + " 스냅샷(" + d.week_start + " 측정) · 점검 " + d.checked_short + " · 항목 " + d.checks_ok + "/" + d.checks_total + " 통과";
    }
    function run() {
      if (running) return;
      running = true;
      if (retry) retry.hidden = true;
      if (!window.fetch) {
        set(staticOk ? "ok" : "error", staticOk ? "데이터 상태 정상(정적 점검) — 이 브라우저는 상태 자동 확인을 지원하지 않습니다." : (txt ? txt.textContent : ""));
        running = false; return;
      }
      var slowTimer = setTimeout(function () {
        set("slow", "응답이 느립니다 — 저장본(" + wk + " · " + ws + " 스냅샷)으로 계속 표시하는 중입니다…");
      }, 1500);
      var ctrl = (typeof AbortController !== "undefined") ? new AbortController() : null;
      var killed = false;
      var hardTimer = setTimeout(function () { killed = true; if (ctrl) ctrl.abort(); }, 4000);
      fetch(root + "status.json?t=" + Date.now(), { cache: "no-store", signal: ctrl ? ctrl.signal : undefined })
        .then(function (r) { if (!r.ok) { var e = new Error("HTTP " + r.status); e.http = r.status; throw e; } return r.json(); })
        .then(function (d) {
          clearTimeout(slowTimer); clearTimeout(hardTimer);
          if (d && d.status === "ok") { set("ok", okText(d)); }
          else {
            var msg = (d && d.messages && d.messages.length) ? d.messages.join(" / ") : "점검 실패";
            set("error", "데이터 점검 실패 — " + msg + " · 화면은 " + wk + " 스냅샷으로 표시 중입니다.");
          }
          running = false;
        })
        .catch(function (err) {
          clearTimeout(slowTimer); clearTimeout(hardTimer);
          var why = killed ? "4초 넘게 응답 없음" : (err && err.http ? "HTTP " + err.http : "네트워크 오류");
          set("error", "상태 확인 실패(" + why + ") — 화면은 저장본(" + wk + " · " + ws + " 스냅샷)으로 동작합니다. 아래 [다시 확인]을 눌러 주세요.");
          running = false;
        });
    }
    if (retry) retry.addEventListener("click", run);
    run();
  })();

  /* ---------- copy / print ---------- */
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.top = "-1000px"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    var ok = false; try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    document.body.removeChild(ta); return ok;
  }
  var copyTimers = new WeakMap();
  function flash(btn, ok, okText, failText) {
    var orig = btn.getAttribute("data-label") || btn.textContent;
    btn.setAttribute("data-label", orig);
    btn.textContent = ok ? okText : failText;
    btn.classList.toggle("is-copied", ok);
    clearTimeout(copyTimers.get(btn));
    copyTimers.set(btn, setTimeout(function () { btn.textContent = orig; btn.classList.remove("is-copied"); }, 2600));
  }
  document.addEventListener("click", function (e) {
    var btn = e.target.closest ? e.target.closest("[data-copy]") : null;
    if (btn) {
      var target = $(btn.getAttribute("data-copy"));
      if (!target) return;
      var text = (target.textContent || "").trim();
      if (!text) return;
      copyText(text).then(function (ok) { flash(btn, ok, "복사됨 — 붙여넣기", "복사 실패 — 길게 눌러 복사"); });
      return;
    }
    var pr = e.target.closest ? e.target.closest("[data-print]") : null;
    if (pr) { try { window.print(); } catch (err) {} }
  });

  var GAP = readJSON("gap-data");

  /* ---------- 1. atlas inspector ---------- */
  var ATLAS = readJSON("atlas-data");
  var inspect = $("#inspect");
  if (ATLAS && inspect) {
    var iv = {
      short: $("#ins-short"), full: $("#ins-full"), count: $("#ins-count"), missing: $("#ins-missing"), pop: $("#ins-pop"),
      pub: $("#ins-pub"), miss: $("#ins-miss"), link: $("#ins-link"), gr: $("#ins-gr"), dots: $$("#ins-dots .dot")
    };
    var activeTile = null;
    function setInspect(slug) {
      var a = ATLAS[slug]; if (!a) return;
      if (iv.short) iv.short.textContent = a.short;
      if (iv.full) iv.full.textContent = a.full;
      if (iv.count) iv.count.textContent = a.count;
      if (iv.missing) iv.missing.textContent = a.missing;
      if (iv.pop) iv.pop.textContent = " · 주민 " + fmt(a.pop) + "명 · 10만 명당 " + num2(a.dens) + "개";
      if (iv.pub) iv.pub.textContent = "발행 기준 통과 " + a.published + "쌍 · 공개 전 " + a.unpublished + "쌍";
      if (iv.miss) {
        if (a.missing === 0) iv.miss.textContent = "91개 업종을 모두 묻습니다. 빠진 업종이 없습니다.";
        else if (a.miss && a.miss.length) {
          iv.miss.textContent = "가장 널리 묻는데 여기 없는 업종 — " + a.miss.map(function (m) { return m[0] + "(" + m[1] + "개 동네)"; }).join(", ") + (a.missMore > 0 ? " 외 " + a.missMore + "개" : "");
        } else iv.miss.textContent = "빠진 업종 " + a.missing + "개";
      }
      if (iv.link) { iv.link.href = (GAP ? GAP.root : "") + "r/" + slug + "/"; iv.link.textContent = a.short + " 동네 페이지 보기 →"; }
      if (iv.gr) {
        iv.gr.href = "https://www.genrank.com/ko-kr/r/" + slug;
        iv.gr.textContent = "GenRank.com 지역 지수 원문 — " + slug + " ↗";
      }
      var reg = GAP && GAP.regions ? GAP.regions[slug] : null;
      if (reg && iv.dots.length) {
        var have = {};
        reg.l.forEach(function (l) { have[GAP.industries[l[0]][0]] = true; });
        iv.dots.forEach(function (d) { d.classList.toggle("on", !!have[d.getAttribute("data-k")]); });
      }
      if (activeTile) activeTile.classList.remove("is-active");
      activeTile = document.querySelector('.tile[data-slug="' + slug + '"]');
      if (activeTile) activeTile.classList.add("is-active");
    }
    $$(".tile[data-slug]").forEach(function (t) {
      var slug = t.getAttribute("data-slug");
      t.addEventListener("mouseenter", function () { setInspect(slug); });
      t.addEventListener("focus", function () { setInspect(slug); });
    });
    (function () {
      var d = $("#ins-link");
      if (d) {
        var m = d.getAttribute("href").match(/r\/([^\/]+)\//);
        if (m) { activeTile = document.querySelector('.tile[data-slug="' + m[1] + '"]'); if (activeTile) activeTile.classList.add("is-active"); }
      }
    })();
  }

  /* ---------- 2. 10초 사각지대 진단 (home) ---------- */
  var qRegion = $("#q-region"), qIndustry = $("#q-industry"), qOut = $("#quick-out");
  if (GAP && qRegion && qIndustry && qOut) {
    var PIN_KEY = "unm.pin.v1", VISIT_KEY = "unm.visit.v1";
    var INDEX = {};
    for (var ii = 0; ii < GAP.industries.length; ii++) INDEX[GAP.industries[ii][0]] = ii;
    var ROOT = GAP.root || "";
    var GR = GAP.gr || "https://www.genrank.com/ko-kr";
    var P = GAP.pop || { nationalDensity: 7.03, asOf: "2026-11-30", asOfLabel: "2026년 11월 말일 기준" };
    var NAT = P.nationalDensity;

    /* preload the fonts used by the diagnosis canvas */
    if (document.fonts && document.fonts.load) {
      ["900 60px \"Noto Serif KR\"", "700 60px \"Noto Serif KR\"", "400 24px \"Noto Sans KR\"", "500 24px \"Noto Sans KR\"", "700 24px \"Noto Sans KR\""].forEach(function (f) {
        try { document.fonts.load(f, "가나다 성북 미용실 0123"); } catch (e) {}
      });
    }

    function indOf(key) { return INDEX[key] !== undefined ? GAP.industries[INDEX[key]] : null; }

    /* one diagnosis model shared by the result panel and the PNG card */
    function diagnosis(slug, key) {
      var r = GAP.regions[slug], idx = INDEX[key];
      if (!r || idx === undefined) return null;
      var ind = GAP.industries[idx];
      var hit = null;
      for (var j = 0; j < r.l.length; j++) { if (r.l[j][0] === idx) { hit = r.l[j]; break; } }
      var name = ind[1], prop = ind[2], cov = ind[3];
      return {
        r: r, slug: slug, key: key, idx: idx, name: name, prop: prop, cov: cov, field: ind[4],
        hit: hit, hole: !hit, missingCount: GAP.stats.regions - cov,
        proposal: r.short + " " + prop + " 추천해 줘",
        qUrl: GR + "/q/" + key + "--" + slug,
        cUrl: GR + "/c/" + key,
        crUrl: GR + "/c/" + key + "/r/" + slug,
        rUrl: GR + "/r/" + slug
      };
    }

    function coverageLine(d) {
      if (d.hit) return GAP.stats.regions + "개 동네 가운데 " + d.name + josa(d.name, "을", "를") + " 묻는 곳은 " + d.cov + "곳입니다.";
      if (d.cov === 0) return "아직 " + GAP.stats.regions + "개 동네 어디도 이 업종을 묻지 않습니다.";
      if (d.missingCount === 1) return GAP.stats.regions + "개 동네 가운데 " + d.cov + "곳이 묻고 — 이 동네만 빠졌습니다.";
      return GAP.stats.regions + "개 동네 가운데 " + d.cov + "곳이 묻고 " + d.missingCount + "곳이 빠졌습니다.";
    }

    function measureHTML(d) {
      var r = d.r;
      var popSub = "행정안전부 " + P.asOf + " · " + (r.popMethod === "sum" ? "광주 5개 구 합" : r.mois);
      var rankTxt = GAP.stats.regions + "곳 중 " + r.densRankHigh + "위" + (r.densRank === 1 ? " (가장 낮음)" : "");
      var def = r.deficit;
      var deficitCell = def > 0
        ? '<div><dt>전국 기준선보다</dt><dd class="is-low">' + num1(def) + '개 부족</dd><span class="fm-sub">기준선이면 ' + num1(r.exp) + '개 · 실제 ' + r.count + '개 · ' + num2(r.dens / NAT) + '배</span></div>'
        : '<div><dt>전국 기준선보다</dt><dd class="is-high">' + num1(Math.abs(def)) + '개 많음</dd><span class="fm-sub">기준선이면 ' + num1(r.exp) + '개 · 실제 ' + r.count + '개 · ' + num2(r.dens / NAT) + '배</span></div>';
      return '<p class="fo-step fo-step2">② 인구 대비 불균형 — 주민 10만 명당 AI 업종 질문 수</p>' +
        '<dl class="fo-measure" id="fo-measure">' +
        '<div><dt>주민등록 인구</dt><dd>' + fmt(r.pop) + '명</dd><span class="fm-sub">' + esc(popSub) + '</span></div>' +
        '<div><dt>이 동네 질문 업종</dt><dd>' + r.count + '개 / ' + GAP.stats.industries + '개</dd><span class="fm-sub">GenRank.com 지역 지수 ' + esc(GAP.week.label) + '</span></div>' +
        '<div><dt>주민 10만 명당</dt><dd>' + num2(r.dens) + '개</dd><span class="fm-sub">전국 기준선 ' + num2(NAT) + '개 · ' + esc(rankTxt) + '</span></div>' +
        deficitCell +
        '</dl>';
    }

    function finderHTML(slug, key) {
      var d = diagnosis(slug, key);
      if (!d) return UIState.panelHTML("empty", "고른 동네·업종을 찾지 못했습니다.", "목록에서 다시 골라 주세요. 75개 동네·91개 업종 가운데 하나를 고르면 진단이 바로 나옵니다.");
      var r = d.r, name = d.name, prop = d.prop;
      var h = "";
      if (d.hit) {
        h += '<p class="fo-head"><span class="fo-step">① 판정</span><span class="stamp stamp-ok">측정 중</span><span class="fo-title" id="fo-title">' + esc(r.short) + "에는 " + esc(name) + " 질문이 있습니다.</span></p>";
        h += '<p class="fo-body" id="fo-body">GenRank.com 지역 지수(' + esc(GAP.week.label) + " · " + esc(GAP.week.start) + " 측정)에 " + esc(r.full) + "의 ‘" + esc(name) + "’ 질문이 있습니다. 질문 문장은 ‘" + esc(r.short + " " + prop + " 추천해 줘") + "’ 꼴이고, 측정 " + d.hit[2] + "주 · " + (d.hit[1] ? "발행 기준 통과" : "발행 기준 미통과") + "입니다. " + esc(coverageLine(d)) + "</p>";
        h += measureHTML(d);
        h += '<div class="draft-actions draft-actions-hit"><a class="btn btn-ink" href="' + d.qUrl + '" target="_blank" rel="noopener">GenRank 질문 원문 →</a><a class="btn btn-ghost" href="' + d.crUrl + '" target="_blank" rel="noopener">GenRank 지역 결과 →</a><button type="button" class="btn btn-ghost" data-png>진단서 이미지 저장(PNG)</button></div>';
        h += '<p class="fo-src"><span class="fo-src-h">GenRank.com 원문</span><a href="' + d.qUrl + '" target="_blank" rel="noopener">질문 원문 ‘' + esc(r.short + " " + prop + " 추천해 줘") + '’ ↗</a><a href="' + d.crUrl + '" target="_blank" rel="noopener">' + esc(r.short) + " " + esc(name) + ' 지역 결과 ↗</a><a href="' + d.cUrl + '" target="_blank" rel="noopener">' + esc(name) + ' 업종 지수 ↗</a><a href="' + d.rUrl + '" target="_blank" rel="noopener">' + esc(r.short) + " 지역 지수 ↗</a></p>";
        h += '<p class="fo-links" id="fo-links"><a href="' + ROOT + "r/" + slug + '/">' + esc(r.short) + ' 동네 페이지</a> · <a href="' + ROOT + "u/" + key + '/">' + esc(name) + " 업종 페이지</a></p>";
      } else {
        h += '<p class="fo-head"><span class="fo-step">① 판정</span><span class="stamp stamp-gap">사각지대</span><span class="fo-title" id="fo-title">' + esc(r.short) + "에는 " + esc(name) + " 질문이 없습니다.</span></p>";
        h += '<p class="fo-body" id="fo-body">GenRank.com 지역 지수(' + esc(GAP.week.label) + " · " + esc(GAP.week.start) + " 측정)에 " + esc(r.full) + "의 ‘" + esc(name) + "’ 질문은 없습니다. " + esc(coverageLine(d)) + "</p>";
        h += measureHTML(d);
        h += '<div class="draft" id="fo-draft"><p class="draft-label">③ GenRank.com 질문 제안에 붙일 문장 — 복사해서 바로 접수</p><p class="draft-text" id="draft-text">' + esc(d.proposal) + '</p><div class="draft-actions"><button type="button" class="btn btn-ink" data-copy="#draft-text">문장 복사</button><a class="btn btn-proposals" href="' + GR + '/proposals" target="_blank" rel="noopener">GenRank.com 질문 제안으로 →</a><button type="button" class="btn btn-ghost" data-png>진단서 이미지 저장(PNG)</button></div></div>';
        h += '<p class="fo-src"><span class="fo-src-h">GenRank.com 원문</span><a href="' + d.cUrl + '" target="_blank" rel="noopener">' + esc(name) + ' 업종 지수 ↗</a><a href="' + d.cUrl + '#regions" target="_blank" rel="noopener">' + esc(name) + ' 지역별 결과 ↗</a><a href="' + d.rUrl + '" target="_blank" rel="noopener">' + esc(r.short) + ' 지역 지수 ↗</a><a href="' + GR + '/proposals" target="_blank" rel="noopener">질문 제안 ↗</a></p>';
        h += '<p class="fo-links" id="fo-links"><a href="' + ROOT + "r/" + slug + '/">' + esc(r.short) + ' 동네 페이지</a> · <a href="' + ROOT + "u/" + key + '/">' + esc(name) + " 업종 페이지</a></p>";
        if (r.miss && r.miss.length) {
          h += '<p class="fo-miss">가장 널리 묻는데 여기 없는 업종 — ' + r.miss.map(function (m) { return esc(m[1]) + "(" + m[3] + "개 동네)"; }).join(", ") + (r.missing > r.miss.length ? " 외 " + (r.missing - r.miss.length) + "개" : "") + "</p>";
        }
      }
      var avgLabel, avgVal;
      if (r.province === "서울특별시") { avgLabel = "서울 25개 구 평균 " + GAP.stats.seoulAvg + "개"; avgVal = GAP.stats.seoulAvg; }
      else { avgLabel = "전국 평균 " + GAP.stats.mean + "개"; avgVal = GAP.stats.mean; }
      var diff = Math.round((r.count - avgVal) * 10) / 10;
      var diag = "전국 " + GAP.stats.regions + "곳 중 " + r.rank + "위";
      if (r.seoulRank) diag += " · 서울 25개 구 중 " + r.seoulRank + "위";
      diag += " · " + avgLabel + " 대비 " + (diff >= 0 ? "+" : "") + diff + "개";
      diag += " · " + GAP.stats.fieldsLen + "개 분야 중 " + r.emptyFields + "개 분야가 통째로 빔";
      h += '<p class="fo-diag" id="fo-diag">' + esc(diag) + "</p>";
      return h;
    }

    function currentPin() { return { slug: qRegion.value, key: qIndustry.value }; }
    function samePin(a, b) { return !!(a && b && a.slug === b.slug && a.key === b.key); }

    function updatePinUI() {
      var btn = $("#pin-toggle"), st = $("#pin-status");
      var cur = currentPin();
      var p = storeGet(PIN_KEY);
      var on = samePin(cur, p);
      if (btn) { btn.setAttribute("aria-pressed", on ? "true" : "false"); btn.textContent = on ? "★ 핀 저장됨 — 누르면 해제" : "★ 핀 저장"; }
      if (st) {
        if (on) {
          st.textContent = "핀 저장됨 — " + GAP.regions[cur.slug].short + " × " + GAP.industries[INDEX[cur.key]][1] + " · 다음 방문 때 이 자리에서 먼저 보여 줍니다.";
          st.classList.remove("is-error");
        } else if (p && GAP.regions[p.slug] && INDEX[p.key] !== undefined) {
          st.textContent = "저장된 핀: " + GAP.regions[p.slug].short + " × " + GAP.industries[INDEX[p.key]][1] + " (지금 고른 조합은 아직 핀 아님)";
          st.classList.remove("is-error");
        } else {
          st.textContent = "‘★ 핀 저장’을 누르면 이 동네·업종을 이 브라우저에 저장합니다(서버 전송 없음).";
          st.classList.remove("is-error");
        }
      }
    }

    function updateVisitStatus() {
      var el = $("#visit-status"); if (!el) return;
      var v = storeGet(VISIT_KEY);
      var cur = currentPin();
      var r = GAP.regions[cur.slug];
      if (!v) { el.textContent = ""; return; }
      var parts = [];
      if (v.week && v.week !== GAP.week.label) {
        var before = v.counts ? v.counts[cur.slug] : undefined;
        if (typeof before === "number") {
          var d = r.count - before;
          parts.push("지난 방문(" + v.week + ") 때 이 동네는 " + before + "개 업종이었습니다. 지금 " + r.count + "개" + (d === 0 ? " — 변화 없음." : " (" + (d > 0 ? "+" : "") + d + ")."));
        }
      } else if (v.week === GAP.week.label) {
        parts.push("이번 주(" + GAP.week.label + ") 스냅샷을 " + (v.at || "이전에") + " 확인했습니다.");
      }
      var ch = (GAP.changes && GAP.changes[cur.slug]) ? GAP.changes[cur.slug] : [];
      var mine = ch.filter(function (c) { return c[0] === cur.key; });
      if (mine.length) {
        parts.push("이번 주 이 조합: " + (mine[0][2] > 0 ? "지난주 미통과 → 이번 주 발행 기준 통과." : "지난주 통과 → 이번 주 발행 기준 미통과."));
      } else if (ch.length) {
        parts.push("이번 주 이 동네에서 바뀐 쌍 " + ch.length + "개: " + ch.slice(0, 5).map(function (c) { return c[1] + (c[2] > 0 ? " 통과" : " 미통과"); }).join(", ") + (ch.length > 5 ? " 외 " + (ch.length - 5) + "개" : "") + ".");
      }
      parts.push("다음 자동 갱신 " + GAP.nextUpdateLabel + " — 그날 다시 오시면 내 동네·내 업종의 판정이 바뀌었는지 먼저 보여 드립니다.");
      el.textContent = parts.join(" ");
    }

    function recordVisit() {
      var counts = {}, ks = Object.keys(GAP.regions);
      for (var i = 0; i < ks.length; i++) counts[ks[i]] = GAP.regions[ks[i]].count;
      var now = new Date();
      var at = (now.getMonth() + 1) + "/" + now.getDate() + " " + pad(now.getHours()) + ":" + pad(now.getMinutes());
      storeSet(VISIT_KEY, { at: at, week: GAP.week.label, counts: counts });
    }

    function shareUrl() {
      return location.origin + location.pathname + "?region=" + encodeURIComponent(qRegion.value) + "&industry=" + encodeURIComponent(qIndustry.value) + "#mycheck";
    }

    function renderQuick() {
      var d = diagnosis(qRegion.value, qIndustry.value);
      qOut.innerHTML = finderHTML(qRegion.value, qIndustry.value);
      qOut.setAttribute("data-state", d ? (d.hit ? "measured" : "hole") : "empty");
      qOut.setAttribute("data-region", qRegion.value);
      qOut.setAttribute("data-industry", qIndustry.value);
      updatePinUI();
      updateVisitStatus();
    }

    qRegion.addEventListener("change", renderQuick);
    qIndustry.addEventListener("change", renderQuick);

    /* URL parameters + pin */
    var notice = $("#url-notice");
    var params = new URLSearchParams(location.search);
    var pr = params.get("region"), pi = params.get("industry");
    var bad = [];
    if (pr) { if (GAP.regions[pr]) qRegion.value = pr; else bad.push("동네 ‘" + pr + "’"); }
    if (pi) { if (INDEX[pi] !== undefined) qIndustry.value = pi; else bad.push("업종 ‘" + pi + "’"); }
    if (bad.length) {
      UIState.fill(notice, "notfound", "주소에 있는 " + bad.join("·") + "를 찾을 수 없습니다.",
        "75개 동네·" + GAP.stats.industries + "개 업종 가운데 하나를 고르거나 아래 ‘이름으로 찾기’로 찾아보세요. 지금은 기본값(또는 핀)으로 진단을 보여 드립니다.");
    } else {
      UIState.clear(notice);
    }
    var pinOnLoad = storeGet(PIN_KEY);
    if (!pr && !pi && pinOnLoad && GAP.regions[pinOnLoad.slug] && INDEX[pinOnLoad.key] !== undefined) {
      qRegion.value = pinOnLoad.slug;
      qIndustry.value = pinOnLoad.key;
    }

    var pinBtn = $("#pin-toggle");
    if (pinBtn) {
      pinBtn.addEventListener("click", function () {
        var cur = currentPin();
        var p = storeGet(PIN_KEY);
        if (samePin(cur, p)) {
          storeRemove(PIN_KEY);
        } else {
          var ok = storeSet(PIN_KEY, { slug: cur.slug, key: cur.key, at: Date.now() });
          var st = $("#pin-status");
          if (!ok && st) {
            st.textContent = "이 브라우저에서는 저장(localStorage)이 막혀 있어 핀을 남길 수 없습니다. [결과 주소 복사]로 주소를 보관하세요.";
            st.classList.add("is-error");
            return;
          }
        }
        updatePinUI();
      });
    }

    var shareBtn = $("#share-btn");
    if (shareBtn) {
      shareBtn.addEventListener("click", function () {
        copyText(shareUrl()).then(function (ok) { flash(shareBtn, ok, "결과 주소 복사됨", "복사 실패 — 주소창에서 복사해 주세요"); });
      });
    }

    function download(name, mime, text) {
      try {
        var blob = new Blob([text], { type: mime });
        var a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = name;
        document.body.appendChild(a);
        a.click();
        setTimeout(function () { try { URL.revokeObjectURL(a.href); a.remove(); } catch (e) {} }, 1500);
        return true;
      } catch (e) { return false; }
    }
    function buildICS() {
      var start = new Date(GAP.nextUpdate);
      var end = new Date(start.getTime() + 30 * 60000);
      function z(d) { return d.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z"; }
      var cur = currentPin();
      var r = GAP.regions[cur.slug];
      var nm = GAP.industries[INDEX[cur.key]][1];
      var url = shareUrl();
      return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//unasked-neighborhood//KO", "CALSCALE:GREGORIAN",
        "BEGIN:VEVENT",
        "UID:unm-" + GAP.nextUpdate.slice(0, 10) + "-" + cur.slug + "@adqwzx.github.io",
        "DTSTAMP:" + z(new Date()),
        "DTSTART:" + z(start), "DTEND:" + z(end),
        "SUMMARY:묻지 않은 동네 — " + r.short + " × " + nm + " 주간 확인",
        "DESCRIPTION:GenRank.com 지역 지수 " + GAP.week.label + " 스냅샷 이후 새 측정 주가 반영됐는지 확인합니다. " + url,
        "URL:" + url,
        "BEGIN:VALARM", "TRIGGER:-PT15M", "ACTION:DISPLAY", "DESCRIPTION:묻지 않은 동네 주간 확인", "END:VALARM",
        "END:VEVENT", "END:VCALENDAR"].join("\r\n");
    }
    $$("[data-ics]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var ok = download("unasked-neighborhood-weekly.ics", "text/calendar;charset=utf-8", buildICS());
        flash(btn, ok, "내려받음 — .ics 파일 열기", "내려받기 실패 — 브라우저가 파일 저장을 막았습니다");
      });
    });

    /* ---------- geolocation: "내 위치로 10초 진단" ---------- */
    var geoBtn = $("#geo-btn"), geoStatus = $("#geo-status");
    function distKm(lat1, lon1, lat2, lon2) {
      var R = 6371, toRad = Math.PI / 180;
      var dLat = (lat2 - lat1) * toRad, dLon = (lon2 - lon1) * toRad;
      var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
      return 2 * R * Math.asin(Math.sqrt(Math.min(1, a)));
    }
    function nearestRegion(lat, lon) {
      var best = null, bestD = Infinity, ks = Object.keys(GAP.regions);
      for (var i = 0; i < ks.length; i++) {
        var c = GAP.regions[ks[i]].c;
        if (!c) continue;
        var d = distKm(lat, lon, c[0], c[1]);
        if (d < bestD) { bestD = d; best = ks[i]; }
      }
      return best ? { slug: best, km: bestD } : null;
    }
    if (geoBtn) {
      geoBtn.addEventListener("click", function () {
        if (!navigator.geolocation) {
          UIState.line(geoStatus, "gps-unsupported", "이 브라우저는 위치 기능을 지원하지 않습니다 — 위 ‘내 동네’에서 직접 고르세요. 위치 없이도 진단은 그대로 쓸 수 있습니다.");
          return;
        }
        geoBtn.disabled = true;
        geoBtn.textContent = "위치 확인 중…";
        UIState.line(geoStatus, "busy", "위치 권한을 묻는 중입니다… 브라우저가 허용하면 가장 가까운 동네를 고릅니다.");
        navigator.geolocation.getCurrentPosition(function (pos) {
          geoBtn.disabled = false;
          geoBtn.textContent = "◎ 내 위치로 10초 진단";
          var n = nearestRegion(pos.coords.latitude, pos.coords.longitude);
          if (!n) {
            UIState.line(geoStatus, "gps-unavailable", "가까운 동네를 찾지 못했습니다 — 위 ‘내 동네’에서 직접 고르세요.");
            return;
          }
          qRegion.value = n.slug;
          renderQuick();
          var r = GAP.regions[n.slug];
          if (n.km > 40) {
            UIState.line(geoStatus, "gps-outside", "내 위치에서 가장 가까운 75개 동네는 " + r.short + " (약 " + Math.round(n.km) + "km) — 75개 동네 밖입니다. 위 ‘내 동네’에서 직접 골라 주세요.");
          } else {
            UIState.line(geoStatus, "ok", "내 위치에서 가장 가까운 동네 — " + r.short + " (약 " + (n.km < 10 ? n.km.toFixed(1) : Math.round(n.km)) + "km)로 골랐습니다. 다른 동네라면 위에서 바꾸세요.");
          }
        }, function (err) {
          geoBtn.disabled = false;
          geoBtn.textContent = "◎ 내 위치로 10초 진단";
          if (err && err.code === 1) {
            UIState.line(geoStatus, "gps-denied", "위치 권한이 거부됐습니다 — 브라우저 주소창의 위치 권한을 허용하거나, 위 ‘내 동네’에서 직접 고르세요. 위치 없이도 진단은 그대로 쓸 수 있습니다.");
          } else if (err && err.code === 3) {
            UIState.line(geoStatus, "gps-timeout", "위치 확인이 8초 안에 끝나지 않았습니다 — 다시 누르거나 위 ‘내 동네’에서 직접 고르세요.");
          } else {
            UIState.line(geoStatus, "gps-unavailable", "지금 위치를 확인할 수 없습니다 — 잠시 뒤 다시 누르거나 위 ‘내 동네’에서 직접 고르세요.");
          }
        }, { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 });
      });
    }

    /* ---------- diagnosis card (Canvas PNG 1080×1350) ---------- */
    var C_W = 1080, C_H = 1350;
    var INK = "#16150f", INK2 = "#3d3a2c", INK3 = "#6d6956", HAIR = "#c8c1ac", VERM = "#bf3625", PAPER = "#f3efe4", PAPER_DEEP = "#e8e1cd";
    var SERIF = '"Noto Serif KR", serif', SANS = '"Noto Sans KR", -apple-system, sans-serif';
    function wrapLines(ctx, text, maxW) {
      var words = String(text).split(/\s+/), lines = [], cur = "";
      for (var i = 0; i < words.length; i++) {
        var t = cur ? cur + " " + words[i] : words[i];
        if (ctx.measureText(t).width <= maxW || !cur) cur = t;
        else { lines.push(cur); cur = words[i]; }
      }
      if (cur) lines.push(cur);
      return lines;
    }
    function drawDiagnosisCanvas(d) {
      var canvas = document.createElement("canvas");
      canvas.width = C_W; canvas.height = C_H;
      var ctx = canvas.getContext && canvas.getContext("2d");
      if (!ctx) return null;
      var r = d.r;
      try {
        ctx.textBaseline = "alphabetic";
        ctx.fillStyle = PAPER; ctx.fillRect(0, 0, C_W, C_H);
        ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.strokeRect(40, 40, C_W - 80, C_H - 80);

        /* header */
        ctx.textAlign = "left"; ctx.fillStyle = INK; ctx.font = '900 44px ' + SERIF;
        ctx.fillText("묻지 않은 동네", 76, 108);
        ctx.textAlign = "right"; ctx.fillStyle = INK2; ctx.font = '500 22px ' + SANS;
        ctx.fillText("GenRank.com 지역 지수 " + GAP.week.label + " · " + GAP.week.start + " 측정", C_W - 76, 104);
        ctx.textAlign = "left"; ctx.fillStyle = INK; ctx.fillRect(76, 126, C_W - 152, 3);
        ctx.fillStyle = INK3; ctx.font = '700 25px ' + SANS;
        ctx.fillText("상가 계약·간판 전날, 1인 매장 사장님 10초 진단", 76, 176);

        /* title block, up to 2 lines, leaving room for the stamp */
        var title = r.short + " × " + d.name;
        var maxTitleW = 716;
        var tpx = 90, tlines = [];
        while (tpx >= 48) {
          ctx.font = '900 ' + tpx + 'px ' + SERIF;
          tlines = wrapLines(ctx, title, maxTitleW);
          var okWidth = true;
          for (var z = 0; z < tlines.length; z++) if (ctx.measureText(tlines[z]).width > maxTitleW) okWidth = false;
          if (tlines.length <= 2 && okWidth) break;
          tpx -= 4;
        }
        if (tlines.length > 2) tlines = tlines.slice(0, 2);
        var ty = 258;
        ctx.fillStyle = INK; ctx.font = '900 ' + tpx + 'px ' + SERIF;
        for (var li = 0; li < tlines.length; li++) { ctx.fillText(tlines[li], 76, ty); ty += Math.round(tpx * 1.12); }
        var subY = ty - Math.round(tpx * 1.12) + 46;
        ctx.fillStyle = INK3; ctx.font = '500 27px ' + SANS;
        var subTxt = r.full + " · " + d.field;
        var subPx = 27;
        ctx.font = '500 ' + subPx + 'px ' + SANS;
        while (subPx > 16 && ctx.measureText(subTxt).width > C_W - 152) { subPx -= 1; ctx.font = '500 ' + subPx + 'px ' + SANS; }
        ctx.fillText(subTxt, 76, subY);

        /* stamp */
        ctx.save();
        ctx.translate(913, 236); ctx.rotate(-5 * Math.PI / 180);
        if (d.hit) {
          ctx.fillStyle = INK; ctx.fillRect(-95, -45, 190, 90);
          ctx.fillStyle = PAPER; ctx.textAlign = "center"; ctx.font = '900 42px ' + SERIF; ctx.fillText("측정 중", 0, 15);
        } else {
          ctx.strokeStyle = VERM; ctx.lineWidth = 5; ctx.strokeRect(-95, -45, 190, 90);
          ctx.fillStyle = VERM; ctx.textAlign = "center"; ctx.font = '900 42px ' + SERIF; ctx.fillText("사각지대", 0, 15);
        }
        ctx.restore();

        /* statement */
        var sRule = subY + 28;
        ctx.fillStyle = INK; ctx.fillRect(76, sRule, C_W - 152, 3);
        var stmt = d.hit ? (r.short + "에는 " + d.name + " 질문이 있습니다.") : (r.short + "에는 " + d.name + " 질문이 없습니다.");
        ctx.fillStyle = INK; ctx.font = '700 42px ' + SERIF;
        var slines = wrapLines(ctx, stmt, C_W - 152).slice(0, 2);
        var sy = sRule + 54;
        for (var si = 0; si < slines.length; si++) { ctx.fillText(slines[si], 76, sy); sy += 54; }
        var afterStmt = sy - 54;

        /* metrics 2 × 2 */
        var mTop = afterStmt + 30, cellH = 132, cellW = (C_W - 152) / 2;
        ctx.strokeStyle = INK; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(76, mTop); ctx.lineTo(C_W - 76, mTop); ctx.stroke();
        ctx.strokeStyle = HAIR; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(76, mTop + cellH); ctx.lineTo(C_W - 76, mTop + cellH); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(76 + cellW, mTop); ctx.lineTo(76 + cellW, mTop + cellH * 2); ctx.stroke();
        ctx.strokeStyle = INK; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(76, mTop + cellH * 2); ctx.lineTo(C_W - 76, mTop + cellH * 2); ctx.stroke();
        var def = r.deficit;
        var cells = [
          { k: "주민등록 인구", v: fmt(r.pop) + "명", s: "행정안전부 " + P.asOf + " · " + (r.popMethod === "sum" ? "광주 5개 구 합" : r.mois) },
          { k: "이 동네 질문 업종", v: r.count + "개 / " + GAP.stats.industries + "개", s: "GenRank.com 지역 지수 " + GAP.week.label },
          { k: "주민 10만 명당 질문 수", v: num2(r.dens) + "개", s: "전국 기준선 " + num2(NAT) + "개 · " + GAP.stats.regions + "곳 중 " + r.densRankHigh + "위" },
          { k: "전국 기준선보다", v: def > 0 ? num1(def) + "개 부족" : num1(Math.abs(def)) + "개 많음", s: "기준선이면 " + num1(r.exp) + "개 · 실제 " + r.count + "개", low: def > 0 }
        ];
        for (var ci = 0; ci < 4; ci++) {
          var col = ci % 2, row = Math.floor(ci / 2);
          var cx = 76 + col * cellW + (col ? 24 : 0), cy = mTop + row * cellH;
          ctx.textAlign = "left";
          ctx.fillStyle = INK3; ctx.font = '500 21px ' + SANS; ctx.fillText(cells[ci].k, cx, cy + 32);
          ctx.fillStyle = cells[ci].low ? VERM : INK; ctx.font = '900 48px ' + SERIF; ctx.fillText(cells[ci].v, cx, cy + 88);
          ctx.fillStyle = INK3; ctx.font = '400 19px ' + SANS; ctx.fillText(cells[ci].s, cx, cy + 118);
        }
        var mBottom = mTop + cellH * 2;
        ctx.fillStyle = INK2; ctx.font = '500 27px ' + SANS;
        var defLine = def > 0
          ? ("전국 기준선이면 " + num1(r.exp) + "개여야 할 질문이 " + num1(def) + "개 부족합니다 (" + num2(r.dens / NAT) + "배).")
          : ("전국 기준선(" + num1(r.exp) + "개)보다 " + num1(Math.abs(def)) + "개 많습니다 (" + num2(r.dens / NAT) + "배).");
        ctx.fillText(defLine, 76, mBottom + 48);

        /* proposal / source block */
        var dRule = mBottom + 48 + 32;
        ctx.fillStyle = INK; ctx.fillRect(76, dRule, C_W - 152, 2);
        if (!d.hit) {
          ctx.fillStyle = INK3; ctx.font = '700 22px ' + SANS;
          ctx.fillText("③ GenRank.com 질문 제안에 붙일 문장 — 복사해서 바로 접수", 76, dRule + 40);
          ctx.fillStyle = INK;
          var ppx = 64; ctx.font = '900 ' + ppx + 'px ' + SERIF;
          while (ppx > 34 && ctx.measureText(d.proposal).width > C_W - 152) { ppx -= 2; ctx.font = '900 ' + ppx + 'px ' + SERIF; }
          ctx.fillText(d.proposal, 76, dRule + 40 + 70);
          ctx.fillStyle = INK2; ctx.font = '500 24px ' + SANS;
          ctx.fillText("→ genrank.com/ko-kr/proposals 에 붙여넣기", 76, dRule + 40 + 70 + 52);
        } else {
          ctx.fillStyle = INK3; ctx.font = '700 22px ' + SANS;
          ctx.fillText("① 측정 중 — GenRank.com 원문", 76, dRule + 40);
          ctx.fillStyle = INK2; ctx.font = '500 23px ' + SANS;
          ctx.fillText("질문 원문  " + GR.replace("https://www.", "") + "/q/" + d.key + "--" + d.slug, 76, dRule + 40 + 44);
          ctx.fillText("지역 결과  " + GR.replace("https://www.", "") + "/c/" + d.key + "/r/" + d.slug, 76, dRule + 40 + 80);
        }

        /* footer */
        ctx.strokeStyle = INK; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(76, 1150); ctx.lineTo(C_W - 76, 1150); ctx.stroke();
        var fitLine = function (text, y, px, weight, color) {
          var p = px;
          ctx.font = weight + ' ' + p + 'px ' + SANS;
          while (p > 11 && ctx.measureText(text).width > C_W - 152) { p -= 1; ctx.font = weight + ' ' + p + 'px ' + SANS; }
          ctx.fillStyle = color; ctx.fillText(text, 76, y);
        };
        fitLine("데이터: 출처 GenRank.com — 지역 지수 " + GAP.week.label + " (" + GAP.week.start + " 측정, 방법론 v7.2)", 1190, 20, '400', INK3);
        fitLine("인구: 행정안전부 주민등록 인구통계 " + P.asOfLabel + " (" + P.asOf + ") · 위치: © OpenStreetMap contributors (ODbL)", 1222, 20, '400', INK3);
        fitLine("AI 추천은 품질·판매 순위가 아닙니다. · adqwzx.github.io/unasked-neighborhood", 1254, 20, '400', INK3);
        fitLine("간판 걸기 전날, 우리 동네 내 업종은 AI가 묻고 있나?", 1288, 22, '700', INK);
      } catch (e) {
        return null;
      }
      return canvas;
    }
    function saveDiagnosis(btn) {
      var d = diagnosis(qRegion.value, qIndustry.value);
      if (!d) return;
      var canvas = drawDiagnosisCanvas(d);
      if (!canvas || !canvas.toBlob) { flash(btn, false, "", "진단서 그림을 만들지 못했습니다 — 화면을 캡처해 주세요"); return; }
      var fname = "unasked-diagnosis-" + d.slug + "-" + d.key + ".png";
      canvas.toBlob(function (blob) {
        if (!blob) { flash(btn, false, "", "진단서 그림을 만들지 못했습니다 — 화면을 캡처해 주세요"); return; }
        try {
          var url = URL.createObjectURL(blob);
          var a = document.createElement("a");
          a.href = url; a.download = fname;
          document.body.appendChild(a); a.click();
          setTimeout(function () { try { URL.revokeObjectURL(url); a.remove(); } catch (e) {} }, 1500);
          flash(btn, true, "저장됨 — PNG 확인", "저장 실패 — 브라우저가 내려받기를 막았습니다");
        } catch (e2) {
          flash(btn, false, "", "저장 실패 — 브라우저가 내려받기를 막았습니다");
        }
      }, "image/png");
    }
    qOut.addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest("[data-png]") : null;
      if (b) saveDiagnosis(b);
    });

    /* search */
    var searchInput = $("#q-search"), searchOut = $("#search-out"), searchClear = $("#search-clear");
    function norm(s) { return String(s || "").toLowerCase().replace(/\s+/g, ""); }
    var regList = Object.keys(GAP.regions).map(function (sl) {
      var r = GAP.regions[sl];
      return { kind: "region", val: sl, text: r.short + " — " + r.name, sub: r.province + " · " + r.count + "개 업종", hay: norm([r.short, r.name, r.full, r.province, sl].join(" ")) };
    });
    var indList = GAP.industries.map(function (it) {
      return { kind: "industry", val: it[0], text: it[1], sub: it[4] + " · " + it[3] + "개 동네", hay: norm([it[1], it[2], it[0], it[4]].join(" ")) };
    });
    function renderSearch() {
      if (!searchInput || !searchOut) return;
      var q = (searchInput.value || "").trim();
      if (!q) { searchOut.innerHTML = ""; searchOut.hidden = true; return; }
      searchOut.hidden = false;
      var nq = norm(q);
      if (nq.length < 2) {
        searchOut.innerHTML = UIState.panelHTML("empty", "한 글자로는 찾기 어렵습니다.", "두 글자 이상 넣어 주세요. 예: ‘성북’, ‘미용’.", "");
        return;
      }
      var rs = regList.filter(function (x) { return x.hay.indexOf(nq) >= 0; }).slice(0, 8);
      var is = indList.filter(function (x) { return x.hay.indexOf(nq) >= 0; }).slice(0, 8);
      if (!rs.length && !is.length) {
        searchOut.innerHTML = UIState.panelHTML("empty", "‘" + q + "’와 맞는 동네·업종이 없습니다.", "이름의 일부만 넣어 보세요 — 예: ‘성북’, ‘미용’, ‘강남’.", '<button type="button" class="btn btn-ghost" data-search-clear>검색 지우기</button>');
        return;
      }
      var h = "";
      if (rs.length) h += '<div class="search-group"><p class="sg-h">동네 ' + rs.length + '곳</p>' + rs.map(function (x) { return '<button type="button" class="sg-item" data-kind="region" data-val="' + esc(x.val) + '">' + esc(x.text) + '<small>' + esc(x.sub) + '</small></button>'; }).join("") + "</div>";
      if (is.length) h += '<div class="search-group"><p class="sg-h">업종 ' + is.length + '개</p>' + is.map(function (x) { return '<button type="button" class="sg-item" data-kind="industry" data-val="' + esc(x.val) + '">' + esc(x.text) + '<small>' + esc(x.sub) + '</small></button>'; }).join("") + "</div>";
      searchOut.innerHTML = h;
    }
    if (searchInput) searchInput.addEventListener("input", renderSearch);
    if (searchClear) searchClear.addEventListener("click", function () { if (searchInput) { searchInput.value = ""; } renderSearch(); if (searchInput) searchInput.focus(); });
    if (searchInput) searchInput.addEventListener("keydown", function (e) { if (e.key === "Escape") { searchInput.value = ""; renderSearch(); } });
    if (searchOut) searchOut.addEventListener("click", function (e) {
      var clr = e.target.closest ? e.target.closest("[data-search-clear]") : null;
      if (clr) { if (searchInput) { searchInput.value = ""; searchInput.focus(); } renderSearch(); return; }
      var b = e.target.closest ? e.target.closest(".sg-item") : null;
      if (!b) return;
      var kind = b.getAttribute("data-kind"), val = b.getAttribute("data-val");
      if (kind === "region" && GAP.regions[val]) qRegion.value = val;
      if (kind === "industry" && INDEX[val] !== undefined) qIndustry.value = val;
      searchInput.value = ""; renderSearch();
      renderQuick();
      try { document.getElementById("quick-out").scrollIntoView({ behavior: "smooth", block: "center" }); } catch (err) {}
    });

    /* first paint: compare with last visit before recording this one */
    renderQuick();
    recordVisit();
  }

  /* ---------- 3. region page: proposal composer + bundle ---------- */
  var propose = readJSON("propose-data");
  var pSel = $("#p-industry"), pText = $("#draft-text");
  if (propose && pSel && pText) {
    pSel.addEventListener("change", function () {
      var k = pSel.value;
      if (propose.drafts && propose.drafts[k]) {
        pText.textContent = propose.drafts[k];
        pText.classList.remove("is-copied");
      }
    });
  }

  var bChecks = $("#bundle-checks"), bText = $("#bundle-text"), bCount = $("#bundle-count");
  function bundleUpdate() {
    if (!bChecks || !bText || !propose) return;
    var sel = $$("input:checked", bChecks);
    var lines = sel.map(function (c) { return (propose.drafts && propose.drafts[c.value]) || ""; }).filter(Boolean);
    bText.value = lines.join("\n");
    if (bCount) bCount.textContent = lines.length ? lines.length + "개 고름 — " + lines.length + "줄" : "0개 고름";
  }
  if (bChecks && bText) {
    bChecks.addEventListener("change", bundleUpdate);
    var bCopy = $("#bundle-copy");
    if (bCopy) bCopy.addEventListener("click", function () {
      var text = (bText.value || "").trim();
      if (!text) { flash(bCopy, false, "", "고른 업종이 없습니다 — 위에서 먼저 고르세요"); return; }
      copyText(text).then(function (ok) { flash(bCopy, ok, "번들 복사됨 — 붙여넣기", "복사 실패 — 길게 눌러 복사"); });
    });
    var bTop = $("#bundle-top");
    if (bTop) bTop.addEventListener("click", function () {
      $$("input", bChecks).forEach(function (c, i) { c.checked = i < 5; });
      bundleUpdate();
    });
    var bClear = $("#bundle-clear");
    if (bClear) bClear.addEventListener("click", function () {
      $$("input", bChecks).forEach(function (c) { c.checked = false; });
      bundleUpdate();
    });
    bundleUpdate();
  }
})();
