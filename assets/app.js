/* SleepLoop — client-side sleep calculators and a tiny in-browser noise generator. No dependencies. */
(function () {
  "use strict";

  function $(sel, el) { return (el || document).querySelector(sel); }
  function $all(sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); }
  function num(v, d) { var n = parseFloat(String(v).replace(",", ".")); return isFinite(n) ? n : d; }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }

  function toMin(t) {
    var m = /^(\d{1,2}):(\d{2})/.exec(t || "");
    if (!m) return null;
    return ((+m[1]) % 24) * 60 + ((+m[2]) % 60);
  }
  function mod(a, n) { return ((a % n) + n) % n; }
  function fmt(mins) {
    var m = mod(Math.round(mins), 1440);
    var h = Math.floor(m / 60), mm = m % 60;
    var suf = h < 12 ? "AM" : "PM";
    var h12 = h % 12; if (h12 === 0) h12 = 12;
    return h12 + ":" + (mm < 10 ? "0" + mm : mm) + " " + suf;
  }
  function hstr(x) { // 10.5 -> "10.5", 8 -> "8"
    var r = Math.round(x * 10) / 10;
    return (r % 1 === 0 ? String(r) : r.toFixed(1));
  }
  function setOut(root, key, text) {
    var el = $('[data-out="' + key + '"]', root);
    if (el) el.textContent = text;
  }

  /* ---------------------------------------------------------------- sleep cycle */
  function sleepCycle(root) {
    function update() {
      var mode = $("#c-mode", root).value;
      var t = toMin($("#c-time", root).value);
      if (t === null) t = mode === "wake" ? 390 : 1320;
      var fall = clamp(Math.round(num($("#c-fall", root).value, 15)), 0, 120);
      var lbl = $("#c-time-label", root);
      if (lbl) lbl.textContent = mode === "wake" ? "I need to wake up at" : "I go to bed at";
      var html = "";
      [6, 5, 4].forEach(function (c) {
        var mins = c * 90;
        var when = mode === "wake" ? t - fall - mins : t + fall + mins;
        var hours = c * 1.5;
        var note = c + " cycles · " + hstr(hours) + " h of sleep";
        html += '<li' + (c === 5 ? ' class="best"' : '') + '><strong>' + fmt(when) + '</strong><span>' + note + '</span></li>';
      });
      var box = $('[data-out="times"]', root);
      if (box) box.innerHTML = html;
      setOut(root, "fallback", "Time to fall asleep: " + fall + " min. Most adults do best with 5 or 6 cycles (7.5–9 hours).");
    }
    $all("input, select", root).forEach(function (el) { el.addEventListener("input", update); el.addEventListener("change", update); });
    update();
  }

  /* ---------------------------------------------------------------- how much sleep by age */
  var NEED = {
    months: [
      [3, "14–17 hours", "Newborns (0–3 months) sleep 14–17 hours a day, in stretches of 2–4 hours around the clock."],
      [12, "12–16 hours including naps", "Infants (4–12 months) need 12–16 hours a day, including naps."]
    ],
    years: [
      [2, "11–14 hours including naps", "Toddlers (1–2 years) need 11–14 hours a day, including naps."],
      [5, "10–13 hours", "Preschoolers (3–5 years) need 10–13 hours a day, including naps."],
      [12, "9–12 hours", "School-age children (6–12 years) need 9–12 hours a night."],
      [18, "8–10 hours", "Teens (13–18 years) need 8–10 hours a night."],
      [64, "7–9 hours", "Adults (18–64 years) need 7–9 hours a night; the American Academy of Sleep Medicine says 7 or more."],
      [200, "7–8 hours", "Older adults (65+) need 7–8 hours a night."]
    ]
  };
  var NEED_OVER = {
    months: ["12–16 hours including naps", "Past 12 months? Switch the unit to years. Infants (4–12 months) need 12–16 hours a day, including naps."],
    years: ["7–9 hours", "Adults (18–64 years) need 7–9 hours a night; the American Academy of Sleep Medicine says 7 or more."]
  };
  function sleepNeed(root) {
    function update() {
      var age = Math.max(0, num($("#c-age", root).value, 30));
      var unit = $("#c-unit", root).value;
      var table = NEED[unit], hit = null;
      for (var i = 0; i < table.length; i++) { if (age <= table[i][0]) { hit = table[i]; break; } }
      if (!hit) hit = NEED_OVER[unit];
      setOut(root, "needRange", hit[1]);
      setOut(root, "needNote", hit[2]);
    }
    $all("input, select", root).forEach(function (el) { el.addEventListener("input", update); el.addEventListener("change", update); });
    update();
  }

  /* ---------------------------------------------------------------- sleep debt */
  function sleepDebt(root) {
    function update() {
      var need = clamp(num($("#c-need", root).value, 8), 0, 16);
      var actual = clamp(num($("#c-actual", root).value, 6.5), 0, 16);
      var nights = clamp(Math.round(num($("#c-nights", root).value, 7)), 1, 60);
      var shortfall = Math.max(0, need - actual);
      var debt = shortfall * nights;
      setOut(root, "debt", hstr(debt) + " h");
      setOut(root, "shortfall", hstr(shortfall) + " h");
      setOut(root, "debtNote", shortfall > 0
        ? "That is about " + hstr(shortfall) + " hours short each night across " + nights + " nights."
        : "You are meeting your sleep target on this estimate.");
    }
    $all("input", root).forEach(function (el) { el.addEventListener("input", update); });
    update();
  }

  /* ---------------------------------------------------------------- caffeine half-life */
  function caffeine(root) {
    function update() {
      var mg = clamp(num($("#c-mg", root).value, 95), 0, 2000);
      var half = clamp(num($("#c-half", root).value, 5), 0.5, 24);
      var drink = toMin($("#c-drink", root).value); if (drink === null) drink = 14 * 60;
      var bed = toMin($("#c-bed", root).value); if (bed === null) bed = 22 * 60 + 30;
      var hours = mod(bed - drink, 1440) / 60;
      var left = mg * Math.pow(0.5, hours / half);
      setOut(root, "hours", hstr(hours) + " h");
      setOut(root, "mg", left < 1 ? "under 1 mg" : Math.round(left) + " mg");
      setOut(root, "pct", Math.round(left / (mg || 1) * 100) + "%");
    }
    $all("input, select", root).forEach(function (el) { el.addEventListener("input", update); el.addEventListener("change", update); });
    update();
  }

  /* ---------------------------------------------------------------- nap calculator */
  function nap(root) {
    function update() {
      var wake = toMin($("#c-wake", root).value); if (wake === null) wake = 15 * 60;
      var fall = clamp(Math.round(num($("#c-fall", root).value, 10)), 0, 60);
      var html = "";
      [[20, "20-minute power nap"], [30, "30-minute nap · short and refreshing"],
       [60, "60-minute nap · deep sleep, may feel groggy"], [90, "90-minute nap · full sleep cycle"]].forEach(function (row) {
        var start = wake - fall - row[0];
        html += '<li' + (row[0] === 20 ? ' class="best"' : '') + '><strong>' + fmt(start) + '</strong><span>' + row[1] + '</span></li>';
      });
      var box = $('[data-out="times"]', root);
      if (box) box.innerHTML = html;
    }
    $all("input", root).forEach(function (el) { el.addEventListener("input", update); });
    update();
  }

  /* ---------------------------------------------------------------- hours slept */
  function hoursSlept(root) {
    function update() {
      var bed = toMin($("#c-bed", root).value); if (bed === null) bed = 23 * 60;
      var wake = toMin($("#c-wake", root).value); if (wake === null) wake = 6 * 60 + 45;
      var mins = mod(wake - bed, 1440);
      var h = Math.floor(mins / 60), m = mins % 60;
      setOut(root, "dur", h + " h " + (m < 10 ? "0" : "") + m + " min");
      setOut(root, "dec", (Math.round(mins / 6) / 10).toFixed(1) + " h");
      setOut(root, "cycles", "about " + (Math.round(mins / 9) / 10).toFixed(1) + " cycles");
    }
    $all("input", root).forEach(function (el) { el.addEventListener("input", update); });
    update();
  }

  /* ---------------------------------------------------------------- noise generator */
  function noise(root) {
    var ctx = null, src = null, gain = null, timer = null, playing = false;
    var toggle = $("#noise-toggle", root), status = $('[data-out="noiseStatus"]', root), dot = $(".noise-dot", root);
    function makeBuffer(kind, seconds) {
      var rate = ctx.sampleRate, len = Math.floor(rate * seconds);
      var buf = ctx.createBuffer(2, len, rate);
      for (var ch = 0; ch < 2; ch++) {
        var d = buf.getChannelData(ch), i, w;
        if (kind === "pink") {
          var b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
          for (i = 0; i < len; i++) {
            w = Math.random() * 2 - 1;
            b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759;
            b2 = 0.96900 * b2 + w * 0.1538520; b3 = 0.86650 * b3 + w * 0.3104856;
            b4 = 0.55000 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.0168980;
            d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
            b6 = w * 0.115926;
          }
        } else if (kind === "brown") {
          var last = 0;
          for (i = 0; i < len; i++) {
            w = Math.random() * 2 - 1;
            last = (last + 0.02 * w) / 1.02;
            d[i] = last * 3.5;
          }
        } else {
          for (i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        }
      }
      return buf;
    }
    function setStatus(text, on) {
      if (status) status.textContent = text;
      if (dot) dot.className = "noise-dot" + (on ? " on" : "");
      if (toggle) toggle.textContent = on ? "Stop" : "Play " + presetName().toLowerCase();
    }
    function presetName() {
      var sel = $("#c-preset", root);
      return sel ? sel.options[sel.selectedIndex].textContent : "noise";
    }
    function stop() {
      if (timer) { clearTimeout(timer); timer = null; }
      if (src) { try { src.stop(); } catch (e) {} try { src.disconnect(); } catch (e) {} src = null; }
      if (gain) { try { gain.disconnect(); } catch (e) {} gain = null; }
      playing = false;
      setStatus("Stopped. Press play to start again.", false);
    }
    function start() {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { setStatus("This browser does not support Web Audio, so the generator cannot play here.", false); return; }
      if (!ctx) ctx = new AC();
      if (ctx.state === "suspended") ctx.resume();
      var kind = $("#c-preset", root).value;
      var vol = clamp(num($("#c-volume", root).value, 0.5), 0, 1);
      src = ctx.createBufferSource();
      src.buffer = makeBuffer(kind, 2);
      src.loop = true;
      gain = ctx.createGain();
      gain.gain.value = Math.max(0.0001, vol * 0.6);
      src.connect(gain); gain.connect(ctx.destination);
      src.start();
      playing = true;
      var mins = parseInt($("#c-timer", root).value, 10) || 0;
      var msg = "Playing " + presetName().toLowerCase();
      if (mins > 0) {
        var ends = new Date(Date.now() + mins * 60000);
        var hh = ends.getHours(), mm = ends.getMinutes();
        var suf = hh < 12 ? "AM" : "PM"; var h12 = hh % 12; if (h12 === 0) h12 = 12;
        msg += " · stops in " + mins + " min (at " + h12 + ":" + (mm < 10 ? "0" : "") + mm + " " + suf + ")";
        timer = setTimeout(function () { stop(); setStatus("Timer done — noise stopped. Sweet dreams.", false); }, mins * 60000);
      }
      setStatus(msg + ".", true);
    }
    if (toggle) toggle.addEventListener("click", function () { if (playing) stop(); else start(); });
    var volEl = $("#c-volume", root);
    if (volEl) volEl.addEventListener("input", function () { if (gain) gain.gain.value = Math.max(0.0001, num(volEl.value, 0.5) * 0.6); });
    var presetEl = $("#c-preset", root);
    if (presetEl) presetEl.addEventListener("change", function () {
      if (playing) { stop(); start(); } else setStatus("Ready: " + presetName().toLowerCase() + ". Press play to start.", false);
    });
    setStatus("Ready. Press play to start — nothing plays until you press play.", false);
    // stop the audio if the page is hidden for a long time or unloaded
    window.addEventListener("pagehide", function () { if (playing) stop(); });
  }

  var TOOLS = { "sleep-cycle": sleepCycle, "sleep-need": sleepNeed, "sleep-debt": sleepDebt,
                "caffeine": caffeine, "nap": nap, "hours-slept": hoursSlept, "noise": noise };
  $all("[data-tool]").forEach(function (root) {
    var fn = TOOLS[root.getAttribute("data-tool")];
    if (fn) { try { fn(root); } catch (e) { if (window.console) console.error("tool init failed", root.getAttribute("data-tool"), e); } }
  });
})();
