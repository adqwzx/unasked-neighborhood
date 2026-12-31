/* 상권 오디션 — progressive enhancement (v4)
   0) status probe: read status.json; show slow / error states in the header strip (data-state)
   1) 오디션 보드 (home):
        · Audition.judge(industry, A, B) — 4라운드 9점 판정 (scripts/audition.py judge_core와 같은 규칙)
        · 선택(업종 · A · B)이 바뀌면 결과·도장·일련번호·딥링크·공유 주소가 즉시 다시 계산된다
        · 내 위치를 A로 (navigator.geolocation → 가장 가까운 동네; 거부/실패/8초 초과/미지원/밖 안내)
        · 영수증 이미지 저장 (Canvas PNG 1080×1920) · 인쇄 · 결과 주소 복사 · .ics 캘린더
        · 워치리스트 · 영수증 보관함 (localStorage) — 저장 때 승패와 지금 승패를 비교해 '뒤집힘' 표시
   2) region page: proposal composer + proposal bundle
   3) copy / print
   All empty / error / GPS states go through one helper (UIState) and carry a data-state attribute.
   Without this script every page still shows its full static content (default board: 성북 vs 목동 × 미용실). */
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

  /* ---------- v7: 접힌 2차 섹션(#blind · #recheck) — 해시로 들어오면 펼친다 ---------- */
  (function hashFold() {
    function openFold() {
      var id = (location.hash || "").slice(1);
      if (!id) return;
      var el = document.getElementById(id);
      if (!el) return;
      var d = el.tagName === "DETAILS" ? el : (el.closest ? el.closest("details") : null);
      if (d && !d.open) {
        d.open = true;
        try { el.scrollIntoView({ behavior: "auto", block: "start" }); } catch (e) {}
      }
    }
    window.addEventListener("hashchange", openFold);
    openFold();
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

  /* ============================================================
     Audition — 4라운드 9점 판정 (scripts/audition.py judge_core와 1:1)
     ============================================================ */
  var Audition = (function () {
    var D = readJSON("audition-data");
    if (!D) return null;
    var INDEX = {};
    for (var i = 0; i < D.industries.length; i++) INDEX[D.industries[i][0]] = i;
    var PTS = D.points || { q: 5, density: 2, count: 1, week: 1 };
    var STATE_LABEL = { 2: "발행 기준 통과", 1: "공개 전(발행 미통과)", 0: "없음" };
    var STATE_TICKET = { 2: "공개 질문 있음", 1: "공개 전 · 발행 기준 미통과", 0: "공개 질문 없음" };
    var DELTA_LABEL = { 1: "새로 열림", 0: "변동 없음", "-1": "공개 중단" };

    function region(slug) { return D.regions[slug]; }
    function stateOf(r, idx) { for (var j = 0; j < r.l.length; j++) { if (r.l[j][0] === idx) return r.l[j][1]; } return 0; }
    function deltaOf(r, idx) { for (var j = 0; j < r.l.length; j++) { if (r.l[j][0] === idx) return r.l[j][2]; } return 0; }
    function qOf(r, idx) { return (r.q && r.q[String(idx)]) ? r.q[String(idx)] : null; }
    function indOf(key) { return INDEX[key] !== undefined ? D.industries[INDEX[key]] : null; }
    function idxOf(key) { return INDEX[key]; }

    function serialOf(key, a, b) {
      var ra = region(a), rb = region(b);
      return D.week.start.replace(/-/g, "") + "-" + pad(INDEX[key] + 1) + "-" + pad(ra.o) + "x" + pad(rb.o);
    }

    /* 순수 판정 함수 — 문서·테스트의 Audition.judge(key, a, b)와 같다. */
    function judge(key, aSlug, bSlug) {
      var idx = INDEX[key], ra = region(aSlug), rb = region(bSlug), ind = D.industries[idx];
      if (idx === undefined || !ra || !rb) return null;
      var sa = stateOf(ra, idx), sb = stateOf(rb, idx);
      var da = deltaOf(ra, idx), db = deltaOf(rb, idx);
      var rounds = [];

      // 1 공개 질문 (5점) — 2 발행 기준 통과 > 1 공개 전(미통과) > 0 없음
      var w1 = (sa === sb) ? "draw" : (sa > sb ? "a" : "b");
      rounds.push({ id: "q", no: 1, label: "공개 질문", sub: "발행 기준 포함", points: PTS.q, winner: w1,
        a: STATE_LABEL[sa], b: STATE_LABEL[sb], a_raw: sa, b_raw: sb });

      // 2 주민 10만 명당 질문 밀도 (2점)
      var w2 = (Math.abs(ra.dens - rb.dens) < 1e-9) ? "draw" : (ra.dens > rb.dens ? "a" : "b");
      rounds.push({ id: "density", no: 2, label: "주민 10만 명당 질문 밀도", sub: "행정안전부 주민등록 인구로 나눔",
        points: PTS.density, winner: w2, a: num2(ra.dens) + "개", b: num2(rb.dens) + "개", a_raw: ra.dens, b_raw: rb.dens,
        ratio: (ra.dens > 0 && rb.dens > 0) ? Math.round(Math.max(ra.dens, rb.dens) / Math.min(ra.dens, rb.dens) * 10) / 10 : null });

      // 3 전체 질문 업종 수 (1점)
      var w3 = (ra.count === rb.count) ? "draw" : (ra.count > rb.count ? "a" : "b");
      rounds.push({ id: "count", no: 3, label: "전체 질문 업종 수", sub: D.stats.industries + "개 업종 가운데",
        points: PTS.count, winner: w3, a: ra.count + "개", b: rb.count + "개", a_raw: ra.count, b_raw: rb.count });

      // 4 이번 주 새로 열림 (1점)
      var w4 = (da === db) ? "draw" : (da > db ? "a" : "b");
      rounds.push({ id: "week", no: 4, label: "이번 주 새로 열림", sub: "지난주 스냅샷 대비",
        points: PTS.week, winner: w4, a: DELTA_LABEL[String(da)], b: DELTA_LABEL[String(db)], a_raw: da, b_raw: db });

      var aScore = 0, bScore = 0;
      for (var k = 0; k < rounds.length; k++) {
        if (rounds[k].winner === "a") aScore += rounds[k].points;
        else if (rounds[k].winner === "b") bScore += rounds[k].points;
      }
      var winner = aScore > bScore ? "a" : (bScore > aScore ? "b" : "draw");
      var hi = Math.max(ra.pop, rb.pop), lo = Math.min(ra.pop, rb.pop);
      var popDiff = hi - lo;
      var popRatio = lo ? Math.round(hi / lo * 1000) / 1000 : null;
      var popPct = hi ? Math.round(popDiff / hi * 1000) / 10 : 0;
      var samePop = !!(lo && hi / lo <= 1.05);

      // 판정 문장 (scripts/audition.py _verdict_line과 같은 문장)
      var na = ra.short, nb = rb.short, nm = ind[1];
      var v = { headline: "", short: "", who: winner, why: "" };
      if (winner === "draw") {
        v.headline = "무승부 " + aScore + " : " + bScore;
        v.short = "무승부";
        if (sa === 0 && sb === 0) v.why = "두 동네 모두 " + nm + " 공개 질문이 없습니다. 밀도·규모에서 앞선 쪽이 있어도 라운드 점수가 같아 무승부입니다.";
        else v.why = "라운드 점수가 같습니다. 업종이나 대진을 바꿔 다시 겨루세요.";
      } else {
        var winShort = winner === "a" ? na : nb, loseShort = winner === "a" ? nb : na;
        var ws = winner === "a" ? sa : sb, ls = winner === "a" ? sb : sa;
        var wd = winner === "a" ? ra.dens : rb.dens, ld = winner === "a" ? rb.dens : ra.dens;
        var wc = winner === "a" ? ra.count : rb.count, lc = winner === "a" ? rb.count : ra.count;
        var parts = [];
        if (ws === 2 && ls === 0) parts.push(loseShort + "에는 " + nm + " 공개 질문이 없고 " + winShort + "에는 있습니다");
        else if (ws === 2 && ls === 1) parts.push(winShort + "의 " + nm + " 질문은 발행 기준을 통과했고 " + loseShort + josa(loseShort, "은", "는") + " 아직 공개 전입니다");
        else if (ws === 1 && ls === 0) parts.push(winShort + "에는 " + nm + " 질문이 있어 공개를 기다리는 중이고 " + loseShort + "에는 없습니다");
        else parts.push("두 동네 모두 " + nm + " 질문이 공개돼 있고, 라운드 점수에서 " + winShort + josa(winShort, "이", "가") + " 앞섭니다");
        if (Math.abs(wd - ld) > 1e-9) parts.push("주민 10만 명당 질문 밀도 " + num2(wd) + "개 대 " + num2(ld) + "개");
        if (wc !== lc) parts.push("전체 질문 업종 " + wc + "개 대 " + lc + "개");
        if (samePop) parts.push("주민 수 차이 " + fmt(popDiff) + "명(" + num1(popPct) + "%)에 불과");
        v.why = parts.join(", ") + ".";
        v.headline = (winner === "a" ? "A" : "B") + " 승 " + aScore + " : " + bScore;
        v.short = (winner === "a" ? "A" : "B") + " 승";
      }

      return {
        key: key, a: aSlug, b: bSlug, idx: idx, ind: ind, ra: ra, rb: rb,
        rounds: rounds, a_score: aScore, b_score: bScore, winner: winner, margin: Math.abs(aScore - bScore),
        state_a: sa, state_b: sb, delta_a: da, delta_b: db,
        pop_diff: popDiff, pop_ratio: popRatio, pop_pct: popPct, same_pop: samePop,
        headline: v.headline, short: v.short, why: v.why,
        serial: serialOf(key, aSlug, bSlug)
      };
    }

    function gr() { return D.gr; }
    function links(key, a, b) {
      return {
        gr_a: gr() + "/r/" + a, gr_b: gr() + "/r/" + b, gr_ind: gr() + "/c/" + key,
        gr_qa: gr() + "/q/" + key + "--" + a, gr_qb: gr() + "/q/" + key + "--" + b,
        gr_cra: gr() + "/c/" + key + "/r/" + a, gr_crb: gr() + "/c/" + key + "/r/" + b,
        gr_prop: gr() + "/proposals"
      };
    }

    /* #board-out 안쪽 HTML — templates/_board.html macro와 같은 모양 (v8: 판정서 + 반전 인사이트 + 현장 질문표 + 다음 할 일 3단계) */
    function sideOf(j) {
      if (j.winner === "a" || j.winner === "b") return j.winner;
      if (j.ra.count !== j.rb.count) return j.ra.count > j.rb.count ? "a" : "b";
      return j.ra.dens >= j.rb.dens ? "a" : "b";
    }
    function round1(x) { return Math.round(Number(x) * 10) / 10; }

    /* 반전 인사이트 — scripts/audition.py pair_flip 과 같은 문장 */
    function pairFlip(j) {
      var ra = j.ra, rb = j.rb, ind = j.ind;
      var w = sideOf(j);
      var W = w === "a" ? ra : rb, L = w === "a" ? rb : ra;
      var sw = w === "a" ? j.state_a : j.state_b, sl = w === "a" ? j.state_b : j.state_a;
      var countHi = ra.count >= rb.count ? ra : rb, countLo = ra.count >= rb.count ? rb : ra;
      var densHi = ra.dens >= rb.dens ? ra : rb, densLo = ra.dens >= rb.dens ? rb : ra;
      var cRatio = num1(Math.max(ra.count, rb.count) / Math.max(1, Math.min(ra.count, rb.count)));
      var dRatioNum = j.rounds[1].ratio;
      if (!dRatioNum) dRatioNum = Math.min(ra.dens, rb.dens) > 0 ? Math.max(ra.dens, rb.dens) / Math.min(ra.dens, rb.dens) : 0;
      var dRatio = num1(dRatioNum);
      var same = !!j.same_pop;
      var tone, headline;
      if (same) {
        tone = "same_pop";
        headline = "주민 수는 " + num1(j.pop_pct) + "%(" + fmt(j.pop_diff) + "명) 차이인데, AI가 묻는 업종은 " + cRatio + "배 차이";
      } else if (countHi !== densHi) {
        tone = "density_flip";
        headline = "업종 수로는 " + countHi.short + josa(countHi.short, "이", "가") + " " + cRatio + "배 많지만, 주민 10만 명당 밀도는 " + densHi.short + josa(densHi.short, "이", "가") + " " + dRatio + "배 높다";
      } else {
        tone = "gap";
        headline = densHi.short + josa(densHi.short, "이", "가") + " 업종 " + cRatio + "배 · 주민 10만 명당 밀도 " + dRatio + "배 앞선다";
      }
      var popExtra = same ? ("차이 " + fmt(j.pop_diff) + "명(" + num1(j.pop_pct) + "%)") : (j.pop_ratio + "배");
      var rows = [
        { k: "인구", v: ra.short + " " + fmt(ra.pop) + "명 ↔ " + rb.short + " " + fmt(rb.pop) + "명 · " + popExtra },
        { k: "AI 질문 업종", v: countHi.short + " " + countHi.count + "개 ↔ " + countLo.short + " " + countLo.count + "개 · " + cRatio + "배" },
        { k: "10만 명당 밀도", v: densHi.short + " " + num2(densHi.dens) + "개 ↔ " + densLo.short + " " + num2(densLo.dens) + "개 · " + dRatio + "배" }
      ];
      var only = [];
      for (var i = 0; i < W.l.length; i++) {
        var lf = W.l[i];
        if (lf[1] !== 2) continue;
        if (stateOf(L, lf[0]) === 0) only.push(lf[0]);
      }
      only.sort(function (x, y) { var a = D.industries[x], b = D.industries[y]; if (b[3] !== a[3]) return b[3] - a[3]; return a[1] < b[1] ? -1 : 1; });
      var onlyItems = only.slice(0, 3).map(function (idx) { return { key: D.industries[idx][0], name: D.industries[idx][1], coverage: D.industries[idx][3] }; });
      var onlyLead = null;
      if (sw === 2 && sl === 0) onlyLead = "「" + ind[1] + "」 질문은 " + L.short + "에 없고 " + W.short + "에 있습니다";
      else if (onlyItems.length) onlyLead = W.short + "에는 있고 " + L.short + "에는 없는 대표 업종";
      return { tone: tone, headline: headline, rows: rows, only_lead: onlyLead, only_items: onlyItems };
    }

    function flipCardHTML(j) {
      var f = pairFlip(j);
      var h = '<aside class="flipcard flip-' + f.tone + '" aria-label="반전 인사이트">' +
        '<p class="flipcard-k">반전 인사이트 <span>숫자 하나만 보면 놓치는 것</span></p>' +
        '<p class="flipcard-h">' + esc(f.headline) + '</p><dl class="flipcard-rows">';
      for (var i = 0; i < f.rows.length; i++) h += '<div><dt>' + esc(f.rows[i].k) + '</dt><dd>' + esc(f.rows[i].v) + '</dd></div>';
      h += "</dl>";
      if (f.only_lead) {
        h += '<p class="flipcard-only">' + esc(f.only_lead);
        if (f.only_items.length) {
          h += " — ";
          for (var k = 0; k < f.only_items.length; k++) {
            var it = f.only_items[k];
            h += '<a class="gr-in" href="' + gr() + "/c/" + it.key + '" target="_blank" rel="noopener">' + esc(it.name) + "(" + it.coverage + "/75)</a>" + (k < f.only_items.length - 1 ? " · " : "");
          }
        }
        h += "</p>";
      }
      h += "</aside>";
      return h;
    }

    /* 현장 질문표 — scripts/audition.py field_kit 과 같은 문장 */
    function fieldKit(j) {
      var ra = j.ra, rb = j.rb, ind = j.ind;
      var w = sideOf(j);
      var W = w === "a" ? ra : rb, L = w === "a" ? rb : ra;
      var sw = w === "a" ? j.state_a : j.state_b, sl = w === "a" ? j.state_b : j.state_a;
      var dw = w === "a" ? j.delta_a : j.delta_b, dl = w === "a" ? j.delta_b : j.delta_a;
      var ratio = j.rounds[1].ratio;
      var rtxt = ratio ? (num1(ratio) + "배") : "—";
      var cRatio = num1(Math.max(ra.count, rb.count) / Math.max(1, Math.min(ra.count, rb.count)));
      var ev1;
      if (sw === 2 && sl === 0) ev1 = W.short + "에는 " + ind[1] + " 공개 질문이 있고 " + L.short + "에는 없습니다";
      else if (sw === 2 && sl === 1) ev1 = W.short + "의 " + ind[1] + " 질문은 발행 기준을 통과했고 " + L.short + "는 공개 전입니다";
      else if (sw === 1 && sl === 0) ev1 = W.short + "의 " + ind[1] + " 질문은 공개 전이고 " + L.short + "에는 없습니다";
      else ev1 = "두 동네 모두 " + ind[1] + " 질문이 공개돼 있습니다";
      ev1 += " · 10만 명당 " + num2(W.dens) + "개 vs " + num2(L.dens) + "개 (" + rtxt + ")";
      var ev2;
      if (j.same_pop) ev2 = "주민 " + fmt(W.pop) + "명 vs " + fmt(L.pop) + "명 · 차이 " + fmt(j.pop_diff) + "명(" + num1(j.pop_pct) + "%) · 10만 명당 질문 밀도 " + num2(W.dens) + "개 vs " + num2(L.dens) + "개 (" + rtxt + ")";
      else ev2 = "주민 " + fmt(W.pop) + "명 vs " + fmt(L.pop) + "명 (" + j.pop_ratio + "배) · 10만 명당 질문 밀도 " + num2(W.dens) + "개 vs " + num2(L.dens) + "개 (" + rtxt + ")";
      var dpart;
      if (dw > dl) dpart = " · 이번 주 " + W.short + "에 새로 열림";
      else if (dl > dw) dpart = " · 이번 주 " + L.short + "에 새로 열림";
      else dpart = " · 이번 주 새로 열림 변동 없음";
      var ev3 = W.short + " 전체 질문 업종 " + W.count + "개 vs " + L.short + " " + L.count + "개 (" + cRatio + "배)" + dpart;
      return {
        title: "이 동네를 고르기 전 반드시 물어볼 3가지",
        items: [
          { no: 1, who: "공인중개사에게", q: "이 자리 반경 500m에 " + ind[1] + " 매장이 몇 곳이고, 최근 1년 새 새로 연 곳과 문 닫은 곳은 각각 몇 곳인가요?", ev: ev1 },
          { no: 2, who: "건물주에게", q: "이 자리 임대료·권리금과 공실 기간은 얼마이고, 지난 2년 사이 세입자가 몇 번 바뀌었나요?", ev: ev2 },
          { no: 3, who: "상권 실사", q: "평일·주말 오후 두 시간씩 이 자리 앞 유동인구와 " + ind[1] + " 손님 수·연령대·1인 지출을 세어 보세요.", ev: ev3 }
        ]
      };
    }

    function boardUrlOf(j) {
      var base = (location.origin + location.pathname).replace(/\/$/, "");
      return base + "/?industry=" + encodeURIComponent(j.key) + "&a=" + encodeURIComponent(j.a) + "&b=" + encodeURIComponent(j.b) + "#board";
    }
    function fieldTextOf(j, kit) {
      var lines = ["[상권 오디션] " + j.ind[1] + " · A " + j.ra.short + " vs B " + j.rb.short + " — " + kit.title];
      for (var i = 0; i < kit.items.length; i++) {
        lines.push(kit.items[i].no + ". " + kit.items[i].who + " — " + kit.items[i].q);
        lines.push("   근거: " + kit.items[i].ev);
      }
      lines.push("출처: GenRank.com 지역 지수 " + D.week.label + "(" + D.week.start + " 측정) + 행정안전부 주민등록 인구 " + D.pop.asOf);
      lines.push(boardUrlOf(j));
      return lines.join("\n");
    }

    function fieldKitHTML(j) {
      var kit = fieldKit(j);
      var h = '<div class="field-kit" id="field-kit" aria-label="이 동네를 고르기 전 반드시 물어볼 3가지">' +
        '<p class="fk-h">이 동네를 고르기 전 반드시 물어볼 3가지 <span>공인중개사 · 건물주 · 상권 실사 — 현장에서 물어보고 체크한다</span></p><ol class="fk-list">';
      for (var i = 0; i < kit.items.length; i++) {
        var it = kit.items[i];
        h += '<li class="fk-item"><label class="fk-check"><input type="checkbox" data-field-check="' + it.no + '"><span>현장에서 확인함</span></label>' +
          '<p class="fk-who"><span class="fk-no">' + it.no + '</span>' + esc(it.who) + "</p>" +
          '<p class="fk-q">' + esc(it.q) + "</p>" +
          '<p class="fk-ev">근거 — ' + esc(it.ev) + "</p></li>";
      }
      h += '</ol><p class="fk-progress" id="fk-progress" aria-live="polite">0/3 현장 확인 · 체크와 복사 기록은 이 브라우저에만 저장됩니다</p>' +
        '<div class="fk-actions"><button type="button" class="btn btn-ink" id="field-copy" data-copy="#field-text">3가지 질문 복사</button></div>' +
        '<p class="visually-hidden" id="field-text">' + esc(fieldTextOf(j, kit)) + "</p></div>";
      return h;
    }

    function nextDoHTML(j) {
      var ra = j.ra, rb = j.rb, ind = j.ind, nm = ind[1], prop = ind[2];
      var L = links(j.key, j.a, j.b);
      var root = D.root || "";
      var ndSentence, ndNote;
      if (j.state_a === 0) {
        ndSentence = ra.short + " " + prop + " 추천해 줘";
        ndNote = "A " + ra.short + "에는 " + nm + " 공개 질문이 없습니다. 이 문장을 복사해 GenRank.com 질문 제안에 붙이면 다음 측정 주에 이 대진이 뒤집힐 수 있습니다.";
      } else if (j.state_b === 0) {
        ndSentence = rb.short + " " + prop + " 추천해 줘";
        ndNote = "B " + rb.short + "에는 " + nm + " 공개 질문이 없습니다. 이 문장을 복사해 GenRank.com 질문 제안에 붙이면 다음 측정 주에 이 대진이 뒤집힐 수 있습니다.";
      } else {
        ndSentence = ra.short + " " + prop + " 추천해 줘";
        ndNote = "두 동네 모두 " + nm + " 질문이 공개돼 있습니다. 질문 원문 링크로 확인하고, GenRank.com 질문 제안에서 다른 업종을 제안할 수 있습니다.";
      }
      return '<div class="next-do" id="next-do" aria-label="다음에 할 일">' +
        '<p class="next-do-h">판정 뒤, 지금 바로 할 일 3단계 <span>이 영수증 하나로 끝낸다</span></p><ol class="next-steps">' +
        '<li class="next-step"><span class="ns-no">1</span><div class="ns-body">' +
          '<p class="ns-title">현장 질문 3가지 — 복사해서 계약 전에 묻는다</p>' +
          '<p class="ns-note">판정 숫자에서 바로 만든 질문 3가지다. 복사해 공인중개사·건물주·상권 실사에서 확인하고 위 질문표에 체크한다.</p>' +
          '<div class="ns-actions"><button type="button" class="btn btn-ink" id="next-field-copy" data-copy="#field-text">현장 질문 3가지 복사</button>' +
          '<a class="btn btn-ghost" href="#field-kit">질문표로 이동 ↑</a></div></div></li>' +
        '<li class="next-step"><span class="ns-no">2</span><div class="ns-body">' +
          '<p class="ns-title">감열지 판정 영수증 PNG 저장 · 공유</p>' +
          '<p class="ns-note">도장·점수·4라운드·현장 질문 3가지가 한 장(1080×2048)에 들어간다. ' + esc(ra.short) + " vs " + esc(rb.short) + ' 판정서를 그대로 보관하거나 인쇄한다.</p>' +
          '<div class="ns-actions"><button type="button" class="btn btn-ink" data-png id="next-png">영수증 PNG 저장</button>' +
          '<button type="button" class="btn btn-ghost" data-print>영수증 인쇄</button>' +
          '<button type="button" class="btn btn-ghost" id="next-share">결과 주소 복사</button></div></div></li>' +
        '<li class="next-step"><span class="ns-no">3</span><div class="ns-body">' +
          '<p class="ns-title">부족한 질문은 GenRank.com에 바로 제안</p>' +
          '<p class="ns-note">' + esc(ndNote) + '</p>' +
          '<p class="next-do-sentence"><span class="nds-k">GenRank.com 질문 제안 문장</span><b id="draft-text" class="draft-text">' + esc(ndSentence) + "</b></p>" +
          '<div class="ns-actions"><button type="button" class="btn btn-ink" id="next-copy" data-copy="#draft-text">질문 제안 문장 복사</button>' +
          '<a class="btn btn-ink" id="next-propose" href="' + L.gr_prop + '" target="_blank" rel="noopener">GenRank.com에 질문 제안하기 →</a>' +
          '<a class="btn btn-ghost" id="next-reversal" href="' + root + '#reversal">다른 역전 대진 보기 →</a></div></div></li>' +
        "</ol></div>";
    }

    /* #board-out 안쪽 HTML — templates/_board.html macro와 같은 모양 */
    function boardHTML(j) {
      var ra = j.ra, rb = j.rb, ind = j.ind, key = j.key, a = j.a, b = j.b;
      var qa = qOf(ra, j.idx), qb = qOf(rb, j.idx);
      var L = links(key, a, b);
      var root = D.root || "";
      var prop = ind[2], nm = ind[1];
      var h = [];
      h.push('<div class="board-top"><p class="board-kicker">1:1 상권 오디션 판정서 <span>GenRank.com 지역 지수 ' + esc(D.week.label) + " · " + esc(D.week.start) + ' 측정</span> <a class="gr-in" href="' + L.gr_ind + '" target="_blank" rel="noopener">' + esc(nm) + ' 업종 지수 원문 ↗</a></p><p class="board-serial">NO. ' + esc(j.serial) + "</p></div>");
      var stamp = j.winner === "a" ? "A 승" : (j.winner === "b" ? "B 승" : "무승부");
      var lead = j.winner === "a" ? ("도장은 A " + ra.short + "에. ") : (j.winner === "b" ? ("도장은 B " + rb.short + "에. ") : "아직 도장을 찍지 마세요. ");
      var srcLine = '<p class="judge-src">숫자 출처 — <a class="gr-in" href="' + L.gr_a + '" target="_blank" rel="noopener">A ' + esc(ra.short) + ' 지역 지수 원문 ↗</a> · <a class="gr-in" href="' + L.gr_b + '" target="_blank" rel="noopener">B ' + esc(rb.short) + ' 지역 지수 원문 ↗</a> · <a class="gr-in" href="' + L.gr_ind + '" target="_blank" rel="noopener">' + esc(nm) + ' 업종 지수 원문 ↗</a>' + (j.state_a === 2 ? ' · <a class="gr-in" href="' + L.gr_qa + '" target="_blank" rel="noopener">A 질문 원문 ↗</a>' : "") + (j.state_b === 2 ? ' · <a class="gr-in" href="' + L.gr_qb + '" target="_blank" rel="noopener">B 질문 원문 ↗</a>' : "") + "</p>";
      h.push('<div class="judgement judgement-' + j.winner + '">' +
        '<p class="judge-stamp judge-stamp-' + j.winner + '">' + stamp + "</p>" +
        '<div class="judge-main"><p class="judge-score"><b>' + esc(ra.short) + " " + j.a_score + "</b><span> : </span><b>" + j.b_score + " " + esc(rb.short) + "</b></p>" +
        '<p class="judge-line">' + esc(lead + j.why) + "</p>" +
        (j.same_pop ? '<p class="judge-pop">같은 인구 조건 — A ' + fmt(ra.pop) + "명 vs B " + fmt(rb.pop) + "명 · 차이 " + fmt(j.pop_diff) + "명(" + num1(j.pop_pct) + "%)</p>" : "") +
        srcLine + "</div></div>");
      h.push(flipCardHTML(j));
      h.push('<div class="ticket">');
      h.push(ticketSide("a", "A · 내가 계약하려는 동네", ra, j.state_a, L.gr_a));
      h.push('<p class="ticket-vs" aria-hidden="true">VS</p>');
      h.push(ticketSide("b", "B · 맞붙일 옆 동네", rb, j.state_b, L.gr_b));
      h.push("</div>");
      h.push('<ol class="rounds" aria-label="라운드별 판정">');
      for (var i = 0; i < j.rounds.length; i++) {
        var rd = j.rounds[i];
        var pt = rd.winner === "a" ? "A +" + rd.points : (rd.winner === "b" ? "B +" + rd.points : "동점 0점");
        var lka = cellLink(rd, "a", j, L), lkb = cellLink(rd, "b", j, L);
        h.push('<li class="round round-win-' + rd.winner + '">' +
          '<div class="round-head"><span class="round-no">' + rd.no + '</span><span class="round-name">' + esc(rd.label) + " <small>" + esc(rd.sub) + " · " + rd.points + '점</small></span><span class="round-pt">' + pt + "</span></div>" +
          '<div class="round-cells"><p class="rc rc-a"><span class="rc-tag">A ' + esc(ra.short) + '</span><span class="rc-val">' + esc(rd.a) + '</span><a class="gr-in" href="' + lka.href + '" target="_blank" rel="noopener">' + esc(lka.label) + '</a></p>' +
          '<p class="rc rc-b"><span class="rc-tag">B ' + esc(rb.short) + '</span><span class="rc-val">' + esc(rd.b) + '</span><a class="gr-in" href="' + lkb.href + '" target="_blank" rel="noopener">' + esc(lkb.label) + "</a></p></div></li>");
      }
      h.push("</ol>");
      h.push('<div class="receipt-lines"><p class="rl-h">질문 원문 · 발행 기준</p>');
      var XA = { card: root + "q/" + key + "--" + a + "/", grq: L.gr_qa, grcr: L.gr_cra, gr: L.gr_a, short: ra.short };
      var XB = { card: root + "q/" + key + "--" + b + "/", grq: L.gr_qb, grcr: L.gr_crb, gr: L.gr_b, short: rb.short };
      h.push(receiptLine("A " + ra.short, qa, j.state_a, ra.short + " " + prop + " 추천해 줘", XA));
      h.push(receiptLine("B " + rb.short, qb, j.state_b, rb.short + " " + prop + " 추천해 줘", XB));
      h.push("</div>");
      h.push(fieldKitHTML(j));
      h.push(nextDoHTML(j));
      h.push('<p class="fo-src"><span class="fo-src-h">GenRank.com 원문</span>' +
        '<a href="' + L.gr_a + '" target="_blank" rel="noopener">' + esc(ra.short) + ' 지역 지수</a>' +
        '<a href="' + L.gr_b + '" target="_blank" rel="noopener">' + esc(rb.short) + ' 지역 지수</a>' +
        '<a href="' + L.gr_ind + '" target="_blank" rel="noopener">' + esc(nm) + ' 업종 지수</a>' +
        (j.state_a === 2 ? '<a href="' + L.gr_qa + '" target="_blank" rel="noopener">A 질문 원문</a><a href="' + L.gr_cra + '" target="_blank" rel="noopener">A 지역 결과</a>' : "") +
        (j.state_b === 2 ? '<a href="' + L.gr_qb + '" target="_blank" rel="noopener">B 질문 원문</a><a href="' + L.gr_crb + '" target="_blank" rel="noopener">B 지역 결과</a>' : "") +
        '<a href="' + L.gr_prop + '" target="_blank" rel="noopener">질문 제안</a></p>');
      h.push('<p class="fo-links"><a href="' + root + "r/" + a + '/">A ' + esc(ra.short) + ' 동네 카드</a> · <a href="' + root + "r/" + b + '/">B ' + esc(rb.short) + ' 동네 카드</a> · <a href="' + root + "u/" + key + '/">' + esc(nm) + " 업종 카드</a></p>");
      return h.join("");
    }

    function cellLink(rd, side, j, L) {
      var st = side === "a" ? j.state_a : j.state_b;
      var r = side === "a" ? j.ra : j.rb;
      if (rd.id === "q") {
        if (st === 2) return { href: side === "a" ? L.gr_qa : L.gr_qb, label: "질문 원문 ↗" };
        if (st === 1) return { href: side === "a" ? L.gr_cra : L.gr_crb, label: "결과 원문 ↗" };
        return { href: side === "a" ? L.gr_a : L.gr_b, label: r.short + " 지수 원문 ↗" };
      }
      return { href: side === "a" ? L.gr_a : L.gr_b, label: r.short + " 지수 원문 ↗" };
    }
    function ticketSide(side, tag, r, st, grHref) {
      return '<div class="ticket-side ticket-' + side + '">' +
        '<p class="ticket-tag">' + esc(tag) + "</p>" +
        '<p class="ticket-name">' + esc(r.short) + "</p>" +
        '<p class="ticket-full">' + esc(r.full) + "</p>" +
        '<p class="ticket-state ticket-state-' + st + '">' + STATE_TICKET[st] + "</p>" +
        '<p class="ticket-line">주민 ' + fmt(r.pop) + "명 · 전체 질문 업종 " + r.count + "개</p>" +
        '<p class="ticket-line">주민 10만 명당 ' + num2(r.dens) + "개 · 75곳 중 " + r.densRankHigh + '위 <a class="gr-in" href="' + grHref + '" target="_blank" rel="noopener">' + esc(r.short) + ' 지역 지수 원문 ↗</a></p>' +
        '<p class="ticket-line ticket-mut">행정안전부 ' + esc(D.pop.asOf) + " · " + esc(r.mois) + "</p></div>";
    }
    function receiptLine(k, q, st, proposal, X) {
      var v;
      if (q) v = "‘" + esc(q.t) + "’ · 동의 모델 " + q.m + "곳 · 응답 이름 " + q.e + "곳 <a class=\"gr-in\" href=\"" + X.card + "\">" + esc(X.short) + " 질문 카드</a> · <a class=\"gr-in\" href=\"" + X.grq + '" target="_blank" rel="noopener">GenRank 질문 원문 ↗</a>';
      else if (st === 0) v = "공개 질문 없음 — 질문 제안 문장 ‘" + esc(proposal) + "’ <a class=\"gr-in\" href=\"" + X.gr + '" target="_blank" rel="noopener">' + esc(X.short) + ' 지역 지수 원문 ↗</a>';
      else if (st === 1) v = "공개 전(발행 기준 미통과) <a class=\"gr-in\" href=\"" + X.grcr + '" target="_blank" rel="noopener">결과 원문 ↗</a>';
      else v = '공개 질문 있음 — <a class="gr-in" href="' + X.grq + '" target="_blank" rel="noopener">GenRank 질문 원문 ↗</a>';
      return '<p class="rl"><span class="rl-k">' + esc(k) + '</span><span class="rl-v">' + v + "</span></p>";
    }

    return { D: D, INDEX: INDEX, judge: judge, boardHTML: boardHTML, links: links, serialOf: serialOf, indOf: indOf, idxOf: idxOf, stateOf: stateOf, region: region, qOf: qOf,
             pairFlip: pairFlip, flipCardHTML: flipCardHTML, fieldKit: fieldKit, fieldKitHTML: fieldKitHTML, fieldTextOf: fieldTextOf, nextDoHTML: nextDoHTML };
  })();

  /* ---------- 1. 오디션 보드 (home) ---------- */
  var bInd = $("#b-industry"), bA = $("#b-a"), bB = $("#b-b"), boardOut = $("#board-out");
  if (Audition && bInd && bA && bB && boardOut) {
    var D = Audition.D;
    var WATCH_KEY = D.week.label + ".board.v1";
    var WATCH_LIST_KEY = "sangkwon.watch.v1";
    var ROOT = D.root || "";
    var GR = D.gr || "https://www.genrank.com/ko-kr";
    var P = D.pop || { nationalDensity: 7.03 };

    if (document.fonts && document.fonts.load) {
      ["900 60px \"Noto Serif KR\"", "700 60px \"Noto Serif KR\"", "400 24px \"Noto Sans KR\"", "500 24px \"Noto Sans KR\"", "700 24px \"Noto Sans KR\""].forEach(function (f) {
        try { document.fonts.load(f, "가나다 성북 미용실 0123"); } catch (e) {}
      });
    }

    function current() { return { key: bInd.value, a: bA.value, b: bB.value }; }
    function paramsOf(c) { return "?industry=" + encodeURIComponent(c.key) + "&a=" + encodeURIComponent(c.a) + "&b=" + encodeURIComponent(c.b); }
    function shareUrl() { return location.origin + location.pathname + paramsOf(current()) + "#board"; }

    /* ---------- v8: 현장 질문표 체크 상태 (localStorage["sangkwon.field.v1"]) ---------- */
    var FIELD_KEY = "sangkwon.field.v1";
    function fieldIdOf(c) { return c.key + "|" + c.a + "|" + c.b; }
    function fieldAll() { var v = storeGet(FIELD_KEY); return (v && typeof v === "object") ? v : {}; }
    function fieldKitSync() {
      var host = $("#field-kit"); if (!host) return;
      var st = fieldAll()[fieldIdOf(current())] || {};
      var boxes = $$("input[data-field-check]", host), n = 0;
      boxes.forEach(function (b) { b.checked = !!st[b.getAttribute("data-field-check")]; if (b.checked) n++; });
      var prog = $("#fk-progress"); if (prog) prog.textContent = n + "/" + boxes.length + " 현장 확인 · 체크와 복사 기록은 이 브라우저에만 저장됩니다";
    }

    function updateUrl(c) {
      try { window.history.replaceState(null, "", location.pathname + paramsOf(c)); } catch (e) {}
    }

    function renderBoard() {
      var c = current();
      var j = Audition.judge(c.key, c.a, c.b);
      if (!j) return;
      boardOut.innerHTML = Audition.boardHTML(j);
      boardOut.setAttribute("data-verdict", j.winner);
      boardOut.setAttribute("data-state", "ok");
      boardOut.setAttribute("data-key", c.key);
      boardOut.setAttribute("data-a", c.a);
      boardOut.setAttribute("data-b", c.b);
      boardOut.setAttribute("data-serial", j.serial);
      updateWatchUI();
      blindSync(j);
      fieldKitSync();
      if (window.__lastView) window.__lastView = j;
    }

    /* URL ?industry=&a=&b= + 잘못된 값 안내 */
    var notice = $("#url-notice");
    var params = new URLSearchParams(location.search);
    var pi = params.get("industry"), pa = params.get("a"), pb = params.get("b");
    var bad = [];
    if (pi) { if (Audition.idxOf(pi) !== undefined) bInd.value = pi; else bad.push("업종 ‘" + pi + "’"); }
    if (pa) { if (D.regions[pa]) bA.value = pa; else bad.push("동네 A ‘" + pa + "’"); }
    if (pb) { if (D.regions[pb]) bB.value = pb; else bad.push("동네 B ‘" + pb + "’"); }
    if (bad.length) {
      UIState.fill(notice, "notfound", "주소에 있는 " + bad.join("·") + "를 찾을 수 없습니다.",
        "91개 업종·75개 동네 가운데 하나를 고르거나 아래 ‘동네·업종 이름으로 찾기’로 찾아보세요. 지금은 기본 대진(성북 vs 목동, 미용실)으로 판정을 보여 드립니다.");
      bInd.value = D.defaults.key; bA.value = D.defaults.a; bB.value = D.defaults.b;
    } else {
      UIState.clear(notice);
    }
    if (bA.value === bB.value) { bB.value = (bA.value === D.defaults.b) ? D.defaults.a : D.defaults.b; }

    function onChange() {
      var c = current();
      if (c.a === c.b) {
        UIState.fill(notice, "empty", "A와 B에 같은 동네가 골라졌습니다.", "서로 다른 두 동네를 골라야 1:1 판정이 됩니다. 한쪽을 다른 동네로 바꿔 주세요.");
      } else {
        UIState.clear(notice);
      }
      updateUrl(c);
      renderBoard();
    }
    bInd.addEventListener("change", onChange);
    bA.addEventListener("change", onChange);
    bB.addEventListener("change", onChange);

    $("#swap-btn").addEventListener("click", function () {
      var t = bA.value; bA.value = bB.value; bB.value = t;
      onChange();
    });
    $("#pick-btn").addEventListener("click", function () {
      var list = D.featured || [];
      if (!list.length) return;
      var pick = list[Math.floor(Math.random() * list.length)];
      bInd.value = pick.key; bA.value = pick.a; bB.value = pick.b;
      onChange();
      try { document.getElementById("board").scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) {}
    });

    /* 공유 주소 */
    var shareBtn = $("#share-btn");
    if (shareBtn) shareBtn.addEventListener("click", function () {
      copyText(shareUrl()).then(function (ok) { flash(shareBtn, ok, "결과 주소 복사됨", "복사 실패 — 주소창에서 복사해 주세요"); });
    });

    /* v8: 판정서 안의 결과 주소 복사 · 영수증 PNG(판정서 밖·안 두 버튼) · 현장 질문 체크를 한 곳에서 위임 처리 */
    document.addEventListener("click", function (e) {
      var sb = e.target.closest ? e.target.closest("#next-share") : null;
      if (sb) { copyText(shareUrl()).then(function (ok) { flash(sb, ok, "결과 주소 복사됨", "복사 실패 — 주소창에서 복사해 주세요"); }); return; }
    });
    document.addEventListener("change", function (e) {
      var cb = e.target;
      if (!cb || !cb.getAttribute || !cb.getAttribute("data-field-check")) return;
      var c = current(), all = fieldAll(), id = fieldIdOf(c), st = all[id] || {};
      st[cb.getAttribute("data-field-check")] = cb.checked; all[id] = st; storeSet(FIELD_KEY, all);
      fieldKitSync();
    });

    /* ---------- 워치리스트 · 영수증 보관함 (localStorage) ---------- */
    function watchList() { var v = storeGet(WATCH_LIST_KEY); return Array.isArray(v) ? v : []; }
    function sameMatch(x, c) { return x && x.key === c.key && x.a === c.a && x.b === c.b; }
    function watchIndex(c) { var l = watchList(); for (var i = 0; i < l.length; i++) if (sameMatch(l[i], c)) return i; return -1; }
    function updateWatchUI() {
      var c = current();
      var j = Audition.judge(c.key, c.a, c.b);
      var btn = $("#watch-btn"), st = $("#watch-status");
      var i = watchIndex(c);
      if (btn) {
        btn.setAttribute("aria-pressed", i >= 0 ? "true" : "false");
        btn.textContent = i >= 0 ? "워치리스트에서 빼기" : "워치리스트에 담기";
      }
      if (st) {
        if (i >= 0) {
          st.textContent = "워치리스트에 담김 — " + j.ind[1] + " · " + j.ra.short + " vs " + j.rb.short + " · 저장 당시 판정 " + j.short + ". 다음 갱신 때 승패가 바뀌면 여기서 먼저 알려 드립니다.";
          st.classList.remove("is-error");
        } else {
          st.textContent = "‘워치리스트에 담기’를 누르면 이 대진과 판정을 이 브라우저에 저장합니다(서버 전송 없음).";
          st.classList.remove("is-error");
        }
      }
      renderWatchList();
    }
    function renderWatchList() {
      var host = $("#watch-list"); if (!host) return;
      var list = watchList();
      if (!list.length) {
        host.innerHTML = '<p class="watch-empty" id="watch-empty">아직 담긴 대진이 없습니다. 보드에서 마음에 드는 대진을 고르고 [워치리스트에 담기]를 누르면 여기에 쌓입니다(서버 전송 없음 · localStorage). <button type="button" class="btn btn-ghost" data-watch-add>지금 보드 대진 담기</button></p>';
        return;
      }
      var h = [];
      for (var i = 0; i < list.length; i++) {
        var w = list[i];
        var cur = Audition.judge(w.key, w.a, w.b);
        if (!cur) continue;
        var flipped = w.verdict !== cur.winner;
        var weekChanged = w.week && w.week !== D.week.label;
        h.push('<div class="watch-item" data-i="' + i + '">' +
          '<p class="watch-head"><b>' + esc(cur.ind[1]) + " · " + esc(cur.ra.short) + " vs " + esc(cur.rb.short) + "</b>" +
          '<span class="watch-stamp watch-' + cur.winner + '">' + esc(cur.short) + " " + cur.a_score + ":" + cur.b_score + "</span></p>" +
          '<p class="watch-line">' + esc(cur.why) + "</p>" +
          '<p class="watch-meta">저장: ' + esc(w.week || "?") + " · " + esc(w.short || "") + (w.sa !== undefined ? " " + w.sa + ":" + w.sb : "") + " → 지금 " + esc(cur.short) + " " + cur.a_score + ":" + cur.b_score + (w.at ? " · " + esc(w.at) : "") +
          (flipped ? ' · <b class="watch-flip">뒤집힘 — 저장 때 ' + esc(w.short || w.verdict) + ", 지금 " + esc(cur.short) + "</b>"
                    : (weekChanged ? " · 주차가 바뀌었지만 판정은 그대로(" + esc(cur.short) + ")" : " · 판정 그대로")) + "</p>" +
          '<p class="watch-links"><a href="' + ROOT + paramsOf({ key: w.key, a: w.a, b: w.b }) + '#board">보드에서 열기</a> · <button type="button" class="linkbtn" data-watch-remove="' + i + '">빼기</button></p>' +
          "</div>");
      }
      host.innerHTML = h.join("") || '<p class="watch-empty">담긴 대진이 없습니다.</p>';
    }
    var watchBtn = $("#watch-btn");
    if (watchBtn) watchBtn.addEventListener("click", function () {
      var c = current();
      var list = watchList();
      var i = watchIndex(c);
      if (i >= 0) {
        list.splice(i, 1);
        watchListSave(list);
      } else {
        var j = Audition.judge(c.key, c.a, c.b);
        var now = new Date();
        var at = (now.getMonth() + 1) + "/" + now.getDate() + " " + pad(now.getHours()) + ":" + pad(now.getMinutes());
        list.unshift({ key: c.key, a: c.a, b: c.b, week: D.week.label, verdict: j.winner, short: j.short, sa: j.a_score, sb: j.b_score, at: at });
        if (list.length > 20) list = list.slice(0, 20);
        if (!watchListSave(list)) {
          var st = $("#watch-status");
          if (st) { st.textContent = "이 브라우저에서는 저장(localStorage)이 막혀 있어 워치리스트를 남길 수 없습니다. [결과 주소 복사]로 주소를 보관하세요."; st.classList.add("is-error"); }
          return;
        }
      }
      updateWatchUI();
    });
    function watchListSave(list) { return storeSet(WATCH_LIST_KEY, list); }
    var watchHost = $("#watch-list");
    if (watchHost) watchHost.addEventListener("click", function (e) {
      var addBtn = e.target.closest ? e.target.closest("[data-watch-add]") : null;
      if (addBtn) { if (watchBtn) watchBtn.click(); return; }
      var rm = e.target.closest ? e.target.closest("[data-watch-remove]") : null;
      if (!rm) return;
      var idx = parseInt(rm.getAttribute("data-watch-remove"), 10);
      var list = watchList();
      if (idx >= 0 && idx < list.length) { list.splice(idx, 1); watchListSave(list); }
      updateWatchUI();
    });

    /* ---------- 내 위치를 A로 (geolocation) ---------- */
    var geoBtn = $("#geo-btn"), geoStatus = $("#geo-status");
    function distKm(lat1, lon1, lat2, lon2) {
      var R = 6371, toRad = Math.PI / 180;
      var dLat = (lat2 - lat1) * toRad, dLon = (lon2 - lon1) * toRad;
      var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
      return 2 * R * Math.asin(Math.sqrt(Math.min(1, a)));
    }
    function nearestRegion(lat, lon) {
      var best = null, bestD = Infinity, ks = Object.keys(D.regions);
      for (var i = 0; i < ks.length; i++) {
        var c = D.regions[ks[i]].c;
        if (!c) continue;
        var d = distKm(lat, lon, c[0], c[1]);
        if (d < bestD) { bestD = d; best = ks[i]; }
      }
      return best ? { slug: best, km: bestD } : null;
    }
    if (geoBtn) geoBtn.addEventListener("click", function () {
      if (!navigator.geolocation) {
        UIState.line(geoStatus, "gps-unsupported", "이 브라우저는 위치 기능을 지원하지 않습니다 — 위 ‘A 동네’에서 직접 고르세요. 위치 없이도 판정은 그대로 쓸 수 있습니다.");
        return;
      }
      geoBtn.disabled = true; geoBtn.textContent = "위치 확인 중…";
      UIState.line(geoStatus, "busy", "위치 권한을 묻는 중입니다… 브라우저가 허용하면 가장 가까운 동네를 A로 고릅니다.");
      navigator.geolocation.getCurrentPosition(function (pos) {
        geoBtn.disabled = false; geoBtn.textContent = "내 위치를 A로";
        var n = nearestRegion(pos.coords.latitude, pos.coords.longitude);
        if (!n) { UIState.line(geoStatus, "gps-unavailable", "가까운 동네를 찾지 못했습니다 — 위 ‘A 동네’에서 직접 고르세요."); return; }
        if (n.slug === bB.value) { var t = bB.value; bB.value = bA.value; bA.value = t; } else { bA.value = n.slug; }
        onChange();
        var r = D.regions[bA.value];
        if (n.km > 40) UIState.line(geoStatus, "gps-outside", "내 위치에서 가장 가까운 75개 동네는 " + r.short + " (약 " + Math.round(n.km) + "km) — 75개 동네 밖입니다. 위 ‘A 동네’에서 직접 골라 주세요.");
        else UIState.line(geoStatus, "ok", "내 위치에서 가장 가까운 동네 — " + r.short + " (약 " + (n.km < 10 ? n.km.toFixed(1) : Math.round(n.km)) + "km)를 A로 골랐습니다. 다른 동네라면 위에서 바꾸세요.");
      }, function (err) {
        geoBtn.disabled = false; geoBtn.textContent = "내 위치를 A로";
        if (err && err.code === 1) UIState.line(geoStatus, "gps-denied", "위치 권한이 거부됐습니다 — 브라우저 주소창의 위치 권한을 허용하거나, 위 ‘A 동네’에서 직접 고르세요. 위치 없이도 판정은 그대로 쓸 수 있습니다.");
        else if (err && err.code === 3) UIState.line(geoStatus, "gps-timeout", "위치 확인이 8초 안에 끝나지 않았습니다 — 다시 누르거나 위 ‘A 동네’에서 직접 고르세요.");
        else UIState.line(geoStatus, "gps-unavailable", "지금 위치를 확인할 수 없습니다 — 잠시 뒤 다시 누르거나 위 ‘A 동네’에서 직접 고르세요.");
      }, { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 });
    });

    /* ---------- 영수증 이미지 (Canvas PNG 1080×2048 — v8: 현장 질문 3가지 포함) ---------- */
    var C_W = 1080, C_H = 2048;
    var receiptLastY = 0;
    var INK = "#16150f", INK2 = "#3d3a2c", INK3 = "#6d6956", HAIR = "#c8c1ac", VERM = "#bf3625", PAPER = "#fbf9f1";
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
    function fitFont(ctx, text, weight, px, family, maxW, minPx) {
      var p = px;
      ctx.font = weight + " " + p + "px " + family;
      while (p > minPx && ctx.measureText(text).width > maxW) { p -= 2; ctx.font = weight + " " + p + "px " + family; }
      return p;
    }
    function drawReceiptCanvas(j) {
      var canvas = document.createElement("canvas");
      canvas.width = C_W; canvas.height = C_H;
      var ctx = canvas.getContext && canvas.getContext("2d");
      if (!ctx) return null;
      var ra = j.ra, rb = j.rb, ind = j.ind, W = C_W, L0 = 72, R0 = C_W - 72;
      try {
        ctx.textBaseline = "alphabetic";
        ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, C_H);
        // top edge dots (thermal receipt)
        ctx.fillStyle = INK;
        for (var dx = L0; dx < R0; dx += 22) { ctx.fillRect(dx, 34, 10, 3); }
        ctx.textAlign = "left"; ctx.fillStyle = INK; ctx.font = "900 40px " + SERIF;
        ctx.fillText("상권 오디션", L0, 100);
        ctx.textAlign = "right"; ctx.fillStyle = INK2; ctx.font = "500 24px " + SANS;
        ctx.fillText("NO. " + j.serial, R0, 96);
        ctx.textAlign = "left"; ctx.fillStyle = INK3; ctx.font = "500 23px " + SANS;
        ctx.fillText("GenRank.com 지역 지수 " + D.week.label + " · " + D.week.start + " 측정 · 행정안전부 주민등록 인구 " + D.pop.asOf, L0, 140);
        dashedLine(ctx, L0, R0, 164, INK, 2);

        ctx.fillStyle = INK; ctx.font = "900 68px " + SERIF;
        ctx.fillText("1:1 판정 영수증", L0, 252);
        ctx.fillStyle = INK2; ctx.font = "700 30px " + SANS;
        ctx.fillText(ind[1] + " · " + ind[4], L0, 302);

        // ticket A / B
        var ty = 350, colW = 430, midX = W / 2, boxH = 286;
        ctx.strokeStyle = INK; ctx.lineWidth = 2;
        ctx.strokeRect(L0, ty, colW, boxH);
        ctx.strokeRect(R0 - colW, ty, colW, boxH);
        ctx.strokeStyle = HAIR; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(midX, ty + 30); ctx.lineTo(midX, ty + boxH - 30); ctx.stroke();
        drawTicket(ctx, L0, ty, colW, "A · 계약하려는 동네", ra, j.state_a, false);
        drawTicket(ctx, R0 - colW, ty, colW, "B · 맞붙일 옆 동네", rb, j.state_b, false);
        ctx.textAlign = "center"; ctx.fillStyle = INK; ctx.font = "900 34px " + SERIF;
        ctx.fillText("VS", midX, ty + 150);
        ctx.textAlign = "left";

        // rounds
        var ry = 706;
        dashedLine(ctx, L0, R0, ry - 50, INK, 2);
        for (var i = 0; i < j.rounds.length; i++) {
          var rd = j.rounds[i];
          var pt = rd.winner === "a" ? "A +" + rd.points : (rd.winner === "b" ? "B +" + rd.points : "동점 0점");
          ctx.fillStyle = INK3; ctx.font = "700 26px " + SANS;
          ctx.fillText(rd.no + "  " + rd.label + " · " + rd.points + "점", L0, ry);
          ctx.textAlign = "right"; ctx.fillStyle = rd.winner === "draw" ? INK3 : VERM; ctx.font = "700 27px " + SANS;
          ctx.fillText(pt, R0, ry);
          ctx.textAlign = "left";
          ctx.fillStyle = INK; ctx.font = "500 28px " + SANS;
          var valA = "A " + ra.short + " · " + rd.a, valB = "B " + rb.short + " · " + rd.b;
          ctx.fillText("A " + ra.short + " · " + fitText(ctx, rd.a, "500 28px " + SANS, 250), L0, ry + 38);
          ctx.textAlign = "right";
          ctx.fillText("B " + rb.short + " · " + fitText(ctx, rd.b, "500 28px " + SANS, 250), R0, ry + 38);
          ctx.textAlign = "left";
          ry += 86;
        }
        ry += 2;
        dashedLine(ctx, L0, R0, ry, INK, 2);
        ry += 98;

        // verdict
        var stamp = j.winner === "a" ? "A 승" : (j.winner === "b" ? "B 승" : "무승부");
        ctx.fillStyle = INK; ctx.font = "900 64px " + SERIF;
        var scoreTxt = ra.short + " " + j.a_score + " : " + j.b_score + " " + rb.short;
        fitFont(ctx, scoreTxt, "900", 64, SERIF, 660, 36);
        ctx.fillText(scoreTxt, L0, ry);
        // stamp box
        ctx.save();
        ctx.translate(R0 - 90, ry - 28); ctx.rotate(-4 * Math.PI / 180);
        if (j.winner === "b" || j.winner === "a") { ctx.strokeStyle = VERM; ctx.lineWidth = 5; ctx.strokeRect(-96, -46, 192, 92); ctx.fillStyle = VERM; }
        else { ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.strokeRect(-96, -46, 192, 92); ctx.fillStyle = INK; }
        ctx.textAlign = "center"; ctx.font = "900 42px " + SERIF; ctx.fillText(stamp, 0, 15);
        ctx.restore();
        ctx.textAlign = "left";
        ry += 48;
        var lead = j.winner === "a" ? ("도장은 A " + ra.short + "에. ") : (j.winner === "b" ? ("도장은 B " + rb.short + "에. ") : "아직 도장을 찍지 마세요. ");
        ctx.fillStyle = INK; ctx.font = "500 27px " + SANS;
        var wl = wrapLines(ctx, lead + j.why, R0 - L0 - 10);
        for (var li = 0; li < wl.length && li < 3; li++) { ctx.fillText(wl[li], L0, ry); ry += 38; }
        if (j.same_pop) {
          ctx.fillStyle = INK2; ctx.font = "700 25px " + SANS;
          ctx.fillText("같은 인구 조건 — A " + fmt(ra.pop) + "명 vs B " + fmt(rb.pop) + "명 · 차이 " + fmt(j.pop_diff) + "명(" + num1(j.pop_pct) + "%)", L0, ry + 6);
          ry += 40;
        }
        ry += 14;
        dashedLine(ctx, L0, R0, ry, INK, 2);
        ry += 46;

        // question texts
        ctx.fillStyle = INK3; ctx.font = "700 24px " + SANS;
        ctx.fillText("질문 원문 · 발행 기준", L0, ry); ry += 40;
        var qa = Audition.qOf(ra, j.idx), qb = Audition.qOf(rb, j.idx);
        ctx.fillStyle = INK; ctx.font = "500 26px " + SANS;
        qLine(ctx, "A " + ra.short, qa, j.state_a, ra.short + " " + ind[2] + " 추천해 줘", L0, ry, R0 - L0); ry += 44;
        qLine(ctx, "B " + rb.short, qb, j.state_b, rb.short + " " + ind[2] + " 추천해 줘", L0, ry, R0 - L0); ry += 34;
        dashedLine(ctx, L0, R0, ry, INK, 2);
        ry += 36;

        // v8: 이 동네를 고르기 전 반드시 물어볼 3가지 — 현장 질문 3개 + 한 줄 근거 (겹침 없이 자동 맞춤)
        var kit = Audition.fieldKit(j);
        var Wr = j.winner === "a" ? ra : rb, Lr = j.winner === "a" ? rb : ra;
        var swr = j.winner === "a" ? j.state_a : j.state_b;
        var cRatioR = num1(Math.max(ra.count, rb.count) / Math.max(1, Math.min(ra.count, rb.count)));
        var rtxtR = j.rounds[1].ratio ? (num1(j.rounds[1].ratio) + "배") : "—";
        var evShort = [
          "근거 — 10만 명당 질문 밀도 " + num2(Wr.dens) + "개 vs " + num2(Lr.dens) + "개 (" + rtxtR + ") · " + ind[1] + " 질문 " + (swr === 2 ? "있음" : (swr === 1 ? "공개 전" : "없음")),
          "근거 — 주민 " + fmt(Wr.pop) + "명 vs " + fmt(Lr.pop) + "명" + (j.same_pop ? (" · 차이 " + fmt(j.pop_diff) + "명(" + num1(j.pop_pct) + "%)") : ""),
          "근거 — 전체 질문 업종 " + Wr.count + "개 vs " + Lr.count + "개 (" + cRatioR + "배)"
        ];
        ctx.fillStyle = INK; ctx.font = "900 30px " + SERIF;
        ctx.fillText(kit.title, L0, ry); ry += 34;
        var limitY = C_H - 212; /* 1836 — QA 기준(lastY+10 < 1848) 안쪽, 푸터 점선(1866)과 30px 이상 간격 */
        var plan = null, pick = null;
        var tries = [];
        for (var ti = 0; ti < 6; ti++) { tries.push({ f: 1 - ti * 0.05, ev: true }); }
        for (var tj = 0; tj < 4; tj++) { tries.push({ f: 1 - tj * 0.05, ev: false }); }
        for (var tt = 0; tt < tries.length && !plan; tt++) {
          var tf = tries[tt].f, withEv = tries[tt].ev;
          var qPx = Math.round(22 * tf), ePx = Math.round(17 * tf), lPx = Math.round(21 * tf);
          var qTop = Math.round(26 * tf), qStep = Math.round(26 * tf), eTop = Math.round(22 * tf), eStep = Math.round(20 * tf), labGap = Math.round(30 * tf);
          var ytest = ry, items = [];
          for (var ki = 0; ki < kit.items.length; ki++) {
            var it = kit.items[ki];
            ctx.font = "500 " + qPx + "px " + SANS;
            var qls = wrapLines(ctx, it.q, R0 - L0 - 8);
            var els = [];
            if (withEv) { ctx.font = "500 " + ePx + "px " + SANS; els = wrapLines(ctx, evShort[ki], R0 - L0 - 8); }
            ytest += qTop + (qls.length - 1) * qStep;
            if (els.length) ytest += eTop + (els.length - 1) * eStep;
            ytest += labGap;
            items.push({ it: it, qls: qls, els: els });
          }
          ytest -= labGap;
          if (ytest <= limitY) { plan = items; pick = { q: qPx, e: ePx, l: lPx, qt: qTop, qs: qStep, et: eTop, es: eStep, lg: labGap, end: ytest }; }
        }
        if (plan) {
          for (var pi = 0; pi < plan.length; pi++) {
            var pl = plan[pi];
            ctx.fillStyle = VERM; ctx.font = "700 " + pick.l + "px " + SANS;
            ctx.fillText(pl.it.no + " · " + pl.it.who, L0, ry);
            ry += pick.qt;
            ctx.fillStyle = INK; ctx.font = "500 " + pick.q + "px " + SANS;
            for (var qi = 0; qi < pl.qls.length; qi++) { ctx.fillText(pl.qls[qi], L0, ry); if (qi < pl.qls.length - 1) ry += pick.qs; }
            if (pl.els.length) {
              ry += pick.et;
              ctx.fillStyle = INK3; ctx.font = "500 " + pick.e + "px " + SANS;
              for (var ei = 0; ei < pl.els.length; ei++) { ctx.fillText(pl.els[ei], L0, ry); if (ei < pl.els.length - 1) ry += pick.es; }
            }
            ry += pick.lg;
          }
          ry -= pick.lg;
        }
        receiptLastY = ry;

        // footer
        var fy = C_H - 132;
        dashedLine(ctx, L0, R0, fy - 50, INK, 2);
        ctx.fillStyle = INK2; ctx.font = "700 24px " + SANS;
        ctx.fillText("다음 오디션 갱신 " + D.nextUpdateLabel + " · 매주 월요일 06:00 KST", L0, fy);
        ctx.fillStyle = INK3;
        var footLines = [
          "다시 뽑기: adqwzx.github.io/unasked-neighborhood/?industry=" + j.key + "&a=" + j.a + "&b=" + j.b,
          "부족한 질문 제안: genrank.com/ko-kr/proposals · 데이터: 출처 GenRank.com · 인구: 행정안전부 주민등록 인구통계 " + D.pop.asOf + " · AI 추천은 품질·판매 순위가 아닙니다.",
          "심사위원: GenRank.com 지역 패널 " + D.models.length + "곳 가중 합산 · 방법론 v7.2"
        ];
        var footPx = 21;
        for (var fi = 0; fi < footLines.length; fi++) footPx = Math.min(footPx, fitFont(ctx, footLines[fi], "400", 21, SANS, R0 - L0, 12));
        ctx.font = "400 " + footPx + "px " + SANS;
        for (var fj = 0; fj < footLines.length; fj++) ctx.fillText(footLines[fj], L0, fy + 34 + fj * 32);
      } catch (e) { return null; }
      return canvas;
    }
    function dashedLine(ctx, x1, x2, y, color, lw) {
      ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.setLineDash([10, 8]);
      ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke(); ctx.setLineDash([]);
    }
    function fitText(ctx, text, font, maxW) {
      ctx.font = font;
      if (ctx.measureText(text).width <= maxW) return text;
      var s = String(text);
      while (s.length > 2 && ctx.measureText(s + "…").width > maxW) s = s.slice(0, -1);
      return s + "…";
    }
    function drawTicket(ctx, x, y, w, tag, r, st, isB) {
      ctx.textAlign = "left";
      ctx.fillStyle = INK3; ctx.font = "700 21px " + SANS; ctx.fillText(tag, x + 18, y + 34);
      ctx.fillStyle = INK; fitFont(ctx, r.short, "900", 72, SERIF, w - 36, 34); ctx.fillText(r.short, x + 16, y + 106);
      ctx.fillStyle = INK2; ctx.font = "500 22px " + SANS; ctx.fillText(fitText(ctx, r.full, "500 22px " + SANS, w - 36), x + 18, y + 138);
      ctx.fillStyle = st === 2 ? INK : VERM; ctx.font = "700 23px " + SANS;
      ctx.fillText(st === 2 ? "공개 질문 있음" : (st === 1 ? "공개 전(미통과)" : "공개 질문 없음"), x + 18, y + 172);
      ctx.fillStyle = INK2; ctx.font = "500 21px " + SANS;
      ctx.fillText(fitText(ctx, "주민 " + fmt(r.pop) + "명 · 전체 질문 업종 " + r.count + "개", "500 21px " + SANS, w - 36), x + 18, y + 206);
      ctx.fillText(fitText(ctx, "10만 명당 " + num2(r.dens) + "개 · 75곳 중 " + r.densRankHigh + "위", "500 21px " + SANS, w - 36), x + 18, y + 234);
      ctx.fillStyle = INK3;
      fitFont(ctx, "행정안전부 " + D.pop.asOf + " · " + r.mois, "400", 19, SANS, w - 36, 15);
      ctx.fillText("행정안전부 " + D.pop.asOf + " · " + r.mois, x + 18, y + 262);
    }
    function qLine(ctx, who, q, st, proposal, x, y, maxW) {
      var txt = q ? "‘" + q.t + "’ · 동의 모델 " + q.m + "곳 · 응답 이름 " + q.e + "곳"
        : (st === 0 ? "공개 질문 없음 — 질문 제안 ‘" + proposal + "’" : "발행 기준 통과 대기 중");
      ctx.fillText(fitText(ctx, who + "  " + txt, "500 26px " + SANS, maxW), x, y);
    }
    function saveReceipt(btn) {
      var c = current();
      var j = Audition.judge(c.key, c.a, c.b);
      if (!j) return;
      var canvas = drawReceiptCanvas(j);
      if (!canvas || !canvas.toBlob) { flash(btn, false, "", "영수증 그림을 만들지 못했습니다 — 화면을 캡처해 주세요"); return; }
      var fname = "sangkwon-audition-" + j.key + "-" + j.a + "-vs-" + j.b + ".png";
      canvas.toBlob(function (blob) {
        if (!blob) { flash(btn, false, "", "영수증 그림을 만들지 못했습니다 — 화면을 캡처해 주세요"); return; }
        try {
          var url = URL.createObjectURL(blob);
          var a = document.createElement("a");
          a.href = url; a.download = fname;
          document.body.appendChild(a); a.click();
          setTimeout(function () { try { URL.revokeObjectURL(url); a.remove(); } catch (e) {} }, 1500);
          flash(btn, true, "저장됨 — PNG 확인", "저장 실패 — 브라우저가 내려받기를 막았습니다");
        } catch (e2) { flash(btn, false, "", "저장 실패 — 브라우저가 내려받기를 막았습니다"); }
      }, "image/png");
    }
    document.addEventListener("click", function (e) {
      var pb = e.target.closest ? e.target.closest("[data-png]") : null;
      if (pb) saveReceipt(pb);
    });
    // 외부(테스트)에서 캔버스 크기·마지막 줄 위치를 확인할 수 있게 노출
    window.AuditionCanvas = { draw: function () { var c = current(); var j = Audition.judge(c.key, c.a, c.b); receiptLastY = 0; var cv = drawReceiptCanvas(j); return { j: j, canvas: cv, lastY: receiptLastY, h: C_H, w: C_W }; } };

    /* ---------- .ics 캘린더 ---------- */
    function download(name, mime, text) {
      try {
        var blob = new Blob([text], { type: mime });
        var a = document.createElement("a");
        a.href = URL.createObjectURL(blob); a.download = name;
        document.body.appendChild(a); a.click();
        setTimeout(function () { try { URL.revokeObjectURL(a.href); a.remove(); } catch (e) {} }, 1500);
        return true;
      } catch (e) { return false; }
    }
    function buildICS() {
      var start = new Date(D.nextUpdate);
      var end = new Date(start.getTime() + 30 * 60000);
      function z(d) { return d.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z"; }
      var c = current();
      var j = Audition.judge(c.key, c.a, c.b);
      var url = shareUrl();
      return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//sangkwon-audition//KO", "CALSCALE:GREGORIAN",
        "BEGIN:VEVENT",
        "UID:sangkwon-" + D.nextUpdate.slice(0, 10) + "-" + c.key + "-" + c.a + "@adqwzx.github.io",
        "DTSTAMP:" + z(new Date()),
        "DTSTART:" + z(start), "DTEND:" + z(end),
        "SUMMARY:상권 오디션 — " + j.ind[1] + " " + j.ra.short + " vs " + j.rb.short + " 승패 확인",
        "DESCRIPTION:매주 월요일 06:00 KST 새 측정 주가 반영됩니다. 워치리스트에서 이 대진의 승패가 뒤집혔는지 확인하세요. " + url,
        "URL:" + url,
        "BEGIN:VALARM", "TRIGGER:-PT15M", "ACTION:DISPLAY", "DESCRIPTION:상권 오디션 주간 갱신 확인", "END:VALARM",
        "END:VEVENT", "END:VCALENDAR"].join("\r\n");
    }
    $$("[data-ics]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var ok = download("sangkwon-audition-weekly.ics", "text/calendar;charset=utf-8", buildICS());
        flash(btn, ok, "내려받음 — .ics 파일 열기", "내려받기 실패 — 브라우저가 파일 저장을 막았습니다");
      });
    });

    /* ---------- 검색 (동네·업종 이름) ---------- */
    var searchInput = $("#q-search"), searchOut = $("#search-out"), searchClear = $("#search-clear");
    function norm(s) { return String(s || "").toLowerCase().replace(/\s+/g, ""); }
    var regList = Object.keys(D.regions).map(function (sl) {
      var r = D.regions[sl];
      return { kind: "region", val: sl, text: r.short + " — " + r.name, sub: r.province + " · " + r.count + "개 업종", hay: norm([r.short, r.name, r.full, r.province, sl].join(" ")) };
    });
    var indList = D.industries.map(function (it) {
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
        searchOut.innerHTML = UIState.panelHTML("empty", "‘" + esc(q) + "’와 맞는 동네·업종이 없습니다.", "이름의 일부만 넣어 보세요 — 예: ‘성북’, ‘미용’, ‘목동’.", '<button type="button" class="btn btn-ghost" data-search-clear>검색 지우기</button>');
        return;
      }
      var h = "";
      if (rs.length) h += '<div class="search-group"><p class="sg-h">동네 ' + rs.length + '곳 — 고르면 A 동네가 됩니다</p>' + rs.map(function (x) { return '<button type="button" class="sg-item" data-kind="region" data-val="' + esc(x.val) + '">' + esc(x.text) + '<small>' + esc(x.sub) + '</small></button>'; }).join("") + "</div>";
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
      if (kind === "region" && D.regions[val]) {
        if (val === bB.value) { bB.value = bA.value; }
        bA.value = val;
      }
      if (kind === "industry" && Audition.idxOf(val) !== undefined) bInd.value = val;
      searchInput.value = ""; renderSearch();
      onChange();
      try { document.getElementById("board").scrollIntoView({ behavior: "smooth", block: "start" }); } catch (err) {}
    });

    /* ---------- v6: 3초 블라인드 예측 → 반전 판정 ---------- */
    var BLIND_KEY = "sangkwon.blind.v1";
    var blindBox = $("#blind"), blindOut = $("#blind-out"), blindScore = $("#blind-score"), blindShareEl = $("#blind-share-text");
    var blindLog = storeGet(BLIND_KEY); if (!Array.isArray(blindLog)) blindLog = [];
    var blindJ = null, blindIdx = 0;
    function blindId(c) { return c.key + "|" + c.a + "|" + c.b; }
    function blindEntry(c) { var id = blindId(c); for (var i = blindLog.length - 1; i >= 0; i--) { if (blindLog[i].k === id) return blindLog[i]; } return null; }
    function blindScoreText() {
      if (!blindLog.length) return "내 직감 성적 — 아직 없음 · 고르면 이 브라우저에 쌓인다";
      var hit = 0, flip = 0;
      for (var i = 0; i < blindLog.length; i++) { if (blindLog[i].hit) hit++; else if (blindLog[i].winner !== "draw") flip++; }
      return "내 직감 성적 " + blindLog.length + "전 " + hit + "승 " + flip + "반전 · 적중률 " + Math.round(hit / blindLog.length * 100) + "%";
    }
    function blindRevealHTML(j, pick) {
      var L = Audition.links(j.key, j.a, j.b);
      var ra = j.ra, rb = j.rb, w = j.winner;
      var res, stamp;
      if (!pick) { res = "open"; stamp = "정답 — " + j.headline; }
      else if (w === "draw") { res = "draw"; stamp = "무승부 — 직감 적중 없음"; }
      else if (pick === w) { res = "hit"; stamp = "적중 — 내 직감이 맞혔다"; }
      else { res = "flip"; stamp = "반전 — 내 직감이 뒤집혔다"; }
      var pickTxt = pick ? "내 예측 " + (pick === "a" ? "A " + ra.short : "B " + rb.short) + " → " : "";
      var winTxt = w === "draw" ? "무승부 " + j.a_score + " : " + j.b_score : "도장은 " + (w === "a" ? "A " + ra.short : "B " + rb.short) + " — " + ra.short + " " + j.a_score + " : " + j.b_score + " " + rb.short;
      var ratio = (j.rounds[1] && j.rounds[1].ratio) ? " · 밀도 차 <b>" + num1(j.rounds[1].ratio) + "배</b>" : "";
      var html = '<p class="blind-stamp">' + esc(stamp) + "</p>" +
        '<p class="blind-win">' + esc(pickTxt + winTxt) + "</p>" +
        '<p class="blind-why">' + esc(j.why) + "</p>" +
        '<p class="blind-nums">전체 질문 업종 <b>' + esc(ra.short) + " " + ra.count + "개 · 10만 명당 " + num2(ra.dens) + '개</b> <a class="gr-in" href="' + L.gr_a + '" target="_blank" rel="noopener">' + esc(ra.short) + ' 지역 지수 원문 ↗</a> vs <b>' + esc(rb.short) + " " + rb.count + "개 · 10만 명당 " + num2(rb.dens) + '개</b> <a class="gr-in" href="' + L.gr_b + '" target="_blank" rel="noopener">' + esc(rb.short) + ' 지역 지수 원문 ↗</a> — <b>인구 차 ' + fmt(j.pop_diff) + "명(" + num1(j.pop_pct) + "%)</b>" + ratio + ' · <a class="gr-in" href="' + L.gr_ind + '" target="_blank" rel="noopener">' + esc(j.ind[1]) + ' 업종 지수 원문 ↗</a></p>';
      return { res: res, html: html };
    }
    function blindShareTextOf(j, pick) {
      var w = j.winner;
      var tail = !pick ? ("정답은 " + j.headline) : (w === "draw" ? "무승부 (" + j.headline + ")" : ((pick === w ? "적중!" : "반전! 내 예측은 " + (pick === "a" ? j.ra.short : j.rb.short)) + " (" + j.headline + ")"));
      var url = location.origin + location.pathname + paramsOf(current()) + "#blind";
      return "3초 블라인드 상권 대결 — " + j.ind[1] + " " + j.ra.short + " vs " + j.rb.short + ": 주민 수 차이 " + num1(j.pop_pct) + "%, " + tail + ". AI 질문 업종 " + j.ra.count + "개 vs " + j.rb.count + "개, 10만 명당 " + num2(j.ra.dens) + "개 vs " + num2(j.rb.dens) + "개. " + url;
    }
    function blindSync(j) {
      if (!blindBox) return;
      blindJ = j;
      var c = current();
      var blindQ = $("#blind-title"), sub = $("#blind-sub");
      var aName = $("#blind-a-name"), bName = $("#blind-b-name"), aPop = $("#blind-a-pop"), bPop = $("#blind-b-pop");
      if (blindQ) blindQ.innerHTML = "<b>" + esc(j.ind[1]) + " AI 질문</b>이 더 많은 동네는? 주민 수 차이 <b>" + num1(j.pop_pct) + "%</b>(" + fmt(j.pop_diff) + "명)";
      var hintEl = $("#blind-hint");
      if (hintEl) hintEl.textContent = "A " + j.ra.short + " 아니면 B " + j.rb.short + " — AI 질문이 더 많은 쪽에 건다. 고르는 순간 실제 판정이 열린다. 맞히면 적중, 틀리면 반전.";
      if (sub) sub.textContent = "A " + j.ra.short + " " + fmt(j.ra.pop) + "명 vs B " + j.rb.short + " " + fmt(j.rb.pop) + "명 · " + j.ra.full + " / " + j.rb.full + " · " + D.week.label + " GenRank.com 지역 지수";
      if (aName) aName.textContent = j.ra.short; if (bName) bName.textContent = j.rb.short;
      if (aPop) aPop.textContent = fmt(j.ra.pop) + "명에 건다"; if (bPop) bPop.textContent = fmt(j.rb.pop) + "명에 건다";
      var e = blindEntry(c);
      var rv = blindRevealHTML(j, e ? e.pick : null);
      if (blindOut) { blindOut.innerHTML = rv.html; blindOut.setAttribute("data-result", rv.res); }
      blindBox.setAttribute("data-state", e ? "revealed" : "idle");
      var blindSum = $("#blind-sum");
      if (blindSum) blindSum.textContent = j.ind[1] + " AI 질문이 더 많은 동네는? — " + j.ra.short + " vs " + j.rb.short + (e ? (j.winner === "draw" ? " · 결과: 무승부 " + j.headline : (e.hit ? " · 내 직감 적중 — " : " · 내 직감 반전 — ") + j.headline) : " · 먼저 직감으로 고르고 판정을 연다");
      $$(".blind-btn", blindBox).forEach(function (b) { b.classList.toggle("is-picked", !!(e && b.getAttribute("data-blind-pick") === e.pick)); b.setAttribute("aria-pressed", (e && b.getAttribute("data-blind-pick") === e.pick) ? "true" : "false"); });
      if (blindShareEl) blindShareEl.textContent = blindShareTextOf(j, e ? e.pick : null);
      if (blindScore) blindScore.textContent = blindScoreText();
    }
    if (blindBox) blindBox.addEventListener("click", function (ev) {
      var b = ev.target.closest ? ev.target.closest("[data-blind-pick]") : null;
      if (!b || !blindJ) return;
      var pick = b.getAttribute("data-blind-pick");
      var j = blindJ, c = current();
      var now = new Date();
      var rec = { k: blindId(c), key: c.key, a: c.a, b: c.b, pick: pick, winner: j.winner, hit: (pick === j.winner), headline: j.headline, week: D.week.label, when: (now.getMonth() + 1) + "/" + now.getDate() + " " + pad(now.getHours()) + ":" + pad(now.getMinutes()) };
      blindLog = blindLog.filter(function (x) { return x.k !== rec.k; });
      blindLog.unshift(rec);
      if (blindLog.length > 60) blindLog = blindLog.slice(0, 60);
      storeSet(BLIND_KEY, blindLog);
      blindSync(j);
      try { blindOut.scrollIntoView({ behavior: "smooth", block: "nearest" }); } catch (err) {}
    });
    var blindNextBtn = $("#blind-next");
    if (blindNextBtn) blindNextBtn.addEventListener("click", function () {
      var list = (D.blindPairs || []).filter(function (x) { return D.regions[x.a] && D.regions[x.b] && Audition.idxOf(x.key) !== undefined; });
      if (!list.length) return;
      blindIdx = (blindIdx + 1) % list.length;
      var p = list[blindIdx];
      bInd.value = p.key; bA.value = p.a; bB.value = p.b;
      onChange();
      try { blindBox.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (err) {}
    });

    /* ---------- v6: 주간 재심사 대시보드 — 계약 D-Day + 체크리스트 ---------- */
    var DDAY_KEY = "sangkwon.dday.v1", CHECK_KEY = "sangkwon.checklist.v1";
    var ddayInput = $("#dday-date"), ddayOut = $("#dday-out"), ddayClear = $("#dday-clear");
    var dcheck = $("#dcheck"), dcheckProg = $("#dcheck-progress");
    function ymdUTC(s) { var p = String(s).slice(0, 10).split("-"); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
    function todayUTC() { var n = new Date(); return Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()); }
    function rechecksBefore(ddayStr) {
      var target = ymdUTC(ddayStr), d = ymdUTC(D.nextUpdate), n = 0;
      if (!(d > 0)) return 0;
      while (d <= target && n < 520) { n++; d += 7 * 86400000; }
      return n;
    }
    function ddayRender() {
      if (!ddayOut) return;
      var val = ddayInput ? ddayInput.value : "";
      if (!val) { ddayOut.textContent = "날짜를 넣으면 오늘부터 계약 도장일까지 남은 날과, 그 전에 열리는 주간 재심(다음 갱신 " + D.nextUpdateLabel + ") 횟수를 세어 드린다."; return; }
      var days = Math.round((ymdUTC(val) - todayUTC()) / 86400000);
      var nw = rechecksBefore(val);
      var dtxt = days > 0 ? "계약 <b>D-" + days + "일</b>" : (days === 0 ? "계약 <b>D-DAY</b>" : "계약일이 " + (-days) + "일 지났다");
      var nx = days >= 0 ? "그 전 주간 재심 <b>" + nw + "회</b> (다음 갱신 " + esc(D.nextUpdateLabel) + " · 매주 월 06:00 KST)" : "다음 재심은 " + esc(D.nextUpdateLabel);
      ddayOut.innerHTML = dtxt + " (" + esc(val) + ") · " + nx;
    }
    function checkState() { var v = storeGet(CHECK_KEY); return (v && typeof v === "object") ? v : {}; }
    function checkRender() {
      if (!dcheck) return;
      var st = checkState(), n = 0, boxes = $$("input[data-check]", dcheck);
      boxes.forEach(function (c) { c.checked = !!st[c.getAttribute("data-check")]; if (c.checked) n++; });
      if (dcheckProg) dcheckProg.textContent = n + "/" + boxes.length + " 완료 · 체크 상태는 이 브라우저에만 저장된다";
    }
    if (dcheck) dcheck.addEventListener("change", function (e) {
      var c = e.target;
      if (!c || !c.getAttribute || !c.getAttribute("data-check")) return;
      var st = checkState(); st[c.getAttribute("data-check")] = c.checked; storeSet(CHECK_KEY, st); checkRender();
    });
    if (ddayInput) {
      var dsv = storeGet(DDAY_KEY); if (dsv && dsv.date) ddayInput.value = dsv.date;
      ddayInput.addEventListener("change", function () { storeSet(DDAY_KEY, { date: ddayInput.value }); ddayRender(); });
    }
    if (ddayClear) ddayClear.addEventListener("click", function () { if (ddayInput) ddayInput.value = ""; storeRemove(DDAY_KEY); ddayRender(); });
    checkRender();
    ddayRender();

    /* first paint */
    updateUrl(current());
    renderBoard();
  }

  /* ---------- 2. region page: proposal composer + bundle ---------- */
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
