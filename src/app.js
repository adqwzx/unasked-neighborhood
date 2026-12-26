/* 묻지 않은 동네 — progressive enhancement
   1) atlas inspector (hover / keyboard focus on a tile)
   2) gap finder (region × industry → measured or hole + proposal draft)
   3) region-page proposal composer
   4) copy buttons
   Without this script every page still shows its full static content. */
(function () {
  "use strict";

  var $ = function (sel, el) { return (el || document).querySelector(sel); };
  var $$ = function (sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var josa = function (word, withB, withoutB) { var ch = String(word).trim().slice(-1); var code = ch.charCodeAt(0); var has = (code >= 0xAC00 && code <= 0xD7A3) ? ((code - 0xAC00) % 28) > 0 : false; return withB && !has ? withoutB : (has ? withB : withoutB); };
  function readJSON(id) { var el = document.getElementById(id); if (!el) return null; try { return JSON.parse(el.textContent); } catch (e) { return null; } }

  /* ---------- copy ---------- */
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
  document.addEventListener("click", function (e) {
    var btn = e.target.closest ? e.target.closest("[data-copy]") : null;
    if (!btn) return;
    var target = $(btn.getAttribute("data-copy"));
    if (!target) return;
    var text = (target.textContent || "").trim();
    if (!text) return;
    var orig = btn.getAttribute("data-label") || btn.textContent;
    btn.setAttribute("data-label", orig);
    copyText(text).then(function (ok) {
      btn.textContent = ok ? "복사됨 — 붙여넣기" : "복사 실패 — 길게 눌러 복사";
      btn.classList.toggle("is-copied", ok);
      clearTimeout(copyTimers.get(btn));
      copyTimers.set(btn, setTimeout(function () { btn.textContent = orig; btn.classList.remove("is-copied"); }, 2200));
    });
  });

  /* ---------- 1. atlas inspector ---------- */
  var ATLAS = readJSON("atlas-data");
  var GAP = readJSON("gap-data");
  var inspect = $("#inspect");
  if (ATLAS && inspect) {
    var iv = {
      short: $("#ins-short"), full: $("#ins-full"), count: $("#ins-count"), missing: $("#ins-missing"),
      pub: $("#ins-pub"), miss: $("#ins-miss"), link: $("#ins-link"), dots: $$("#ins-dots .dot")
    };
    var totalIndustries = Object.keys(GAP ? GAP.ind_meta || {} : {}).length || 91;
    var activeTile = null;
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
    // mark the default (seongbuk) tile active on load
    (function () { var d = $("#ins-link"); if (d) { var m = d.getAttribute("href").match(/r\/([^\/]+)\//); if (m) { activeTile = document.querySelector('.tile[data-slug="' + m[1] + '"]'); if (activeTile) activeTile.classList.add("is-active"); } } })();
  }

  /* ---------- 2. gap finder ---------- */
  var fRegion = $("#f-region"), fIndustry = $("#f-industry"), fOut = $("#finder-out");
  if (GAP && fRegion && fIndustry && fOut) {
    var ROOT = GAP.root || "";
    var outHead = $(".fo-head", fOut), outTitle = $("#fo-title", fOut), outBody = $("#fo-body", fOut);
    var drafts = { region: $("#f-region") };
    function renderFinder() {
      var rslug = fRegion.value, ikey = fIndustry.value;
      var r = GAP.regions[rslug]; if (!r) return;
      var idx = -1, ind = null;
      for (var i = 0; i < GAP.industries.length; i++) { if (GAP.industries[i][0] === ikey) { idx = i; ind = GAP.industries[i]; break; } }
      if (!ind) return;
      var name = ind[1], prop = ind[2], cov = ind[3];
      var hit = null;
      for (var j = 0; j < r.l.length; j++) { if (r.l[j][0] === idx) { hit = r.l[j]; break; } }
      var propURL = "https://www.genrank.com/ko-kr/proposals";
      var html = "";
      if (hit) {
        var qURL = "https://www.genrank.com/ko-kr/q/" + ikey + "--" + rslug;
        var rURL = "https://www.genrank.com/ko-kr/r/" + rslug;
        html += '<p class="fo-head"><span class="stamp stamp-ok">측정 중</span><span class="fo-title" id="fo-title">' + esc(r.short) + "에는 " + esc(name) + " 질문이 있습니다.</span></p>";
        html += '<p class="fo-body" id="fo-body">GenRank.com 지역 지수에 ' + esc(r.full) + "의 ‘" + esc(name) + "’ 질문이 있습니다. 질문 문장은 ‘" + esc(r.short + " " + prop + " 추천해 줘") + "’ 꼴이고, 측정 " + hit[2] + "주 · 발행 " + (hit[1] ? "기준 통과" : "기준 미통과") + "입니다. 75개 동네 가운데 " + esc(name) + josa(name, "을", "를") + " 묻는 곳은 " + cov + "곳입니다.</p>";
        html += '<div class="draft-actions"><a class="btn btn-ink" href="' + qURL + '" target="_blank" rel="noopener">GenRank 질문 페이지 →</a><a class="btn btn-ghost" href="' + rURL + '" target="_blank" rel="noopener">GenRank 지역 지수 →</a></div>';
        html += '<p class="fo-links" id="fo-links"><a href="' + ROOT + "r/" + rslug + '/">' + esc(r.short) + " 동네 페이지</a> · <a href=\"" + ROOT + "u/" + ikey + '/">' + esc(name) + " 업종 페이지</a></p>";
      } else {
        var b = name;
        html += '<p class="fo-head"><span class="stamp stamp-gap">구멍</span><span class="fo-title" id="fo-title">' + esc(r.short) + "에는 " + esc(b) + " 질문이 없습니다.</span></p>";
        html += '<p class="fo-body" id="fo-body">GenRank.com 지역 지수에 ' + esc(r.full) + "의 " + esc(b) + " 질문은 없습니다. 75개 동네 가운데 " + esc(b) + josa(b, "을", "를") + " 묻는 곳은 " + cov + "곳입니다.</p>";
        html += '<div class="draft" id="fo-draft"><p class="draft-label">GenRank.com 질문 제안에 붙일 문장</p><p class="draft-text" id="draft-text">' + esc(r.short + " " + prop + " 추천해 줘") + '</p><div class="draft-actions"><button type="button" class="btn btn-ink" data-copy="#draft-text">문장 복사</button><a class="btn btn-ghost" href="' + propURL + '" target="_blank" rel="noopener">GenRank.com 질문 제안으로 →</a></div></div>';
        html += '<p class="fo-links" id="fo-links"><a href="' + ROOT + "r/" + rslug + '/">' + esc(r.short) + " 동네 페이지</a> · <a href=\"" + ROOT + "u/" + ikey + '/">' + esc(name) + " 업종 페이지</a></p>";
      }
      fOut.innerHTML = html;
    }
    fRegion.addEventListener("change", renderFinder);
    fIndustry.addEventListener("change", renderFinder);
    try {
      var q = new URLSearchParams(location.search);
      var qr = q.get("region"), qi = q.get("industry");
      if (qr && GAP.regions[qr]) { fRegion.value = qr; }
      if (qi) { var ok = false; for (var k = 0; k < GAP.industries.length; k++) if (GAP.industries[k][0] === qi) ok = true; if (ok) fIndustry.value = qi; }
      if (qr || qi) renderFinder();
    } catch (e) {}
  }

  /* ---------- 3. region page proposal composer ---------- */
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
})();
