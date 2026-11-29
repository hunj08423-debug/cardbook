/* ============================================================================
   bible-journey / ambient-mods / sundial-sky.js
   ----------------------------------------------------------------------------
   거점 장 전용 고대 해시계·세차 보정 밤하늘 슬라이더 위젯 (<svg>)
   - <svg> 내부에는 <text>, <tspan> 요소를 단 1개도 생성하지 않음 (라벨 겹침 원천 차단).
   - 태양 궤적·수직 영침 그림자·달·별자리(묘성·삼성·북방 주극성) 기하학 도형만 렌더링.
   - 지명·시대·고도·그림자비·해설은 오직 하단 독립 슬롯(<div class="ambient-caption">)에만 출력.
   ============================================================================ */

const SVG_NS = "http://www.w3.org/2000/svg";

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

export class SundialSkyWidget {
  constructor(scene, skyDataset, options = {}) {
    this.scene = scene;
    this.skyDataset = skyDataset || {};
    this.stops = (scene && Array.isArray(scene.slider_stops) && scene.slider_stops.length)
      ? scene.slider_stops
      : [{ label_ko: "기준 관측", time_slot: scene?.default_time_slot || "dawn", caption_ko: scene?.caption_ko || "" }];
    this.stopIndex = Math.min(1, this.stops.length - 1);
    this.paused = false;
    this.onTimeSlotChange = options.onTimeSlotChange || null;

    this.root = document.createElement("div");
    this.root.className = "ambient-widget-card ambient-sky-widget";
    this._buildDom();
    this._renderGeometry();
    this._updateCaption();
  }

  _buildDom() {
    this.toolbar = document.createElement("div");
    this.toolbar.className = "ambient-widget-toolbar";

    const kicker = document.createElement("span");
    kicker.className = "ambient-widget-kicker";
    const isSundial = this.scene.mode === "diurnal_solar_arc" || this.scene.mode === "sundial_hours_sequence";
    kicker.textContent = isSundial ? "고대 부정시법 석조 해시계 탐색기" : "세차 보정 고대 밤하늘·박명 탐색기";
    this.toolbar.appendChild(kicker);

    const stepGroup = document.createElement("div");
    stepGroup.className = "ambient-mode-pills";
    this.stepBtns = this.stops.map((st, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ambient-pill-btn";
      btn.textContent = st.label_ko;
      btn.setAttribute("aria-pressed", String(idx === this.stopIndex));
      btn.addEventListener("click", () => this.setStopIndex(idx, true));
      stepGroup.appendChild(btn);
      return btn;
    });
    this.toolbar.appendChild(stepGroup);

    // SVG 내부에는 어떠한 <text> 요소도 넣지 않음
    this.svg = svgEl("svg", {
      class: "ambient-sky-svg",
      viewBox: "0 0 560 176",
      role: "img",
      "aria-label": "고대 해시계 및 밤하늘 천체 기하학 도해"
    });

    this.controlsRow = document.createElement("div");
    this.controlsRow.className = "ambient-sky-controls";

    this.slider = document.createElement("input");
    this.slider.type = "range";
    this.slider.className = "ambient-sky-slider";
    this.slider.min = "0";
    this.slider.max = String(Math.max(0, this.stops.length - 1));
    this.slider.step = "1";
    this.slider.value = String(this.stopIndex);
    this.slider.setAttribute("aria-label", "고대 시간대 슬라이더");
    this.slider.addEventListener("input", () => {
      this.setStopIndex(Number(this.slider.value), true);
    });
    this.controlsRow.appendChild(this.slider);

    // 하단 독립 캡션 슬롯
    this.captionEl = document.createElement("div");
    this.captionEl.className = "ambient-caption";

    this.root.appendChild(this.toolbar);
    this.root.appendChild(this.svg);
    this.root.appendChild(this.controlsRow);
    this.root.appendChild(this.captionEl);
  }

  setStopIndex(idx, notifyColorTemp = false) {
    this.stopIndex = Math.max(0, Math.min(this.stops.length - 1, idx));
    this.slider.value = String(this.stopIndex);
    this.stepBtns.forEach((b, i) => b.setAttribute("aria-pressed", String(i === this.stopIndex)));
    if (!this.paused) {
      this._renderGeometry();
    }
    this._updateCaption();

    if (notifyColorTemp && this.onTimeSlotChange) {
      const stop = this.stops[this.stopIndex];
      const temps = this.skyDataset.time_slot_color_temperatures || {};
      if (stop && stop.time_slot && temps[stop.time_slot]) {
        this.onTimeSlotChange(temps[stop.time_slot]);
      }
    }
  }

  _renderGeometry() {
    while (this.svg.firstChild) this.svg.removeChild(this.svg.firstChild);

    const stop = this.stops[this.stopIndex] || {};
    const isSundial = this.scene.mode === "diurnal_solar_arc" || this.scene.mode === "sundial_hours_sequence";
    const horizonY = 138;

    // 기준 지평선
    this.svg.appendChild(svgEl("line", {
      x1: 24, y1: horizonY, x2: 536, y2: horizonY,
      stroke: "currentColor", "stroke-opacity": "0.24", "stroke-width": "1"
    }));

    if (isSundial) {
      this._drawSundialGeometry(stop, horizonY);
    } else {
      this._drawNightSkyGeometry(stop, horizonY);
    }
  }

  _drawSundialGeometry(stop, horizonY) {
    // 태양 일주 아크 점선
    this.svg.appendChild(svgEl("path", {
      d: `M 86 ${horizonY} Q 280 18 474 ${horizonY}`,
      fill: "none",
      stroke: "currentColor",
      "stroke-opacity": "0.22",
      "stroke-width": "1.2",
      "stroke-dasharray": "4 5"
    }));

    // 태양 위치 보간 (제3시 좌측=0, 제6시 중앙=1, 제9시 우측=2)
    const t = this.stops.length > 1 ? this.stopIndex / (this.stops.length - 1) : 0.5;
    const sunX = 132 + t * 296;
    const altRatio = Math.max(0.1, Math.min(1, (stop.sun_alt_deg || 45) / 85));
    const sunY = horizonY - altRatio * 102;

    // 태양 광륜 + 원반
    this.svg.appendChild(svgEl("circle", {
      cx: sunX, cy: sunY, r: 15,
      fill: "currentColor", "fill-opacity": "0.09"
    }));
    this.svg.appendChild(svgEl("circle", {
      cx: sunX, cy: sunY, r: 6.5,
      fill: "currentColor", "fill-opacity": "0.68"
    }));

    // 수평 해시계 원반(투영 타원) + 수직 영침(gnomon) + 그림자 벡터
    const dialCx = 280;
    const dialCy = 138;
    this.svg.appendChild(svgEl("ellipse", {
      cx: dialCx, cy: dialCy, rx: 74, ry: 22,
      fill: "none", stroke: "currentColor", "stroke-opacity": "0.26", "stroke-width": "1.2"
    }));

    // 영침 기둥
    const gnomonHeight = 32;
    this.svg.appendChild(svgEl("line", {
      x1: dialCx, y1: dialCy, x2: dialCx, y2: dialCy - gnomonHeight,
      stroke: "currentColor", "stroke-opacity": "0.85", "stroke-width": "2.2", "stroke-linecap": "round"
    }));

    // 그림자 방위각(진북 0°=위쪽, 동 90°=우측, 서 270°=좌측) 및 배율 반영
    const azRad = ((stop.shadow_az_deg ?? 0) * Math.PI) / 180;
    const ratio = Math.min(2.4, stop.shadow_ratio ?? 1.0);
    const shDx = Math.sin(azRad) * ratio * 36;
    const shDy = -Math.cos(azRad) * ratio * 13;

    // 그림자 삼각면 + 그림자 선
    this.svg.appendChild(svgEl("polygon", {
      points: `${dialCx},${dialCy} ${dialCx},${dialCy - gnomonHeight} ${dialCx + shDx},${dialCy + shDy}`,
      fill: "currentColor", "fill-opacity": "0.10"
    }));
    this.svg.appendChild(svgEl("line", {
      x1: dialCx, y1: dialCy, x2: dialCx + shDx, y2: dialCy + shDy,
      stroke: "currentColor", "stroke-opacity": "0.75", "stroke-width": "2.6", "stroke-linecap": "round"
    }));
    this.svg.appendChild(svgEl("circle", {
      cx: dialCx + shDx, cy: dialCy + shDy, r: 3,
      fill: "currentColor", "fill-opacity": "0.75"
    }));
  }

  _drawNightSkyGeometry(stop, horizonY) {
    // 고대 산악·해안 능선 실루엣 (텍스트 제로)
    this.svg.appendChild(svgEl("path", {
      d: `M 24 ${horizonY} L 96 124 L 168 132 L 248 118 L 336 130 L 430 121 L 536 ${horizonY}`,
      fill: "none", stroke: "currentColor", "stroke-opacity": "0.32", "stroke-width": "1.4"
    }));

    const starVis = stop.star_visibility ?? 0.82;

    // 박명 수평선 여명 아치 (태양 고도가 -14° 이상일 때 부드러운 여명 반원 표시)
    const sunAlt = stop.sun_alt_deg ?? -18;
    if (sunAlt > -15) {
      const glowAlpha = Math.max(0.05, Math.min(0.24, (sunAlt + 16) / 48));
      this.svg.appendChild(svgEl("ellipse", {
        cx: 430, cy: horizonY, rx: 110, ry: 44,
        fill: "currentColor", "fill-opacity": glowAlpha.toFixed(3)
      }));
    }

    // 배경 육안 항성 분포 (결정론적 좌표)
    const bgStars = [
      [58, 42, 1.4], [92, 78, 1.1], [128, 34, 1.6], [164, 64, 1.2], [204, 28, 1.5],
      [246, 54, 1.1], [292, 32, 1.7], [338, 68, 1.2], [382, 38, 1.5], [424, 58, 1.3],
      [468, 30, 1.6], [502, 74, 1.2], [76, 102, 1.1], [492, 98, 1.3]
    ];
    for (const [sx, sy, sr] of bgStars) {
      this.svg.appendChild(svgEl("circle", {
        cx: sx, cy: sy, r: sr,
        fill: "currentColor", "fill-opacity": (0.28 * starVis).toFixed(3)
      }));
    }

    // 묘성(Pleiades, 밀집 성단) & 삼성(Orion 허리띠 삼태성) 기하 성좌
    const pleiadesAlt = stop.pleiades_alt_deg ?? (42 + this.stopIndex * 8);
    const py = Math.max(26, horizonY - (pleiadesAlt / 85) * 105);
    const px = 212 + this.stopIndex * 24;

    const pleiadesOffsets = [[0, 0, 2.3], [6, -3, 1.9], [-5, 3, 1.8], [9, 2, 1.6], [-8, -2, 1.6], [3, 5, 1.5]];
    for (const [dx, dy, r] of pleiadesOffsets) {
      this.svg.appendChild(svgEl("circle", {
        cx: px + dx, cy: py + dy, r,
        fill: "currentColor", "fill-opacity": Math.min(0.92, 0.45 + starVis * 0.48).toFixed(3)
      }));
    }

    const orionAlt = stop.orion_alt_deg ?? Math.max(12, pleiadesAlt - 18);
    const oy = Math.max(38, horizonY - (orionAlt / 85) * 102);
    const ox = px + 68;
    const beltPts = [[-10, 4], [0, 0], [10, -4]];
    this.svg.appendChild(svgEl("polyline", {
      points: beltPts.map(([dx, dy]) => `${ox + dx},${oy + dy}`).join(" "),
      fill: "none", stroke: "currentColor",
      "stroke-opacity": (0.34 * starVis).toFixed(3), "stroke-width": "1"
    }));
    for (const [dx, dy] of beltPts) {
      this.svg.appendChild(svgEl("circle", {
        cx: ox + dx, cy: oy + dy, r: 2.3,
        fill: "currentColor", "fill-opacity": Math.min(0.95, 0.48 + starVis * 0.48).toFixed(3)
      }));
    }

    // 시편 8편 달 모드가 있으면 초승~상현 눈썹달 기하 패스 렌더링
    if (this.scene.mode === "lunar_star_canopy") {
      const lAlt = stop.lunar_alt_deg ?? 46;
      const ly = Math.max(30, horizonY - (lAlt / 85) * 100);
      const lx = 138 + this.stopIndex * 52;
      this.svg.appendChild(svgEl("path", {
        d: `M ${lx} ${ly - 11} A 11 11 0 1 1 ${lx} ${ly + 11} A 8 11 0 1 0 ${lx} ${ly - 11} Z`,
        fill: "currentColor", "fill-opacity": "0.74"
      }));
    }

    // 욥기 38장 주극성 모드 시 북방 주극 회전 궤적 원호 및 북두 7성 점선
    if (this.scene.mode === "constellation_triad") {
      const poleX = 104, poleY = 68;
      this.svg.appendChild(svgEl("circle", {
        cx: poleX, cy: poleY, r: 2.4,
        fill: "currentColor", "fill-opacity": "0.8"
      }));
      this.svg.appendChild(svgEl("circle", {
        cx: poleX, cy: poleY, r: 28,
        fill: "none", stroke: "currentColor", "stroke-opacity": "0.18",
        "stroke-width": "1", "stroke-dasharray": "3 4"
      }));
      const rot = ((stop.ursa_rot_deg ?? 60) * Math.PI) / 180;
      const dipper = [[22, -6], [28, 2], [20, 10], [12, 6], [4, 11], [-4, 16], [-13, 19]];
      const rotated = dipper.map(([x, y]) => {
        const rx = poleX + x * Math.cos(rot) - y * Math.sin(rot);
        const ry = poleY + x * Math.sin(rot) + y * Math.cos(rot);
        return [rx, ry];
      });
      this.svg.appendChild(svgEl("polyline", {
        points: rotated.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" "),
        fill: "none", stroke: "currentColor", "stroke-opacity": "0.42", "stroke-width": "1.1"
      }));
      for (const [x, y] of rotated) {
        this.svg.appendChild(svgEl("circle", {
          cx: x.toFixed(1), cy: y.toFixed(1), r: 1.9,
          fill: "currentColor", "fill-opacity": "0.78"
        }));
      }
    }
  }

  _updateCaption() {
    const stop = this.stops[this.stopIndex] || {};
    const siteMeta = (this.skyDataset.reference_sites || {})[this.scene.site_ref] || {};
    this.captionEl.innerHTML = "";

    const meta = document.createElement("span");
    meta.className = "ambient-caption-meta";
    const metaParts = [
      siteMeta.name_ko || this.scene.site_ref,
      this.scene.epoch ? `세차 기준 ${this.scene.epoch}` : null,
      stop.label_ko || null
    ].filter(Boolean);
    meta.textContent = metaParts.join(" · ");

    const body = document.createElement("div");
    body.textContent = stop.caption_ko || this.scene.caption_ko || "";

    this.captionEl.appendChild(meta);
    this.captionEl.appendChild(body);
  }

  setPaused(paused) {
    this.paused = Boolean(paused);
  }

  destroy() {
    this.setPaused(true);
    this.root.remove();
  }
}
