(function () {
  "use strict";

  const DATA = window.CRIME_DATA;
  const YEARS = DATA.meta.years;
  const NY = YEARS.length;
  const STATUSES = ["Total (incl. attempted)", "Completed", "Attempted"];
  const STATUS_SHORT = {
    "Total (incl. attempted)": "Total",
    "Completed": "Completed",
    "Attempted": "Attempted",
  };

  const PALETTE = ["#e1141e", "#1f2a44", "#3a7ca5", "#c98a2b", "#5b8c5a", "#8a6ea6", "#9aa0ab"];

  // Short, readable labels for the long official offence descriptions.
  const SHORT = {
    "Homicide (Art. 111-113/116), incl. attempted": "All homicides",
    "Homicide (Art. 111-113/116)": "All homicides",
    "of which domestic sphere": "Domestic sphere",
    "Homicide using firearm": "Firearm",
    "Homicide using knife or cutting instrument": "Knife / cutting",
    "Homicide using blunt/stabbing instrument": "Blunt / stabbing",
    "Homicide using physical violence": "Physical violence",
    "Homicide using other instrument": "Other instrument",
    "Homicide without specification/unknown": "Unknown",
    "Handgun": "Handgun",
    "Military pistol (regulation) in active service": "Mil. pistol · active",
    "Military pistol (regulation) acquired at end of service": "Mil. pistol · kept",
    "Long firearm": "Long firearm",
    "Military assault rifle (regulation) in active service": "Assault rifle · active",
    "Military assault rifle (regulation) acquired at end of service": "Assault rifle · kept",
    "Other/no details": "Other / n.d.",
  };
  const short = (s) => SHORT[s] || (s || "").trim();

  // Offence-row groupings inside the Offences sheet (indices into the section array).
  const OFFENCE_GROUPS = {
    "By instrument": [1, 9, 10, 11, 12, 13],
    "Firearm in detail": [2, 3, 4, 5, 6, 7, 8],
  };

  const BREAKDOWNS = {
    Age: { keys: ["<18", "18-24", ">24", "not stated"], path: "Age" },
    Sex: { keys: ["Male", "Female", "not stated"], path: "Sex" },
    Nationality: { keys: ["Foreigners", "Resident population"], path: "Nationality" },
  };

  // ---- State ----
  const state = {
    dataset: "offences",
    status: STATUSES[0],
    // offences
    metric: "Total",
    group: "By instrument",
    // accused / victims
    offenceIdx: 0,
    breakdown: "Sex",
    // shared
    year: YEARS[NY - 1],
    hidden: new Set(),
  };

  // ---- DOM refs ----
  const $ = (s, r = document) => r.querySelector(s);
  const controlsEl = $("#controls");
  const kpisEl = $("#kpis");
  const trendChartEl = $("#trendChart");
  const trendLegendEl = $("#trendLegend");
  const trendTitleEl = $("#trendTitle");
  const trendSubEl = $("#trendSub");
  const yearChartEl = $("#yearChart");
  const yearTitleEl = $("#yearTitle");
  const yearSubEl = $("#yearSub");
  const yearValueEl = $("#yearValue");

  // ---- Tooltip ----
  const tip = document.createElement("div");
  tip.className = "tip";
  document.body.appendChild(tip);
  function showTip(html, x, y) {
    tip.innerHTML = html;
    tip.classList.add("show");
    const pad = 14;
    let left = x + pad, top = y + pad;
    const r = tip.getBoundingClientRect();
    if (left + r.width > window.innerWidth - 8) left = x - r.width - pad;
    if (top + r.height > window.innerHeight - 8) top = y - r.height - pad;
    tip.style.left = left + "px";
    tip.style.top = top + "px";
  }
  const hideTip = () => tip.classList.remove("show");

  // ---- helpers ----
  const SVGNS = "http://www.w3.org/2000/svg";
  function el(tag, attrs, parent) {
    const n = document.createElementNS(SVGNS, tag);
    if (attrs) for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  const isNum = (v) => typeof v === "number" && !isNaN(v);
  const fmt = (v) => (isNum(v) ? v.toLocaleString("en-US") : v === "X" ? "X" : "–");
  const pct = (v) => (isNum(v) ? v.toFixed(1) + "%" : "–");
  function niceMax(m) {
    if (m <= 5) return 5;
    const pow = Math.pow(10, Math.floor(Math.log10(m)));
    const steps = [1, 2, 2.5, 5, 10];
    for (const s of steps) if (pow * s >= m) return pow * s;
    return pow * 10;
  }

  // ============================================================
  //  CHARTS
  // ============================================================
  function lineChart(container, series, opts) {
    opts = opts || {};
    container.innerHTML = "";
    const W = 760, H = 340;
    const m = { t: 16, r: 16, b: 34, l: 42 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img" }, container);

    const vis = series.filter((s) => !state.hidden.has(s.key));
    let max = 0;
    vis.forEach((s) => s.values.forEach((v) => { if (isNum(v) && v > max) max = v; }));
    max = niceMax(max || 1);

    const x = (i) => m.l + (NY === 1 ? iw / 2 : (i / (NY - 1)) * iw);
    const y = (v) => m.t + ih - (v / max) * ih;

    // gridlines + y labels
    const ticks = 4;
    for (let t = 0; t <= ticks; t++) {
      const val = (max / ticks) * t;
      const yy = y(val);
      el("line", { class: "grid-line", x1: m.l, x2: m.l + iw, y1: yy, y2: yy }, svg);
      const lbl = el("text", { class: "ax-label", x: m.l - 8, y: yy + 3.5, "text-anchor": "end" }, svg);
      lbl.textContent = Math.round(val).toLocaleString("en-US");
    }
    // x baseline
    el("line", { class: "ax-line", x1: m.l, x2: m.l + iw, y1: m.t + ih, y2: m.t + ih }, svg);
    // x labels (every other to avoid crowding)
    YEARS.forEach((yr, i) => {
      if (i % 2 !== 0 && i !== NY - 1) return;
      const tx = el("text", { class: "ax-label", x: x(i), y: m.t + ih + 18, "text-anchor": "middle" }, svg);
      tx.textContent = "'" + String(yr).slice(2);
    });

    // lines
    vis.forEach((s) => {
      let d = "", started = false;
      s.values.forEach((v, i) => {
        if (!isNum(v)) { started = false; return; }
        d += (started ? " L" : "M") + x(i) + " " + y(v);
        started = true;
      });
      if (d) el("path", { class: "series-line", d, stroke: s.color }, svg);
      s.values.forEach((v, i) => {
        if (isNum(v)) el("circle", { class: "series-dot", cx: x(i), cy: y(v), r: 3, fill: s.color }, svg);
      });
    });

    // hover guide + hit areas
    const guide = el("line", { x1: 0, x2: 0, y1: m.t, y2: m.t + ih, stroke: "#16181d", "stroke-width": 1, "stroke-dasharray": "3 3", opacity: 0 }, svg);
    const colW = iw / Math.max(NY - 1, 1);
    YEARS.forEach((yr, i) => {
      const hit = el("rect", {
        x: x(i) - colW / 2, y: m.t, width: colW, height: ih, fill: "transparent",
      }, svg);
      hit.style.cursor = "crosshair";
      hit.addEventListener("mousemove", (e) => {
        guide.setAttribute("x1", x(i)); guide.setAttribute("x2", x(i)); guide.setAttribute("opacity", 1);
        let rows = "";
        vis.forEach((s) => {
          const v = s.values[i];
          rows += `<div class="tip__row"><span class="tip__sw" style="background:${s.color}"></span><span class="tip__k">${s.key}</span><span class="tip__v">${v === "X" ? "X" : fmt(v)}</span></div>`;
        });
        showTip(`<b>${yr}</b>${rows}`, e.clientX, e.clientY);
      });
      hit.addEventListener("mouseleave", () => { guide.setAttribute("opacity", 0); hideTip(); });
    });
  }

  function barChart(container, items, opts) {
    opts = opts || {};
    container.innerHTML = "";
    const rowH = 38, padTop = 6, padBot = 6;
    const W = 760, H = padTop + padBot + items.length * rowH;
    const labelW = 150, valW = 52;
    const m = { l: labelW, r: valW };
    const iw = W - m.l - m.r;
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img" }, container);

    let max = 0;
    items.forEach((it) => { if (isNum(it.value) && it.value > max) max = it.value; });
    max = max || 1;

    items.forEach((it, i) => {
      const cy = padTop + i * rowH;
      const by = cy + 6;
      const bh = rowH - 16;
      // label
      const lab = el("text", { class: "bar-row__label", x: m.l - 12, y: by + bh / 2 + 4, "text-anchor": "end" }, svg);
      lab.textContent = it.label;
      // track
      el("rect", { x: m.l, y: by, width: iw, height: bh, rx: 5, fill: "#f2f2ef" }, svg);
      const w = isNum(it.value) ? Math.max((it.value / max) * iw, it.value > 0 ? 3 : 0) : 0;
      if (w > 0) {
        const r = el("rect", { class: "bar-rect", x: m.l, y: by, width: w, height: bh, rx: 5, fill: it.color }, svg);
        r.addEventListener("mousemove", (e) =>
          showTip(`<b>${it.label}</b><div class="tip__row"><span class="tip__k">${opts.unit || ""}</span><span class="tip__v">${fmt(it.value)}</span></div>`, e.clientX, e.clientY));
        r.addEventListener("mouseleave", hideTip);
      }
      // value
      const val = el("text", { class: "bar-row__value", x: W - valW + 8, y: by + bh / 2 + 4 }, svg);
      val.textContent = it.value === "X" ? "X" : fmt(it.value);
    });
  }

  // ============================================================
  //  CONTROLS
  // ============================================================
  function segment(label, options, current, onPick, opts) {
    opts = opts || {};
    const wrap = document.createElement("div");
    wrap.className = "ctrl";
    const lab = document.createElement("p");
    lab.className = "ctrl__label";
    lab.textContent = label;
    wrap.appendChild(lab);
    const seg = document.createElement("div");
    seg.className = "segment" + (opts.row ? " segment--row" : "");
    options.forEach((o) => {
      const b = document.createElement("button");
      b.className = "opt" + (o.value === current ? " is-active" : "");
      b.textContent = o.text;
      b.addEventListener("click", () => onPick(o.value));
      seg.appendChild(b);
    });
    wrap.appendChild(seg);
    return wrap;
  }

  function selectControl(label, options, current, onPick) {
    const wrap = document.createElement("div");
    wrap.className = "ctrl";
    const lab = document.createElement("p");
    lab.className = "ctrl__label";
    lab.textContent = label;
    wrap.appendChild(lab);
    const sel = document.createElement("select");
    sel.className = "select";
    options.forEach((o) => {
      const opt = document.createElement("option");
      opt.value = o.value; opt.textContent = o.text;
      if (String(o.value) === String(current)) opt.selected = true;
      sel.appendChild(opt);
    });
    sel.addEventListener("change", () => onPick(sel.value));
    wrap.appendChild(sel);
    return wrap;
  }

  function renderControls() {
    controlsEl.innerHTML = "";
    const statusOpts = STATUSES.map((s) => ({ value: s, text: STATUS_SHORT[s] }));
    controlsEl.appendChild(
      segment("Crime status", statusOpts, state.status, (v) => { state.status = v; render(); }, { row: true })
    );

    if (state.dataset === "offences") {
      controlsEl.appendChild(
        segment("Measure", [
          { value: "Total", text: "Cases" },
          { value: "Solved", text: "Solved" },
          { value: "Domestic sphere", text: "Domestic" },
        ], state.metric, (v) => { state.metric = v; render(); }, { row: true })
      );
      controlsEl.appendChild(
        segment("Grouping", Object.keys(OFFENCE_GROUPS).map((g) => ({ value: g, text: g })),
          state.group, (v) => { state.group = v; state.hidden.clear(); render(); })
      );
    } else {
      const rows = DATA[state.dataset][state.status];
      const offOpts = rows.map((r, i) => ({ value: i, text: short(r.label) }));
      controlsEl.appendChild(
        selectControl("Offence type", offOpts, state.offenceIdx, (v) => { state.offenceIdx = +v; render(); })
      );
      controlsEl.appendChild(
        segment("Break down by", Object.keys(BREAKDOWNS).map((b) => ({ value: b, text: b })),
          state.breakdown, (v) => { state.breakdown = v; state.hidden.clear(); render(); }, { row: true })
      );
    }

    const note = document.createElement("p");
    note.className = "controls__note";
    note.innerHTML = state.dataset === "offences"
      ? "<b>Domestic</b> = within the domestic/family sphere. <b>Solved</b> = cleared by police."
      : DATA.meta.note_x;
    controlsEl.appendChild(note);
  }

  // ============================================================
  //  RENDER
  // ============================================================
  function buildSeries() {
    if (state.dataset === "offences") {
      const rows = DATA.offences[state.status];
      const idxs = OFFENCE_GROUPS[state.group];
      return idxs.map((idx, k) => ({
        key: short(rows[idx].label),
        color: PALETTE[k % PALETTE.length],
        values: rows[idx].series[state.metric].map((v) => (v === "X" ? "X" : v)),
      }));
    }
    const rows = DATA[state.dataset][state.status];
    const row = rows[state.offenceIdx];
    const bd = BREAKDOWNS[state.breakdown];
    const obj = row.breakdown[bd.path];
    const labelMap = { "Foreigners": "Foreigners (total)", "Resident population": "of which resident pop." };
    return bd.keys.map((key, k) => ({
      key: labelMap[key] || key,
      color: PALETTE[k % PALETTE.length],
      values: obj[key].map((v) => (v === "X" ? "X" : v)),
    }));
  }

  function renderLegend(series) {
    trendLegendEl.innerHTML = "";
    series.forEach((s) => {
      const item = document.createElement("span");
      item.className = "legend__item line" + (state.hidden.has(s.key) ? " is-off" : "");
      item.innerHTML = `<span class="legend__swatch" style="background:${s.color}"></span>${s.key}`;
      item.addEventListener("click", () => {
        if (state.hidden.has(s.key)) state.hidden.delete(s.key);
        else state.hidden.add(s.key);
        render();
      });
      trendLegendEl.appendChild(item);
    });
  }

  function renderKpis() {
    kpisEl.innerHTML = "";
    const li = NY - 1, pi = NY - 2;
    const card = (label, value, delta, foot) => {
      const c = document.createElement("div");
      c.className = "kpi";
      let dHtml = "";
      if (delta) dHtml = `<span class="kpi__delta ${delta.cls}">${delta.text}</span>`;
      c.innerHTML = `<p class="kpi__label">${label}</p><div class="kpi__value">${value}</div>${dHtml}<p class="kpi__foot">${foot}</p>`;
      return c;
    };
    const deltaOf = (cur, prev, invert) => {
      if (!isNum(cur) || !isNum(prev) || prev === 0) return null;
      const d = cur - prev;
      const p = ((d / prev) * 100).toFixed(1);
      const up = d > 0;
      const cls = d === 0 ? "flat" : (up ? (invert ? "up" : "up") : "down");
      const arrow = d === 0 ? "→" : up ? "▲" : "▼";
      return { cls, text: `${arrow} ${Math.abs(p)}% vs ${YEARS[pi]}` };
    };

    if (state.dataset === "offences") {
      const rows = DATA.offences[state.status];
      const total = rows[0].series.Total;
      const solved = rows[0].series.Solved;
      const dom = rows[0].series["Domestic sphere"];
      const cur = total[li];
      const clr = isNum(solved[li]) && isNum(cur) && cur ? (solved[li] / cur) * 100 : null;
      const dsh = isNum(dom[li]) && isNum(cur) && cur ? (dom[li] / cur) * 100 : null;
      kpisEl.appendChild(card(`All homicides · ${YEARS[li]}`, fmt(cur), deltaOf(cur, total[pi]), `${STATUS_SHORT[state.status]} cases recorded`));
      kpisEl.appendChild(card(`Clearance rate · ${YEARS[li]}`, pct(clr), null, `${fmt(solved[li])} of ${fmt(cur)} cases solved`));
      kpisEl.appendChild(card(`Domestic sphere · ${YEARS[li]}`, pct(dsh), null, `${fmt(dom[li])} cases within the home`));
    } else {
      const rows = DATA[state.dataset][state.status];
      const row = rows[state.offenceIdx];
      const tot = row.breakdown.Total;
      const cur = tot[li];
      const sum17 = tot.reduce((a, v) => a + (isNum(v) ? v : 0), 0);
      // dominant breakdown category latest year
      const bd = BREAKDOWNS[state.breakdown];
      const obj = row.breakdown[bd.path];
      let best = null;
      bd.keys.forEach((key) => {
        const v = obj[key][li];
        if (isNum(v) && (!best || v > best.v)) best = { key, v };
      });
      let share = null, bestLabel = "–";
      if (best && isNum(cur) && cur) { share = (best.v / cur) * 100; bestLabel = best.key === "Foreigners" ? "Foreigners" : best.key; }
      const who = state.dataset === "accused" ? "accused persons" : "victims";
      kpisEl.appendChild(card(`${short(row.label)} · ${YEARS[li]}`, fmt(cur), deltaOf(cur, tot[pi]), `${who} (${STATUS_SHORT[state.status].toLowerCase()})`));
      kpisEl.appendChild(card(`Largest ${state.breakdown.toLowerCase()} group · ${YEARS[li]}`, share === null ? "–" : pct(share), null, `${bestLabel} · ${fmt(best ? best.v : "–")} ${who}`));
      kpisEl.appendChild(card("Total 2009–2025", fmt(sum17), null, `${who} across 17 years`));
    }
  }

  function renderYearPanel(series) {
    const li = YEARS.indexOf(state.year);
    const items = series
      .map((s) => ({ label: s.key, value: s.values[li], color: s.color }))
      .filter((it) => !state.hidden.has(it.label))
      .sort((a, b) => (isNum(b.value) ? b.value : -1) - (isNum(a.value) ? a.value : -1));
    barChart(yearChartEl, items, { unit: state.dataset === "offences" ? STATUS_SHORT[state.status] + " cases" : "count" });
    yearValueEl.textContent = state.year;
    $("#yearPrev").disabled = li === 0;
    $("#yearNext").disabled = li === NY - 1;
  }

  function render() {
    document.querySelectorAll(".dataset").forEach((b) =>
      b.classList.toggle("is-active", b.dataset.dataset === state.dataset));

    renderControls();
    renderKpis();

    const series = buildSeries();
    renderLegend(series);
    lineChart(trendChartEl, series);

    // titles
    if (state.dataset === "offences") {
      const measureTxt = { Total: "Cases recorded", Solved: "Cases solved", "Domestic sphere": "Cases in the domestic sphere" }[state.metric];
      trendTitleEl.textContent = measureTxt + " by instrument";
      trendSubEl.textContent = `${state.group} · ${STATUS_SHORT[state.status].toLowerCase()} homicides, 2009–2025`;
      yearTitleEl.textContent = "Instruments in";
      yearSubEl.textContent = `${measureTxt.toLowerCase()} · ${STATUS_SHORT[state.status].toLowerCase()}`;
    } else {
      const rows = DATA[state.dataset][state.status];
      const who = state.dataset === "accused" ? "Accused persons" : "Victims";
      trendTitleEl.textContent = `${who} by ${state.breakdown.toLowerCase()}`;
      trendSubEl.textContent = `${short(rows[state.offenceIdx].label)} · ${STATUS_SHORT[state.status].toLowerCase()}, 2009–2025`;
      yearTitleEl.textContent = `${state.breakdown} split in`;
      yearSubEl.textContent = `${short(rows[state.offenceIdx].label)} · ${STATUS_SHORT[state.status].toLowerCase()}`;
    }
    yearTitleEl.innerHTML = yearTitleEl.textContent + ` <span style="color:var(--accent)">${state.year}</span>`;

    renderYearPanel(series);
  }

  // ============================================================
  //  EVENTS
  // ============================================================
  document.querySelectorAll(".dataset").forEach((b) => {
    b.addEventListener("click", () => {
      if (state.dataset === b.dataset.dataset) return;
      state.dataset = b.dataset.dataset;
      state.hidden.clear();
      state.offenceIdx = 0;
      render();
    });
  });
  $("#yearPrev").addEventListener("click", () => {
    const i = YEARS.indexOf(state.year); if (i > 0) { state.year = YEARS[i - 1]; render(); }
  });
  $("#yearNext").addEventListener("click", () => {
    const i = YEARS.indexOf(state.year); if (i < NY - 1) { state.year = YEARS[i + 1]; render(); }
  });
  window.addEventListener("resize", () => hideTip());

  // footnotes
  $("#footnotes").innerHTML =
    `<div><b>Source:</b> ${DATA.meta.source} · Table ${DATA.meta.table} · ${DATA.meta.copyright}</div>` +
    `<div>${DATA.meta.note_x}</div>` +
    `<div>${DATA.meta.note_sum}</div>`;

  render();
})();
