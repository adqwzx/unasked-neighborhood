/* 묻지 않은 동네 — progressive enhancement (v2)
   0) status probe: read status.json; show slow / error states in the header strip
   1) atlas inspector (hover / keyboard focus on a tile) + GenRank source link
   2) quick check: 내 동네 × 업종 → measured/hole + proposal draft + GenRank source links
      + pin (localStorage) + last-visit comparison + share URL + .ics calendar + search
   3) region page: proposal composer + proposal bundle
   4) copy buttons, print buttons
   Without this script every page still shows its full static content. */
(function () {
  "use strict";

  var $ = function (sel, el) { return (el || document).querySelector(sel); };
  var $$ = function (sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var josa = function (word, withB, withoutB) { var ch = String(word).trim().slice(-1); var code = ch.charCodeAt(0); var has = (code >= 0xAC00 && code <= 0xD7A3) ? ((code - 0xAC00) % 28) > 0 : false; return has ? withB : withoutB; };
  var pad = function (n) { return (n < 10 ? "0" : "") + n; };
  function readJSON(id) { var el = document.getElementById(id); if (!el) return null; try { return JSON.parse(el.textContent); } catch (e) { return null; } }
  function storeGet(key) { try { var v = window.localStorage.getItem(key); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function storeSet(key, val) { try { window.localStorage.setItem(key, JSON.stringify(val)); return true; } catch (e) { return false; } }
  function storeRemove(key) { try { window.localStorage.removeItem(key); return true; } catch (e) { return false; } }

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
    copyTimers.set(btn, setTimeout(function () { btn.textContent = orig; btn.classList.remove("is-copied"); }, 2400));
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
      short: $("#ins-short"), full: $("#ins-full"), count: $("#ins-count"), missing: $("#ins-missing"),
      pub: $("#ins-pub"), miss: $("#ins-miss"), link: $("#ins-link"), gr: $("#ins-gr"), dots: $$("#ins-dots .dot")
    };
    var activeTile = null;
    var indexByKey = {};
    if (GAP) { for (var gi = 0; gi < GAP.industries.length; gi++) indexByKey[GAP.industries[gi][0]] = gi; }
    function setInspect(slug) {
      var a = ATLAS[slug]; if (!a) return;
      if (iv.short) iv.short.textContent = a.short;
      if (iv.full) iv.full.textContent = a.full;
      if (iv.count) iv.count.textContent = a.count;
      if (iv.missing) iv.missing.textContent = a.missing;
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

  /* ---------- 2. quick check (home) ---------- */
  var qRegion = $("#q-region"), qIndustry = $("#q-industry"), qOut = $("#quick-out");
  if (GAP && qRegion && qIndustry && qOut) {
    var PIN_KEY = "unm.pin.v1", VISIT_KEY = "unm.visit.v1";
    var INDEX = {};
    for (var ii = 0; ii < GAP.industries.length; ii++) INDEX[GAP.industries[ii][0]] = ii;
    var ROOT = GAP.root || "";
    var GR = GAP.gr || "https://www.genrank.com/ko-kr";

    function finderHTML(slug, key) {
      var r = GAP.regions[slug], idx = INDEX[key], ind = GAP.industries[idx];
      if (!r || !ind) return '<p class="empty">고른 동네·업종을 찾지 못했습니다. 목록에서 다시 골라 주세요.</p>';
      var name = ind[1], prop = ind[2], cov = ind[3];
      var hit = null;
      for (var j = 0; j < r.l.length; j++) { if (r.l[j][0] === idx) { hit = r.l[j]; break; } }
      var qUrl = GR + "/q/" + key + "--" + slug;
      var cUrl = GR + "/c/" + key;
      var crUrl = cUrl + "/r/" + slug;
      var rUrl = GR + "/r/" + slug;
      var h = "";
      if (hit) {
        h += '<p class="fo-head"><span class="stamp stamp-ok">측정 중</span><span class="fo-title" id="fo-title">' + esc(r.short) + "에는 " + esc(name) + " 질문이 있습니다.</span></p>";
        h += '<p class="fo-body" id="fo-body">GenRank.com 지역 지수(' + esc(GAP.week.label) + " · " + esc(GAP.week.start) + " 측정)에 " + esc(r.full) + "의 ‘" + esc(name) + "’ 질문이 있습니다. 질문 문장은 ‘" + esc(r.short + " " + prop + " 추천해 줘") + "’ 꼴이고, 측정 " + hit[2] + "주 · " + (hit[1] ? "발행 기준 통과" : "발행 기준 미통과") + "입니다. " + GAP.stats.regions + "개 동네 가운데 " + esc(name) + josa(name, "을", "를") + " 묻는 곳은 " + cov + "곳입니다.</p>";
        h += '<div class="draft-actions"><a class="btn btn-ink" href="' + qUrl + '" target="_blank" rel="noopener">GenRank 질문 원문 →</a><a class="btn btn-ghost" href="' + crUrl + '" target="_blank" rel="noopener">GenRank 지역 결과 →</a></div>';
        h += '<p class="fo-src"><span class="fo-src-h">GenRank.com 원문</span><a href="' + qUrl + '" target="_blank" rel="noopener">질문 원문 ‘' + esc(r.short + " " + prop + " 추천해 줘") + '’ ↗</a><a href="' + crUrl + '" target="_blank" rel="noopener">' + esc(r.short) + " " + esc(name) + ' 지역 결과 ↗</a><a href="' + cUrl + '" target="_blank" rel="noopener">' + esc(name) + ' 업종 지수 ↗</a><a href="' + rUrl + '" target="_blank" rel="noopener">' + esc(r.short) + " 지역 지수 ↗</a></p>";
        h += '<p class="fo-links" id="fo-links"><a href="' + ROOT + "r/" + slug + '/">' + esc(r.short) + ' 동네 페이지</a> · <a href="' + ROOT + "u/" + key + '/">' + esc(name) + " 업종 페이지</a></p>";
      } else {
        h += '<p class="fo-head"><span class="stamp stamp-gap">구멍</span><span class="fo-title" id="fo-title">' + esc(r.short) + "에는 " + esc(name) + " 질문이 없습니다.</span></p>";
        h += '<p class="fo-body" id="fo-body">GenRank.com 지역 지수(' + esc(GAP.week.label) + " · " + esc(GAP.week.start) + " 측정)에 " + esc(r.full) + "의 " + esc(name) + " 질문은 없습니다. " + GAP.stats.regions + "개 동네 가운데 " + esc(name) + josa(name, "을", "를") + " 묻는 곳은 " + cov + "곳입니다.</p>";
        h += '<div class="draft" id="fo-draft"><p class="draft-label">GenRank.com 질문 제안에 붙일 문장</p><p class="draft-text" id="draft-text">' + esc(r.short + " " + prop + " 추천해 줘") + '</p><div class="draft-actions"><button type="button" class="btn btn-ink" data-copy="#draft-text">문장 복사</button><a class="btn btn-ghost" href="' + GR + '/proposals" target="_blank" rel="noopener">GenRank.com 질문 제안으로 →</a></div></div>';
        h += '<p class="fo-src"><span class="fo-src-h">GenRank.com 원문</span><a href="' + cUrl + '" target="_blank" rel="noopener">' + esc(name) + ' 업종 지수 ↗</a><a href="' + cUrl + '#regions" target="_blank" rel="noopener">' + esc(name) + ' 지역별 결과 ↗</a><a href="' + rUrl + '" target="_blank" rel="noopener">' + esc(r.short) + ' 지역 지수 ↗</a><a href="' + GR + '/proposals" target="_blank" rel="noopener">질문 제안 ↗</a></p>';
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
      parts.push("다음 자동 갱신 " + GAP.nextUpdateLabel + " — 그날 다시 오시면 바뀐 점을 먼저 보여 드립니다.");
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
      qOut.innerHTML = finderHTML(qRegion.value, qIndustry.value);
      updatePinUI();
      updateVisitStatus();
    }

    qRegion.addEventListener("change", renderQuick);
    qIndustry.addEventListener("change", renderQuick);

    /* URL parameters + pin */
    var notice = $("#url-notice");
    function setNotice(msg) { if (!notice) return; if (msg) { notice.textContent = msg; notice.hidden = false; } else { notice.hidden = true; notice.textContent = ""; } }
    var params = new URLSearchParams(location.search);
    var pr = params.get("region"), pi = params.get("industry");
    var bad = [];
    if (pr) { if (GAP.regions[pr]) qRegion.value = pr; else bad.push("동네 ‘" + pr + "’"); }
    if (pi) { if (INDEX[pi] !== undefined) qIndustry.value = pi; else bad.push("업종 ‘" + pi + "’"); }
    if (bad.length) setNotice("주소에 있는 " + bad.join("·") + "를 찾을 수 없습니다. " + GAP.stats.regions + "개 동네·" + GAP.stats.industries + "개 업종 가운데 하나를 고르거나 위 ‘이름으로 찾기’로 찾아보세요. 지금은 기본값(또는 핀)으로 결과를 보여 드립니다.");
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
        searchOut.innerHTML = '<p class="search-empty">한 글자로는 찾기 어렵습니다 — 두 글자 이상 넣어 주세요. 예: ‘성북’, ‘미용’.</p>';
        return;
      }
      var rs = regList.filter(function (x) { return x.hay.indexOf(nq) >= 0; }).slice(0, 8);
      var is = indList.filter(function (x) { return x.hay.indexOf(nq) >= 0; }).slice(0, 8);
      if (!rs.length && !is.length) {
        searchOut.innerHTML = '<p class="search-empty">‘' + esc(q) + '’와 맞는 동네·업종이 없습니다. 이름의 일부만 넣어 보세요 — 예: ‘성북’, ‘미용’, ‘강남’.</p>';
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
