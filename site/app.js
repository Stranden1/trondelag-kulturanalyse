/* Interactive charts and explorers for Trøndelag Kulturanalyse */

(function () {
  "use strict";

  const KL_COLORS = {
    2: "#143a52",
    3: "#0e7490",
    4: "#d97706",
    5: "#2f855a",
    6: "#7c3aed",
  };

  const KL_SHORT = {
    2: "Kl. 2 · Svært sentral (Trondheim)",
    3: "Kl. 3 · Mer sentral (3)",
    4: "Kl. 4 · Middels sentral (7)",
    5: "Kl. 5 · Mindre sentral (14)",
    6: "Kl. 6 · Minst sentral (13)",
  };

  const INDICATOR_LABELS = {
    kultur_netto_per_innb_kr: "Netto kulturutgifter per innb. (kr)",
    kultur_andel_drift_pct: "Kulturandel av netto drift (%)",
    bibliotek_netto_per_innb_kr: "Netto bibliotekutgift per innb. (kr)",
    bibliotek_besok_per_innb: "Bibliotekbesøk per innbygger",
    bibliotek_utlaan_per_innb: "Bibliotekutlån per innbygger",
    bibliotek_arrangementer: "Bibliotekarrangementer (antall)",
    kulturskole_andel_6_15_pct: "Barn 6–15 år i kulturskole (%)",
    kulturskole_venteliste_pct: "Barn 6–15 år på venteliste (%)",
    kulturskole_netto_per_6_15_kr: "Netto kulturskoleutgift per barn 6–15 (kr)",
    kino_besok_per_forestilling: "Kinobesøk per forestilling",
  };

  const fmtInt = (v) => (v == null ? "—" : Math.round(v).toLocaleString("nb-NO"));
  const fmtDec = (v, d = 1) =>
    v == null
      ? "—"
      : Number(v).toLocaleString("nb-NO", {
          minimumFractionDigits: d,
          maximumFractionDigits: d,
        });
  const fmtSignedPct = (v) => {
    if (v == null) return "—";
    const sign = v > 0 ? "+" : "";
    return `${sign}${fmtDec(v, 1)} %`;
  };

  const tooltip = document.getElementById("tooltip");
  function showTooltip(evt, html) {
    tooltip.innerHTML = html;
    tooltip.style.display = "block";
    const pad = 14;
    let x = evt.clientX + pad;
    let y = evt.clientY + pad;
    const rect = tooltip.getBoundingClientRect();
    if (x + rect.width > window.innerWidth - 10) x = evt.clientX - rect.width - pad;
    if (y + rect.height > window.innerHeight - 10) y = evt.clientY - rect.height - pad;
    tooltip.style.left = `${x}px`;
    tooltip.style.top = `${y}px`;
  }
  function hideTooltip() {
    tooltip.style.display = "none";
  }

  function svgEl(tag, attrs = {}, text = null) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, String(v));
    }
    if (text !== null) el.textContent = text;
    return el;
  }

  function init(data) {
    const munis = data.municipalities_2025;
    const tr25 = data.benchmarks.trondelag[data.benchmarks.trondelag.length - 1];
    const no25 = data.benchmarks.landet[data.benchmarks.landet.length - 1];
    const agg = data.headline_aggregates;

    // 1. Hero metadata
    const fetchDate = (data.metadata.generated_from_manifest || "").slice(0, 10);
    const metaEl = document.getElementById("hero-meta");
    if (metaEl && fetchDate) {
      const span = document.createElement("span");
      span.textContent = `Hentet fra SSB API: ${fetchDate}`;
      metaEl.appendChild(span);
    }

    // 2. KPI cards
    const kpiGrid = document.getElementById("kpi-grid");
    const kpis = [
      {
        label: "Kulturutgifter per innbygger (2025)",
        value: `${fmtInt(tr25.kultur_netto_per_innb_kr)} kr`,
        sub: `Landet: ${fmtInt(no25.kultur_netto_per_innb_kr)} kr · ${fmtDec(tr25.kultur_andel_drift_pct)} % av netto drift`,
        badge: { text: "Median kommune: " + fmtInt(agg.median_kultur_kr_innb_2025) + " kr", cls: "badge-neutral" },
      },
      {
        label: "Barn 6–15 år i kulturskole (2025)",
        value: `${fmtDec(tr25.kulturskole_andel_6_15_pct)} %`,
        sub: `Landet: ${fmtDec(no25.kulturskole_andel_6_15_pct)} % · Venteliste Trøndelag: ${fmtDec(tr25.kulturskole_venteliste_pct)} %`,
        badge: { text: `${agg.kommuner_med_venteliste_5pst_pluss} kommuner med ≥ 5 % kø`, cls: "badge-amber" },
      },
      {
        label: "Folkebibliotek (besøk / utlån 2025)",
        value: `${fmtDec(tr25.bibliotek_besok_per_innb)} / ${fmtDec(tr25.bibliotek_utlaan_per_innb)}`,
        sub: `Utgift: ${fmtInt(tr25.bibliotek_netto_per_innb_kr)} kr/innb (landet: ${fmtInt(no25.bibliotek_netto_per_innb_kr)} kr)`,
        badge: { text: "Opp fra 3,1 besøk i 2020", cls: "badge-teal" },
      },
      {
        label: "Barn 6–15 år i Trøndelag (2020–2026)",
        value: fmtSignedPct(agg.barn_6_15_endring_2020_2026_pct),
        sub: `${fmtInt(agg.barn_6_15_2020)} → ${fmtInt(agg.barn_6_15_2026)} barn (folketall +${fmtDec(agg.folkemengde_endring_2020_2026_pct)} %)`,
        badge: { text: `Nedgang i ${agg.kommuner_med_synkende_barnetall} av 38 kommuner`, cls: "badge-amber" },
      },
    ];
    kpiGrid.innerHTML = kpis
      .map(
        (k) => `
      <div class="card">
        <div class="kpi-label">${k.label}</div>
        <div class="kpi-value num">${k.value}</div>
        <div class="kpi-sub">${k.sub}</div>
        <div style="margin-top:0.45rem;"><span class="badge ${k.badge.cls}">${k.badge.text}</span></div>
      </div>`
      )
      .join("");

    // 3. Sentralitet legend
    const legendEl = document.getElementById("sentralitet-legend");
    legendEl.innerHTML = [2, 3, 4, 5, 6]
      .map(
        (kl) =>
          `<span class="legend-item"><span class="legend-dot" style="background:${KL_COLORS[kl]}"></span>${KL_SHORT[kl]}</span>`
      )
      .join("");

    // 4. Interactive Scatter Plot
    const scatterSpecs = [
      {
        id: "ks_waitlist",
        title: "Kulturskole: Deltakelse vs. Venteliste",
        xKey: "kulturskole_andel_6_15_pct",
        yKey: "kulturskole_venteliste_pct",
        xLabel: "Barn 6–15 år i kulturskole (%)",
        yLabel: "Barn 6–15 år på venteliste (%)",
        xFmt: (v) => `${fmtDec(v)} %`,
        yFmt: (v) => `${fmtDec(v)} %`,
        note: "13 kommuner har 0 % venteliste (nesten alle i klasse 5–6), mens Inderøy (8,2 %), Oppdal (7,3 %), Snåsa (6,8 %), Steinkjer (5,6 %) og Trondheim (5,0 %) opplever kø.",
        labelNames: ["Trondheim", "Steinkjer", "Inderøy", "Oppdal", "Holtålen", "Flatanger", "Verdal", "Snåase - Snåsa", "Røros"],
      },
      {
        id: "pop_spend",
        title: "Kommunestørrelse (log) vs. Kulturutgifter",
        xKey: "folkemengde",
        yKey: "kultur_netto_per_innb_kr",
        logX: true,
        xLabel: "Innbyggertall (logaritmisk skala)",
        yLabel: "Netto kulturutgifter per innbygger (kr)",
        xFmt: (v) => fmtInt(v),
        yFmt: (v) => `${fmtInt(v)} kr`,
        note: "Tydelig negativ sammenheng (Spearman ρ = −0,51): små kommuner har høyere utgifter per innbygger pga. faste driftskostnader og kraftinntekter (Røyrvik, Tydal). Mellomkommuner (kl. 4) ligger lavest.",
        labelNames: ["Trondheim", "Steinkjer", "Levanger", "Overhalla", "Raarvihke - Røyrvik", "Tydal", "Namsskogan", "Røros"],
      },
      {
        id: "ks_spend_part",
        title: "Kulturskole: Utgift per barn vs. Deltakelse",
        xKey: "kulturskole_netto_per_6_15_kr",
        yKey: "kulturskole_andel_6_15_pct",
        xLabel: "Netto utgift til kulturskole per innbygger 6–15 år (kr)",
        yLabel: "Barn 6–15 år i kulturskole (%)",
        xFmt: (v) => `${fmtInt(v)} kr`,
        yFmt: (v) => `${fmtDec(v)} %`,
        note: "Sterk positiv sammenheng (Spearman ρ = +0,60): økt ressursinnsats per barn i målgruppen gir tydelig utslag i andelen barn som faktisk deltar.",
        labelNames: ["Trondheim", "Holtålen", "Flatanger", "Verdal", "Levanger", "Røros", "Inderøy", "Raarvihke - Røyrvik"],
      },
      {
        id: "demo_ks",
        title: "Demografipress (barn 6–15) vs. Kulturskoleandel",
        xKey: "barn_6_15_endring_2020_2026_pct",
        yKey: "kulturskole_andel_6_15_pct",
        xLabel: "Endring i antall barn 6–15 år, 2020–2026 (%)",
        yLabel: "Barn 6–15 år i kulturskole 2025 (%)",
        xFmt: (v) => fmtSignedPct(v),
        yFmt: (v) => `${fmtDec(v)} %`,
        note: "23 av 38 kommuner har synkende barnetall. Flere distriktskommuner med svært høy kulturskoledeltakelse (Holtålen −24,7 %, Høylandet −22,6 %, Snåsa −17,3 %) møter raskt krympende elevgrunnlag.",
        labelNames: ["Trondheim", "Holtålen", "Høylandet", "Snåase - Snåsa", "Åfjord", "Flatanger", "Verdal", "Tydal"],
      },
    ];

    let activeScatter = scatterSpecs[0];
    const scatterTabs = document.getElementById("scatter-tabs");
    scatterSpecs.forEach((spec, idx) => {
      const btn = document.createElement("button");
      btn.className = "pill" + (idx === 0 ? " active" : "");
      btn.textContent = spec.title;
      btn.addEventListener("click", () => {
        activeScatter = spec;
        scatterTabs.querySelectorAll(".pill").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        renderScatter(spec);
      });
      scatterTabs.appendChild(btn);
    });

    function renderScatter(spec) {
      const container = document.getElementById("scatter-chart");
      container.innerHTML = "";
      const pts = munis.filter((m) => m[spec.xKey] != null && m[spec.yKey] != null);

      const W = 820,
        H = 410,
        pad = { top: 24, right: 32, bottom: 54, left: 68 };
      const plotW = W - pad.left - pad.right;
      const plotH = H - pad.top - pad.bottom;

      const xRaw = pts.map((m) => (spec.logX ? Math.log10(m[spec.xKey]) : m[spec.xKey]));
      const yRaw = pts.map((m) => m[spec.yKey]);
      let xMin = Math.min(...xRaw),
        xMax = Math.max(...xRaw);
      let yMin = Math.min(0, Math.min(...yRaw)),
        yMax = Math.max(...yRaw);
      const xSpan = xMax - xMin || 1;
      const ySpan = yMax - yMin || 1;
      xMin -= xSpan * 0.06;
      xMax += xSpan * 0.08;
      yMax += ySpan * 0.09;

      const sx = (v) => pad.left + ((v - xMin) / (xMax - xMin)) * plotW;
      const sy = (v) => pad.top + plotH - ((v - yMin) / (yMax - yMin)) * plotH;

      const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": spec.title });

      // Grid lines
      const yTicks = 5;
      for (let i = 0; i <= yTicks; i++) {
        const val = yMin + (i / yTicks) * (yMax - yMin);
        const y = sy(val);
        svg.appendChild(svgEl("line", { x1: pad.left, x2: W - pad.right, y1: y, y2: y, stroke: "#e6edf3" }));
        svg.appendChild(
          svgEl(
            "text",
            { x: pad.left - 10, y: y + 4, "text-anchor": "end", fill: "#627d98", "font-size": 11 },
            spec.yKey.includes("kr") ? fmtInt(val) : fmtDec(val, 1)
          )
        );
      }

      if (spec.logX) {
        [500, 1000, 2000, 5000, 10000, 25000, 100000, 200000].forEach((tick) => {
          const lv = Math.log10(tick);
          if (lv < xMin || lv > xMax) return;
          const x = sx(lv);
          svg.appendChild(svgEl("line", { x1: x, x2: x, y1: pad.top, y2: pad.top + plotH, stroke: "#eef2f6" }));
          svg.appendChild(
            svgEl(
              "text",
              { x, y: pad.top + plotH + 18, "text-anchor": "middle", fill: "#627d98", "font-size": 11 },
              tick >= 1000 ? `${tick / 1000}k` : String(tick)
            )
          );
        });
      } else {
        const xTicks = 5;
        for (let i = 0; i <= xTicks; i++) {
          const val = xMin + (i / xTicks) * (xMax - xMin);
          const x = sx(val);
          svg.appendChild(svgEl("line", { x1: x, x2: x, y1: pad.top, y2: pad.top + plotH, stroke: "#eef2f6" }));
          svg.appendChild(
            svgEl(
              "text",
              { x, y: pad.top + plotH + 18, "text-anchor": "middle", fill: "#627d98", "font-size": 11 },
              spec.xKey.includes("kr") ? fmtInt(val) : fmtDec(val, 0)
            )
          );
        }
        // Zero reference line for demographic change
        if (xMin < 0 && xMax > 0) {
          const zx = sx(0);
          svg.appendChild(
            svgEl("line", {
              x1: zx,
              x2: zx,
              y1: pad.top,
              y2: pad.top + plotH,
              stroke: "#9fb3c8",
              "stroke-dasharray": "4 4",
            })
          );
        }
      }

      // Axes labels
      svg.appendChild(
        svgEl(
          "text",
          { x: pad.left + plotW / 2, y: H - 10, "text-anchor": "middle", fill: "#334e68", "font-size": 12, "font-weight": 600 },
          spec.xLabel
        )
      );
      svg.appendChild(
        svgEl(
          "text",
          {
            x: 18,
            y: pad.top + plotH / 2,
            transform: `rotate(-90 18 ${pad.top + plotH / 2})`,
            "text-anchor": "middle",
            fill: "#334e68",
            "font-size": 12,
            "font-weight": 600,
          },
          spec.yLabel
        )
      );

      // Points
      pts.forEach((m) => {
        const xv = spec.logX ? Math.log10(m[spec.xKey]) : m[spec.xKey];
        const yv = m[spec.yKey];
        const cx = sx(xv);
        const cy = sy(yv);
        const r = Math.max(5.5, Math.min(14, 3.2 + Math.sqrt(m.folkemengde || 1000) / 38));
        const color = KL_COLORS[m.sentralitetsklasse] || "#486581";

        const circle = svgEl("circle", {
          cx,
          cy,
          r,
          fill: color,
          "fill-opacity": 0.82,
          stroke: "#ffffff",
          "stroke-width": 1.6,
          style: "cursor:pointer;",
        });
        circle.addEventListener("mousemove", (e) => {
          showTooltip(
            e,
            `<strong>${m.kommune_navn}</strong> (Kl. ${m.sentralitetsklasse})<br>` +
              `Innbyggere: ${fmtInt(m.folkemengde)}<br>` +
              `${spec.xLabel}: <b>${spec.xFmt(m[spec.xKey])}</b><br>` +
              `${spec.yLabel}: <b>${spec.yFmt(m[spec.yKey])}</b><br>` +
              `<span style="color:#94a3b8;">Klikk for kommuneprofil</span>`
          );
        });
        circle.addEventListener("mouseleave", hideTooltip);
        circle.addEventListener("click", () => selectMunicipality(m.kommune_kode, true));
        svg.appendChild(circle);

        if (spec.labelNames.includes(m.kort_navn)) {
          svg.appendChild(
            svgEl(
              "text",
              {
                x: cx + r + 4,
                y: cy + 3.5,
                fill: "#102a43",
                "font-size": 10.5,
                "font-weight": 600,
                style: "pointer-events:none;",
              },
              m.kort_navn.replace("Raarvihke - ", "").replace("Snåase - ", "")
            )
          );
        }
      });

      container.appendChild(svg);
      document.getElementById("scatter-note").innerHTML =
        `<span><strong>Tolkning:</strong> ${spec.note}</span><span>Sirkelstørrelse = innbyggertall · N = ${pts.length} kommuner</span>`;
    }
    renderScatter(activeScatter);

    // 5. Sentralitet Table + Bar Chart
    const sentTbody = document.querySelector("#sentralitet-table tbody");
    sentTbody.innerHTML = data.sentralitet_summary_2025
      .map(
        (g) => `
      <tr>
        <td class="left"><span class="kl-pill" style="background:${KL_COLORS[g.klasse]}">Kl. ${g.klasse}</span> ${g.klasse === 2 ? "Storby" : g.klasse === 3 ? "Byomland" : g.klasse === 4 ? "Regionsenter" : g.klasse === 5 ? "Mindre sentral" : "Minst sentral"}</td>
        <td class="num">${g.antall_kommuner}</td>
        <td class="num">${fmtInt(g.samlet_folkemengde)}</td>
        <td class="num"><strong>${fmtInt(g.median_kultur_kr_innb)}</strong></td>
        <td class="num">${fmtDec(g.median_bibliotek_besok_innb)}</td>
        <td class="num">${fmtDec(g.median_kulturskole_andel_pct)} %</td>
        <td class="num">${fmtDec(g.median_kulturskole_venteliste_pct)} %</td>
        <td class="num ${g.median_barn_6_15_endring_2020_2026_pct < 0 ? "neg" : "pos"}">${fmtSignedPct(g.median_barn_6_15_endring_2020_2026_pct)}</td>
      </tr>`
      )
      .join("");

    const sentMetrics = [
      {
        key: "median_kultur_kr_innb",
        meanKey: "snitt_kultur_kr_innb",
        muniKey: "kultur_netto_per_innb_kr",
        label: "Kulturutgift (kr/innb)",
        fmt: (v) => `${fmtInt(v)} kr`,
        note: "I klasse 6 drar kraftkommunene Røyrvik (16 863 kr) og Tydal (12 215 kr) gjennomsnittet til 6 372 kr – nesten 1 500 kr over medianen (4 875 kr).",
      },
      {
        key: "median_kulturskole_andel_pct",
        meanKey: "snitt_kulturskole_andel_pct",
        muniKey: "kulturskole_andel_6_15_pct",
        label: "Kulturskole (%)",
        fmt: (v) => `${fmtDec(v)} %`,
        note: "Holtålen (53,2 %) og Flatanger (43,9 %) ligger helt i toppen i klasse 6, mens spredningen er stor også innad i klasse 4 (9,5 % til 23,1 %).",
      },
      {
        key: "median_kulturskole_venteliste_pct",
        meanKey: "snitt_kulturskole_venteliste_pct",
        muniKey: "kulturskole_venteliste_pct",
        label: "Venteliste (%)",
        fmt: (v) => `${fmtDec(v)} %`,
        note: "I klasse 6 har flertallet av kommunene 0 % venteliste (median 0,0 %), men Snåsa (6,8 %) trekker gjennomsnittet opp.",
      },
      {
        key: "median_bibliotek_besok_innb",
        meanKey: "snitt_bibliotek_besok_innb",
        muniKey: "bibliotek_besok_per_innb",
        label: "Bib. besøk/innb",
        fmt: (v) => fmtDec(v),
        note: "Meråker (24,9 i kl. 5) og Tydal (21,8 i kl. 6) drar gjennomsnittet langt over medianen – typisk kjennetegn på kombinasjonsbibliotek.",
      },
    ];
    const sentBarTabs = document.getElementById("sent-bar-tabs");
    sentMetrics.forEach((sm, idx) => {
      const btn = document.createElement("button");
      btn.className = "pill" + (idx === 0 ? " active" : "");
      btn.textContent = sm.label;
      btn.addEventListener("click", () => {
        sentBarTabs.querySelectorAll(".pill").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        renderSentBars(sm);
      });
      sentBarTabs.appendChild(btn);
    });

    function renderSentBars(metric) {
      const wrap = document.getElementById("sent-bar-chart");
      wrap.innerHTML = "";
      const rows = data.sentralitet_summary_2025;
      const allMuniVals = munis.map((m) => m[metric.muniKey]).filter((v) => v != null);
      const maxVal = Math.max(
        ...rows.map((r) => Math.max(r[metric.key] || 0, r[metric.meanKey] || 0)),
        ...allMuniVals,
        1
      ) * 1.1;

      const W = 820,
        H = 340,
        left = 158,
        right = 46,
        top = 34,
        rowH = 56;
      const plotW = W - left - right;
      const sx = (v) => left + (v / maxVal) * plotW;

      const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": `${metric.label} – median mot gjennomsnitt` });

      // Clear top legend inside SVG
      svg.appendChild(svgEl("rect", { x: left, y: 6, width: 16, height: 11, rx: 3, fill: "#0e7490", "fill-opacity": 0.65 }));
      svg.appendChild(svgEl("text", { x: left + 22, y: 15.5, fill: "#102a43", "font-size": 11.5, "font-weight": 600 }, "Median (søyle)"));
      svg.appendChild(svgEl("polygon", { points: `${left + 132},5 ${left + 139},12 ${left + 132},19 ${left + 125},12`, fill: "#d97706", stroke: "#fff", "stroke-width": 1.2 }));
      svg.appendChild(svgEl("text", { x: left + 145, y: 15.5, fill: "#b45309", "font-size": 11.5, "font-weight": 700 }, "Gjennomsnitt (rombe)"));
      svg.appendChild(svgEl("circle", { cx: left + 300, cy: 12, r: 4.5, fill: "#102a43", "fill-opacity": 0.85 }));
      svg.appendChild(svgEl("text", { x: left + 310, y: 15.5, fill: "#334e68", "font-size": 11.5 }, "Enkeltkommune (klikk for detaljer)"));

      // Grid ticks
      for (let t = 0; t <= 5; t++) {
        const tv = (t / 5) * maxVal;
        const x = sx(tv);
        svg.appendChild(svgEl("line", { x1: x, x2: x, y1: top, y2: top + rows.length * rowH - 8, stroke: "#e6edf3" }));
        svg.appendChild(
          svgEl(
            "text",
            { x, y: H - 8, "text-anchor": "middle", fill: "#627d98", "font-size": 11 },
            metric.muniKey.includes("kr") ? fmtInt(tv) + " kr" : fmtDec(tv, 0)
          )
        );
      }

      const klTitles = {
        2: "Kl. 2 · Svært sentral (1)",
        3: "Kl. 3 · Mer sentral (3)",
        4: "Kl. 4 · Middels sentral (7)",
        5: "Kl. 5 · Mindre sentral (14)",
        6: "Kl. 6 · Minst sentral (13)",
      };

      rows.forEach((r, i) => {
        const yMid = top + i * rowH + 28;
        const medVal = r[metric.key] || 0;
        const meanVal = r[metric.meanKey] != null ? r[metric.meanKey] : medVal;
        const color = KL_COLORS[r.klasse];

        // Row label
        svg.appendChild(
          svgEl("text", { x: left - 10, y: yMid + 4, "text-anchor": "end", fill: "#102a43", "font-size": 12, "font-weight": 600 }, klTitles[r.klasse] || `Kl. ${r.klasse}`)
        );

        // Bold median bar
        const medX = sx(medVal);
        svg.appendChild(
          svgEl("rect", {
            x: left,
            y: yMid - 12,
            width: Math.max(3, medX - left),
            height: 24,
            rx: 5,
            fill: color,
            "fill-opacity": 0.45,
            stroke: color,
            "stroke-width": 1.5,
          })
        );

        // Skew connector line between median and mean
        const meanX = sx(meanVal);
        const diff = meanVal - medVal;
        if (Math.abs(meanX - medX) > 4) {
          svg.appendChild(
            svgEl("line", {
              x1: medX,
              x2: meanX,
              y1: yMid,
              y2: yMid,
              stroke: "#d97706",
              "stroke-width": 3,
              "stroke-dasharray": "4 3",
            })
          );
        }

        // Individual municipalities in this class (strip dots)
        const grpMunis = munis
          .filter((m) => m.sentralitetsklasse === r.klasse && m[metric.muniKey] != null)
          .sort((a, b) => a[metric.muniKey] - b[metric.muniKey]);

        grpMunis.forEach((m, idx) => {
          const mv = m[metric.muniKey];
          const cx = sx(mv);
          const jitter = ((idx % 3) - 1) * 5;
          const cy = yMid + jitter;
          const isOutlier =
            grpMunis.length > 2 &&
            ((medVal > 0 && mv > medVal * 1.9) || (medVal === 0 && mv >= 5));

          const dot = svgEl("circle", {
            cx,
            cy,
            r: isOutlier ? 5.5 : 3.8,
            fill: isOutlier ? "#102a43" : color,
            "fill-opacity": isOutlier ? 0.95 : 0.78,
            stroke: "#ffffff",
            "stroke-width": 1.3,
            style: "cursor:pointer;",
          });
          dot.addEventListener("mousemove", (e) => {
            showTooltip(
              e,
              `<strong>${m.kort_navn}</strong> (Kl. ${r.klasse})<br>` +
                `${metric.label}: <b>${metric.fmt(mv)}</b><br>` +
                `Klassemedian: ${metric.fmt(medVal)} · Snitt: ${metric.fmt(meanVal)}`
            );
          });
          dot.addEventListener("mouseleave", hideTooltip);
          dot.addEventListener("click", () => selectMunicipality(m.kommune_kode, true));
          svg.appendChild(dot);

          if (isOutlier) {
            const shortLbl = m.kort_navn.replace("Raarvihke - ", "").replace("Snåase - ", "");
            svg.appendChild(
              svgEl(
                "text",
                {
                  x: Math.min(cx, W - 52),
                  y: yMid - 14,
                  "text-anchor": "middle",
                  fill: "#102a43",
                  "font-size": 10.5,
                  "font-weight": 700,
                },
                `${shortLbl} (${metric.fmt(mv)})`
              )
            );
          }
        });

        // Bold Mean diamond marker on top
        const diamond = svgEl("polygon", {
          points: `${meanX},${yMid - 8} ${meanX + 8},${yMid} ${meanX},${yMid + 8} ${meanX - 8},${yMid}`,
          fill: "#d97706",
          stroke: "#ffffff",
          "stroke-width": 1.6,
          style: "cursor:help;",
        });
        diamond.addEventListener("mousemove", (e) => {
          const sign = diff > 0 ? "+" : "";
          showTooltip(
            e,
            `<strong>Sentralitetsklasse ${r.klasse}</strong> (n=${r.antall_kommuner})<br>` +
              `Median: <b>${metric.fmt(medVal)}</b><br>` +
              `Gjennomsnitt: <b>${metric.fmt(meanVal)}</b> (${sign}${metric.muniKey.includes("kr") ? fmtInt(diff) + " kr" : fmtDec(diff)})`
          );
        });
        diamond.addEventListener("mouseleave", hideTooltip);
        svg.appendChild(diamond);

        // Explicit median vs mean label below bar when skew is notable
        const relSkew = medVal > 0 ? Math.abs(diff) / medVal : Math.abs(diff);
        if (r.antall_kommuner > 1 && relSkew >= 0.08) {
          const sign = diff > 0 ? "+" : "";
          const diffTxt = metric.muniKey.includes("kr") ? `${sign}${fmtInt(diff)} kr` : `${sign}${fmtDec(diff)}`;
          svg.appendChild(
            svgEl(
              "text",
              {
                x: Math.max(meanX, medX) + 12,
                y: yMid + 19,
                fill: "#b45309",
                "font-size": 10.5,
                "font-weight": 700,
              },
              `Median ${metric.fmt(medVal)} → Snitt ${metric.fmt(meanVal)} (${diffTxt})`
            )
          );
        }
      });

      wrap.appendChild(svg);
      const noteEl = document.getElementById("sent-bar-note");
      if (noteEl) {
        noteEl.innerHTML = `<span><strong>Skjevhet i praksis:</strong> ${metric.note}</span>`;
      }
    }
    renderSentBars(sentMetrics[0]);

    // Helper for clean, rounded Y-axis ticks (never negative for non-negative metrics)
    function niceScale(rawMin, rawMax, targetSteps = 4) {
      let lo = Math.min(rawMin, rawMax);
      let hi = Math.max(rawMin, rawMax);
      if (lo === hi) {
        lo = Math.max(0, lo - 1);
        hi = hi + 1;
      }
      const range = hi - lo;
      const paddedLo = Math.max(0, lo - range * 0.12);
      const paddedHi = hi + range * 0.12;
      const rawStep = (paddedHi - paddedLo) / targetSteps;
      const mag = Math.pow(10, Math.floor(Math.log10(rawStep || 1)));
      const norm = rawStep / mag;
      let niceNorm = 1;
      if (norm <= 1) niceNorm = 1;
      else if (norm <= 2) niceNorm = 2;
      else if (norm <= 2.5) niceNorm = 2.5;
      else if (norm <= 5) niceNorm = 5;
      else niceNorm = 10;
      const step = niceNorm * mag;
      const min = Math.max(0, Math.floor(paddedLo / step) * step);
      const max = Math.ceil(paddedHi / step) * step;
      const ticks = [];
      for (let v = min; v <= max + step * 1e-6; v += step) {
        ticks.push(Math.round(v * 1e6) / 1e6);
      }
      return { min, max: ticks[ticks.length - 1], ticks };
    }

    // 6. Time trend Trøndelag vs Landet (alle 5 kjerneindikatorer)
    const trendSpecs = [
      {
        key: "kultur_netto_per_innb_kr",
        label: "Kulturutgifter (kr/innb)",
        yLabel: "kr per innbygger",
        fmt: (v) => `${fmtInt(v)} kr`,
        tickFmt: (v) => fmtInt(v),
        source: "Kilde: SSB tabell 13135",
        note: "Nominelle netto driftsutgifter per innbygger. Trøndelag passerte landsgjennomsnittet i 2025 (3 486 mot 3 403 kr).",
      },
      {
        key: "kulturskole_andel_6_15_pct",
        label: "Kulturskoleandel 6–15 år (%)",
        yLabel: "Andel barn 6–15 år (%)",
        fmt: (v) => `${fmtDec(v)} %`,
        tickFmt: (v) => `${fmtDec(v, v % 1 === 0 ? 0 : 1)} %`,
        source: "Kilde: SSB tabell 13135",
        note: "Trøndelag har stabilt ligget 5–6 prosentpoeng over landsgjennomsnittet gjennom hele perioden 2020–2025.",
      },
      {
        key: "kulturskole_venteliste_pct",
        label: "Venteliste kulturskole (%)",
        yLabel: "Venteliste (% av 6–15 år)",
        fmt: (v) => `${fmtDec(v)} %`,
        tickFmt: (v) => `${fmtDec(v, 1)} %`,
        source: "Kilde: SSB tabell 14523",
        note: "Nasjonalt har ventelisten steget jevnt fra 2,8 % i 2020 til 3,6 % i 2025. Trøndelag ligger rett over (3,8 %), men bak snittet har 13 kommuner 0 % og 7 kommuner ≥ 5 %.",
      },
      {
        key: "bibliotek_besok_per_innb",
        label: "Bibliotekbesøk per innb.",
        yLabel: "Besøk per innbygger",
        fmt: (v) => fmtDec(v),
        tickFmt: (v) => fmtDec(v, 1),
        source: "Kilde: SSB tabell 13135",
        note: "Tydelig gjeninnhenting etter pandemiårene 2020–2021, fra 3,1 til 4,9 besøk per innbygger i Trøndelag.",
      },
      {
        key: "bibliotek_utlaan_per_innb",
        label: "Bibliotekutlån per innb.",
        yLabel: "Utlån per innbygger",
        fmt: (v) => fmtDec(v),
        tickFmt: (v) => fmtDec(v, 1),
        source: "Kilde: SSB tabell 13135",
        note: "Trøndelag har økt utlånene jevnt fra 2,4 til 2,9 per innbygger og ligger stabilt over landsgjennomsnittet.",
      },
    ];
    const trendTabs = document.getElementById("trend-tabs");
    trendSpecs.forEach((ts, idx) => {
      const btn = document.createElement("button");
      btn.className = "pill" + (idx === 0 ? " active" : "");
      btn.textContent = ts.label;
      btn.addEventListener("click", () => {
        trendTabs.querySelectorAll(".pill").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        renderTrend(ts);
      });
      trendTabs.appendChild(btn);
    });

    function renderTrend(spec) {
      const wrap = document.getElementById("trend-chart");
      wrap.innerHTML = "";
      const tr = data.benchmarks.trondelag;
      const no = data.benchmarks.landet;
      const years = tr.map((r) => r.aar);
      const allVals = [...tr.map((r) => r[spec.key]), ...no.map((r) => r[spec.key])].filter((v) => v != null);
      const scale = niceScale(Math.min(...allVals), Math.max(...allVals), 4);
      const minV = scale.min;
      const maxV = scale.max;

      const W = 840,
        H = 300,
        pad = { top: 24, right: 122, bottom: 40, left: 84 };
      const plotW = W - pad.left - pad.right;
      const plotH = H - pad.top - pad.bottom;
      const sx = (i) => pad.left + (i / (years.length - 1)) * plotW;
      const sy = (v) => pad.top + plotH - ((v - minV) / (maxV - minV || 1)) * plotH;

      const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}` });
      scale.ticks.forEach((val) => {
        const y = sy(val);
        svg.appendChild(svgEl("line", { x1: pad.left, x2: W - pad.right, y1: y, y2: y, stroke: "#e6edf3" }));
        svg.appendChild(
          svgEl(
            "text",
            { x: pad.left - 10, y: y + 4, "text-anchor": "end", fill: "#627d98", "font-size": 11 },
            spec.tickFmt(val)
          )
        );
      });
      // Y-axis title
      svg.appendChild(
        svgEl(
          "text",
          {
            x: 18,
            y: pad.top + plotH / 2,
            "text-anchor": "middle",
            fill: "#486581",
            "font-size": 11.5,
            "font-weight": 600,
            transform: `rotate(-90 18 ${pad.top + plotH / 2})`,
          },
          spec.yLabel
        )
      );
      years.forEach((yr, i) => {
        svg.appendChild(
          svgEl("text", { x: sx(i), y: H - 14, "text-anchor": "middle", fill: "#486581", "font-size": 12, "font-weight": 600 }, String(yr))
        );
      });

      const drawSeries = (rows, color, label, dashed = false) => {
        const d = rows.map((r, i) => `${i === 0 ? "M" : "L"} ${sx(i)} ${sy(r[spec.key])}`).join(" ");
        svg.appendChild(
          svgEl("path", {
            d,
            fill: "none",
            stroke: color,
            "stroke-width": dashed ? 2.5 : 3.2,
            "stroke-dasharray": dashed ? "6 4" : "none",
          })
        );
        rows.forEach((r, i) => {
          const c = svgEl("circle", { cx: sx(i), cy: sy(r[spec.key]), r: 4.5, fill: color, stroke: "#fff", "stroke-width": 1.5 });
          c.addEventListener("mousemove", (e) => showTooltip(e, `<strong>${label} (${r.aar})</strong><br>${spec.label}: <b>${spec.fmt(r[spec.key])}</b>`));
          c.addEventListener("mouseleave", hideTooltip);
          svg.appendChild(c);
        });
      };

      drawSeries(no, "#829ab1", "Landet", true);
      drawSeries(tr, "#0e7490", "Trøndelag", false);

      // End labels with overlap guard
      const trLast = tr[tr.length - 1][spec.key];
      const noLast = no[no.length - 1][spec.key];
      let trY = sy(trLast) + 4;
      let noY = sy(noLast) + 4;
      if (Math.abs(trY - noY) < 16) {
        if (trLast >= noLast) {
          trY -= 8;
          noY += 8;
        } else {
          trY += 8;
          noY -= 8;
        }
      }
      svg.appendChild(
        svgEl("text", { x: sx(tr.length - 1) + 10, y: trY, fill: "#0e7490", "font-size": 12, "font-weight": 700 }, `Trøndelag: ${spec.fmt(trLast)}`)
      );
      svg.appendChild(
        svgEl("text", { x: sx(no.length - 1) + 10, y: noY, fill: "#829ab1", "font-size": 12, "font-weight": 700 }, `Landet: ${spec.fmt(noLast)}`)
      );

      wrap.appendChild(svg);
      document.getElementById("trend-note").innerHTML = `<span>${spec.note}</span><span>${spec.source}</span>`;
    }
    renderTrend(trendSpecs[0]);

    // 7. Municipality Explorer
    let showMuniBenchmarks = true;
    const muniSelect = document.getElementById("muni-select");
    const sortedAlpha = [...munis].sort((a, b) => a.kort_navn.localeCompare(b.kort_navn, "nb"));
    sortedAlpha.forEach((m) => {
      const opt = document.createElement("option");
      opt.value = m.kommune_kode;
      opt.textContent = `${m.kommune_navn} (Kl. ${m.sentralitetsklasse})`;
      muniSelect.appendChild(opt);
    });
    muniSelect.addEventListener("change", () => selectMunicipality(muniSelect.value, false));
    document.querySelectorAll(".quick-btn").forEach((b) => {
      b.addEventListener("click", () => selectMunicipality(b.dataset.code, false));
    });

    function selectMunicipality(code, scroll) {
      const m = munis.find((x) => x.kommune_kode === code);
      if (!m) return;
      muniSelect.value = code;
      if (scroll) {
        document.getElementById("kommuneprofil").scrollIntoView({ behavior: "smooth" });
      }
      document.getElementById("muni-header").innerHTML = `
        <h3 style="margin:0 0 0.25rem; color:var(--navy); font-size:1.2rem;">${m.kommune_navn}
          <span class="kl-pill" style="background:${KL_COLORS[m.sentralitetsklasse]}; margin-left:0.4rem;">Klasse ${m.sentralitetsklasse}</span>
        </h3>
        <div style="font-size:0.86rem; color:var(--ink-muted);">
          Folketall 2026: <strong>${fmtInt(m.folkemengde_2026)}</strong> (${fmtSignedPct(m.folkemengde_endring_2020_2026_pct)} siden 2020) ·
          Barn 6–15 år (2026): <strong>${fmtInt(m.barn_6_15_2026)}</strong> (${fmtSignedPct(m.barn_6_15_endring_2020_2026_pct)}) ·
          Eldre 67+: <strong>${fmtDec(m.andel_eldre_67_pluss_pct)} %</strong>
        </div>`;

      const stats = [
        {
          label: "Kulturutgifter (2025)",
          val: `${fmtInt(m.kultur_netto_per_innb_kr)} kr`,
          cmp: `Trøndelag: ${fmtInt(tr25.kultur_netto_per_innb_kr)} · Landet: ${fmtInt(no25.kultur_netto_per_innb_kr)} kr`,
        },
        {
          label: "Kulturskole 6–15 år",
          val: `${fmtDec(m.kulturskole_andel_6_15_pct)} %`,
          cmp: `Trøndelag: ${fmtDec(tr25.kulturskole_andel_6_15_pct)} % · Landet: ${fmtDec(no25.kulturskole_andel_6_15_pct)} %`,
        },
        {
          label: "Venteliste kulturskole",
          val: `${fmtDec(m.kulturskole_venteliste_pct)} %`,
          cmp: `Trøndelag: ${fmtDec(tr25.kulturskole_venteliste_pct)} % · Landet: ${fmtDec(no25.kulturskole_venteliste_pct)} %`,
        },
        {
          label: "Bibliotekbesøk / innb.",
          val: fmtDec(m.bibliotek_besok_per_innb),
          cmp: `Trøndelag: ${fmtDec(tr25.bibliotek_besok_per_innb)} · Landet: ${fmtDec(no25.bibliotek_besok_per_innb)}`,
        },
        {
          label: "Bibliotekutlån / innb.",
          val: fmtDec(m.bibliotek_utlaan_per_innb),
          cmp: `Trøndelag: ${fmtDec(tr25.bibliotek_utlaan_per_innb)} · Landet: ${fmtDec(no25.bibliotek_utlaan_per_innb)} · Arr./1000: ${fmtDec(m.bibliotek_arr_per_1000_innb)}`,
        },
      ];
      document.getElementById("muni-stats").innerHTML = stats
        .map(
          (s) => `
        <div class="mini-stat">
          <div class="mini-stat-label">${s.label}</div>
          <div class="mini-stat-val num">${s.val}</div>
          <div class="mini-stat-cmp">${s.cmp}</div>
        </div>`
        )
        .join("");

      // 5-panel municipality trend grid (2020–2025) with Y-axis labels & Trøndelag/Landet benchmarks
      const hist = data.panel_by_municipality[code] || [];
      const trHist = data.benchmarks.trondelag;
      const noHist = data.benchmarks.landet;
      const wrap = document.getElementById("muni-trend-chart");
      wrap.innerHTML = "";

      const toolbar = document.createElement("div");
      toolbar.className = "muni-chart-toolbar";
      toolbar.innerHTML = `
        <div class="legend">
          <span class="legend-item"><span class="legend-line"></span> ${m.kort_navn}</span>
          <span class="legend-item"><span class="legend-line dashed"></span> Trøndelag</span>
          <span class="legend-item"><span class="legend-line dotted"></span> Landet</span>
        </div>
        <label class="muni-ref-toggle">
          <input type="checkbox" id="muni-ref-checkbox" ${showMuniBenchmarks ? "checked" : ""}>
          Vis referanselinjer (Trøndelag &amp; Landet)
        </label>`;
      wrap.appendChild(toolbar);

      const grid = document.createElement("div");
      grid.className = "muni-charts-grid";
      wrap.appendChild(grid);

      const muniPanels = [
        {
          title: "Kulturutgifter",
          yLabel: "kr / innb.",
          field: "kultur_netto_per_innb_kr",
          fmt: (v) => `${fmtInt(v)} kr`,
          tickFmt: (v) => fmtInt(v),
        },
        {
          title: "Kulturskole 6–15 år",
          yLabel: "Andel (%)",
          field: "kulturskole_andel_6_15_pct",
          fmt: (v) => `${fmtDec(v)} %`,
          tickFmt: (v) => `${fmtDec(v, v % 1 === 0 ? 0 : 1)} %`,
        },
        {
          title: "Venteliste kulturskole",
          yLabel: "Venteliste (%)",
          field: "kulturskole_venteliste_pct",
          fmt: (v) => `${fmtDec(v)} %`,
          tickFmt: (v) => `${fmtDec(v, 1)} %`,
        },
        {
          title: "Bibliotekbesøk",
          yLabel: "Besøk / innb.",
          field: "bibliotek_besok_per_innb",
          fmt: (v) => fmtDec(v),
          tickFmt: (v) => fmtDec(v, 1),
        },
        {
          title: "Bibliotekutlån",
          yLabel: "Utlån / innb.",
          field: "bibliotek_utlaan_per_innb",
          fmt: (v) => fmtDec(v),
          tickFmt: (v) => fmtDec(v, 1),
        },
      ];

      function renderMuniPanels() {
        grid.innerHTML = "";
        muniPanels.forEach((p) => {
          const panelDiv = document.createElement("div");
          panelDiv.className = "muni-chart-panel";
          const W = 320,
            H = 195,
            pad = { top: 28, right: 16, bottom: 26, left: 66 };
          const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}` });

          // Panel title
          svg.appendChild(
            svgEl("text", { x: pad.left, y: 15, fill: "#143a52", "font-size": 12, "font-weight": 700 }, p.title)
          );

          const mVals = hist.map((r) => r[p.field]).filter((v) => v != null);
          const trVals = trHist.map((r) => r[p.field]).filter((v) => v != null);
          const noVals = noHist.map((r) => r[p.field]).filter((v) => v != null);

          if (!mVals.length) {
            svg.appendChild(
              svgEl("text", { x: W / 2, y: H / 2, "text-anchor": "middle", fill: "#9fb3c8", "font-size": 12 }, "Ingen SSB-tall i perioden")
            );
            panelDiv.appendChild(svg);
            grid.appendChild(panelDiv);
            return;
          }

          const domainVals = showMuniBenchmarks ? [...mVals, ...trVals, ...noVals] : mVals;
          const scale = niceScale(Math.min(...domainVals), Math.max(...domainVals), 4);
          const minV = scale.min;
          const maxV = scale.max;
          const pw = W - pad.left - pad.right;
          const ph = H - pad.top - pad.bottom;
          const sx = (i) => pad.left + (i / (hist.length - 1)) * pw;
          const sy = (v) => pad.top + ph - ((v - minV) / (maxV - minV || 1)) * ph;

          // Y-axis gridlines & tick labels
          scale.ticks.forEach((tv) => {
            const y = sy(tv);
            svg.appendChild(svgEl("line", { x1: pad.left, x2: W - pad.right, y1: y, y2: y, stroke: "#e6edf3" }));
            svg.appendChild(
              svgEl("text", { x: pad.left - 7, y: y + 3.5, "text-anchor": "end", fill: "#627d98", "font-size": 10 }, p.tickFmt(tv))
            );
          });

          // Rotated Y-axis unit title
          svg.appendChild(
            svgEl(
              "text",
              {
                x: 13,
                y: pad.top + ph / 2,
                "text-anchor": "middle",
                fill: "#486581",
                "font-size": 10,
                "font-weight": 600,
                transform: `rotate(-90 13 ${pad.top + ph / 2})`,
              },
              p.yLabel
            )
          );

          // Bottom axis & X-axis years
          svg.appendChild(svgEl("line", { x1: pad.left, x2: W - pad.right, y1: pad.top + ph, y2: pad.top + ph, stroke: "#cbd5e1" }));
          hist.forEach((r, i) => {
            svg.appendChild(
              svgEl("text", { x: sx(i), y: H - 8, "text-anchor": "middle", fill: "#627d98", "font-size": 10 }, String(r.aar))
            );
          });

          // Optional benchmark reference lines (Landet dotted, Trøndelag dashed)
          const buildPath = (rows) => {
            let path = "";
            let penDown = false;
            rows.forEach((r, i) => {
              if (r[p.field] == null) {
                penDown = false;
              } else {
                path += `${penDown ? "L" : "M"} ${sx(i)} ${sy(r[p.field])} `;
                penDown = true;
              }
            });
            return path;
          };

          if (showMuniBenchmarks) {
            const drawBench = (rows, color, dash) => {
              const bd = buildPath(rows);
              if (bd) {
                svg.appendChild(
                  svgEl("path", {
                    d: bd,
                    fill: "none",
                    stroke: color,
                    "stroke-width": 1.7,
                    "stroke-dasharray": dash,
                    opacity: 0.9,
                  })
                );
              }
            };
            drawBench(noHist, "#829ab1", "2 3");
            drawBench(trHist, "#0e7490", "5 4");
          }

          // Municipality line & interactive points
          const d = buildPath(hist);
          if (d) {
            svg.appendChild(svgEl("path", { d, fill: "none", stroke: "#143a52", "stroke-width": 2.6 }));
          }
          hist.forEach((r, i) => {
            if (r[p.field] == null) return;
            const trVal = trHist[i] ? trHist[i][p.field] : null;
            const noVal = noHist[i] ? noHist[i][p.field] : null;
            const c = svgEl("circle", { cx: sx(i), cy: sy(r[p.field]), r: 4, fill: "#143a52", stroke: "#fff", "stroke-width": 1.4 });
            c.addEventListener("mousemove", (e) =>
              showTooltip(
                e,
                `<strong>${m.kort_navn} (${r.aar})</strong><br>` +
                  `${p.title}: <b>${p.fmt(r[p.field])}</b><br>` +
                  `Trøndelag: ${trVal != null ? p.fmt(trVal) : "—"} · Landet: ${noVal != null ? p.fmt(noVal) : "—"}`
              )
            );
            c.addEventListener("mouseleave", hideTooltip);
            svg.appendChild(c);
          });

          panelDiv.appendChild(svg);
          grid.appendChild(panelDiv);
        });
      }

      renderMuniPanels();
      const refCheckbox = document.getElementById("muni-ref-checkbox");
      if (refCheckbox) {
        refCheckbox.addEventListener("change", () => {
          showMuniBenchmarks = refCheckbox.checked;
          renderMuniPanels();
        });
      }

      // Context callout
      const notes = [];
      if (m.bibliotek_besok_per_innb == null || m.bibliotek_utlaan_per_innb == null) {
        notes.push("<strong>Datakvalitet:</strong> Kommunen mangler innrapporterte 2025-tall for deler av bibliotekstatistikken i SSB tabell 13135.");
      }
      if ((m.bibliotek_besok_per_innb || 0) >= 15) {
        notes.push("<strong>Definisjonssjekk:</strong> Svært høyt besøkstall per innbygger peker ofte på kombinasjonsbibliotek (skole + folkebibliotek) eller felles kulturhus-teller.");
      }
      if ((m.kulturskole_venteliste_pct || 0) >= 5) {
        notes.push(`<strong>Kapasitetspress:</strong> ${fmtDec(m.kulturskole_venteliste_pct)} % av barna 6–15 år sto på venteliste til kulturskolen i 2025.`);
      }
      if ((m.barn_6_15_endring_2020_2026_pct || 0) <= -12) {
        notes.push(`<strong>Demografisk sårbarhet:</strong> Antall barn 6–15 år har falt med ${fmtDec(Math.abs(m.barn_6_15_endring_2020_2026_pct))} % siden 2020 – viktig å hensynta ved planlegging av kulturskole og barne-/ungdomstilbud.`);
      }
      if ((m.kultur_netto_per_innb_kr || 0) >= 7000) {
        notes.push("<strong>Småkommune-/inntektseffekt:</strong> Svært høye driftsutgifter per innbygger reflekterer ofte kombinasjonen av lavt folketall, faste anleggskostnader og lokal kommuneøkonomi.");
      }
      const calloutEl = document.getElementById("muni-callout");
      calloutEl.innerHTML = notes.length
        ? `<div class="callout warn">${notes.join("<br>")}</div>`
        : `<div class="callout"><strong>Merknad:</strong> Alle hovedindikatorer for ${m.kort_navn} er fullstendig rapportert i 2025.</div>`;
    }
    selectMunicipality("5006", false); // Default Steinkjer

    // 8. Sortable & Filterable Table
    let sortCol = "kultur_netto_per_innb_kr";
    let sortDir = -1;
    const searchInput = document.getElementById("table-search");
    const klFilter = document.getElementById("table-kl-filter");

    document.querySelectorAll("#muni-table thead th.sortable").forEach((th) => {
      th.addEventListener("click", () => {
        const col = th.dataset.col;
        if (sortCol === col) {
          sortDir *= -1;
        } else {
          sortCol = col;
          sortDir = col === "kort_navn" ? 1 : -1;
        }
        renderTable();
      });
    });
    searchInput.addEventListener("input", renderTable);
    klFilter.addEventListener("change", renderTable);

    function renderTable() {
      const q = searchInput.value.trim().toLowerCase();
      const kl = klFilter.value;
      const filtered = munis.filter((m) => {
        if (kl !== "all" && String(m.sentralitetsklasse) !== kl) return false;
        if (q && !m.kommune_navn.toLowerCase().includes(q)) return false;
        return true;
      });
      filtered.sort((a, b) => {
        const av = a[sortCol],
          bv = b[sortCol];
        if (av == null && bv == null) return 0;
        if (av == null) return 1;
        if (bv == null) return -1;
        if (typeof av === "string") return av.localeCompare(bv, "nb") * sortDir;
        return (av - bv) * sortDir;
      });

      document.getElementById("table-count").textContent = `Viser ${filtered.length} av ${munis.length} kommuner`;
      const tbody = document.querySelector("#muni-table tbody");
      tbody.innerHTML = filtered
        .map((m) => {
          const cell = (v, fn) => (v == null ? `<td class="missing">—</td>` : `<td class="num">${fn(v)}</td>`);
          return `
            <tr class="clickable" data-code="${m.kommune_kode}">
              <td class="left"><strong>${m.kort_navn}</strong></td>
              <td class="num"><span class="kl-pill" style="background:${KL_COLORS[m.sentralitetsklasse]}">${m.sentralitetsklasse}</span></td>
              ${cell(m.folkemengde, fmtInt)}
              ${cell(m.kultur_netto_per_innb_kr, fmtInt)}
              ${cell(m.kultur_andel_drift_pct, (v) => fmtDec(v) + " %")}
              ${cell(m.kulturskole_andel_6_15_pct, (v) => fmtDec(v) + " %")}
              ${cell(m.kulturskole_venteliste_pct, (v) => fmtDec(v) + " %")}
              ${cell(m.bibliotek_besok_per_innb, fmtDec)}
              ${cell(m.bibliotek_utlaan_per_innb, fmtDec)}
              ${cell(m.bibliotek_arr_per_1000_innb, fmtDec)}
              <td class="num ${m.barn_6_15_endring_2020_2026_pct < 0 ? "neg" : "pos"}">${fmtSignedPct(m.barn_6_15_endring_2020_2026_pct)}</td>
            </tr>`;
        })
        .join("");

      tbody.querySelectorAll("tr.clickable").forEach((tr) => {
        tr.addEventListener("click", () => selectMunicipality(tr.dataset.code, true));
      });
    }
    renderTable();

    // 9. Data quality table
    const qTbody = document.querySelector("#quality-table tbody");
    qTbody.innerHTML = Object.entries(data.quality_summary_2025)
      .map(([k, q]) => {
        const miss = q.missing_municipalities.length ? q.missing_municipalities.join(", ") : "Ingen";
        return `
          <tr>
            <td class="left">${INDICATOR_LABELS[k] || k}</td>
            <td class="num"><strong>${q.present} / ${q.total}</strong></td>
            <td class="left" style="white-space:normal; color:var(--ink-muted);">${miss}</td>
          </tr>`;
      })
      .join("");
    document.getElementById("crosscheck-mismatches").textContent = String(
      data.quality_meta.population_table_crosscheck_mismatches
    );
  }

  if (window.TRONDELAG_DATA) {
    init(window.TRONDELAG_DATA);
  } else {
    fetch("data/dashboard_data.json")
      .then((r) => r.json())
      .then(init)
      .catch((err) => {
        document.body.innerHTML = `<div style="padding:2rem;font-family:sans-serif;">Kunne ikke laste datasett: ${err}</div>`;
      });
  }
})();
