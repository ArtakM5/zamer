/* Чертёж проёма: контур окантовки, световой проём внутри, размеры и молния. */
(function () {
  const SVG = "http://www.w3.org/2000/svg";

  const SHAPES = [
    { id: "rect", title: "Прямоугольник", short: "Прямоуг." },
    { id: "square", title: "Квадрат", short: "Квадрат" },
    { id: "trap-bottom", title: "Трапеция, низ шире", short: "Трапеция ↓" },
    { id: "trap-top", title: "Трапеция, верх шире", short: "Трапеция ↑" },
    { id: "trap-left", title: "Трапеция, левый прямой угол", short: "Трап. левая" },
    { id: "trap-right", title: "Трапеция, правый прямой угол", short: "Трап. правая" },
    { id: "slope-left", title: "Скос, слева выше", short: "Скос левый" },
    { id: "slope-right", title: "Скос, справа выше", short: "Скос правый" },
    { id: "triangle", title: "Треугольник", short: "Треуг." },
    { id: "triangle-right", title: "Прямоугольный треугольник", short: "Треуг. прям." },
    { id: "house", title: "Домик", short: "Домик" },
    { id: "arch", title: "Арка", short: "Арка" },
    { id: "half-arch-left", title: "Полуарка слева", short: "Полуарка Л" },
    { id: "half-arch-right", title: "Полуарка справа", short: "Полуарка П" },
    { id: "circle", title: "Круг", short: "Круг" },
    { id: "oval", title: "Овал", short: "Овал" },
    { id: "hex", title: "Шестиугольник", short: "Шестиуг." },
    { id: "octagon", title: "Восьмиугольник", short: "Восьмиуг." },
    { id: "parallelogram", title: "Параллелограмм", short: "Паралл." },
    { id: "rhombus", title: "Ромб", short: "Ромб" },
    { id: "l-shape", title: "Г-образный", short: "Г-образный" },
    { id: "u-shape", title: "П-образный", short: "П-образный" },
    { id: "door", title: "С дверным проёмом", short: "С дверью" },
    { id: "chamfer", title: "Срезанные углы", short: "Срезы" },
    { id: "transom", title: "С фрамугой", short: "Фрамуга" },
    { id: "custom", title: "Своя форма", short: "Своя" },
  ];

  function num(value) {
    const text = String(value ?? "").replace(/\s+/g, "").replace(",", ".");
    if (!text) return null;
    const parsed = Number(text);
    return Number.isFinite(parsed) ? parsed : null;
  }
  function real(dims, key) {
    const value = num(dims && dims[key]);
    return value != null && value > 0 ? value : null;
  }
  function spanAxis(opening, key) {
    const shape = opening && opening.shape;
    const widthKeys = {
      rect: ["bottom", "top"],
      "trap-bottom": ["bottom", "top"],
      "trap-top": ["bottom", "top"],
      "slope-left": ["bottom", "top"],
      "slope-right": ["bottom", "top"],
      "trap-left": ["bottom", "top"],
      "trap-right": ["bottom", "top"],
      triangle: ["bottom"],
      "triangle-right": ["bottom"],
      house: ["bottom"],
      arch: ["bottom"],
      "half-arch-left": ["bottom"],
      "half-arch-right": ["bottom"],
      oval: ["width"],
      parallelogram: ["bottom", "top"],
      "l-shape": ["outerW"],
      "u-shape": ["width"],
      door: ["width"],
      chamfer: ["width"],
      transom: ["width"],
    };
    const heightKeys = {
      rect: ["left", "right"],
      "trap-bottom": ["left", "right"],
      "trap-top": ["left", "right"],
      "slope-left": ["left", "right"],
      "slope-right": ["left", "right"],
      "trap-left": ["height"],
      "trap-right": ["height"],
      "triangle-right": ["height"],
      house: ["wallL", "wallR"],
      arch: ["wall"],
      "half-arch-left": ["wall"],
      "half-arch-right": ["wall"],
      oval: ["height"],
      parallelogram: ["height"],
      "l-shape": ["outerH"],
      "u-shape": ["height"],
      door: ["height"],
      chamfer: ["height"],
      transom: ["height"],
    };
    if ((shape === "square" || shape === "octagon") && key === "side") return "both";
    if (shape === "circle" && key === "diameter") return "both";
    if ((shape === "custom" || shape === "hex") && /^e\d+$/.test(key)) return "edge";
    if ((widthKeys[shape] || []).indexOf(key) >= 0) return "width";
    if ((heightKeys[shape] || []).indexOf(key) >= 0) return "height";
    return null;
  }
  function axisEdging(opening, key, axis) {
    if (axis === "width") return { before: opening.edgingLeft || "", after: opening.edgingRight || "" };
    if (axis === "height") return { before: opening.edgingBottom || "", after: opening.edgingTop || "" };
    if (axis === "both") {
      return {
        before: opening.edgingLeft || opening.edgingBottom || "",
        after: opening.edgingRight || opening.edgingTop || "",
      };
    }
    const row = (opening.edgeEdging && opening.edgeEdging[key]) || {};
    return { before: row.before || "", after: row.after || "" };
  }
  function setAxisEdging(opening, key, axis, before, after) {
    if (axis === "width") {
      opening.edgingLeft = before;
      opening.edgingRight = after;
      return;
    }
    if (axis === "height") {
      opening.edgingBottom = before;
      opening.edgingTop = after;
      return;
    }
    if (axis === "both") {
      opening.edgingLeft = before;
      opening.edgingRight = after;
      opening.edgingBottom = before;
      opening.edgingTop = after;
      return;
    }
    if (!opening.edgeEdging) opening.edgeEdging = {};
    opening.edgeEdging[key] = { before, after };
  }
  function formatSpan(before, size, after) {
    const left = String(before || "").trim();
    const right = String(after || "").trim();
    const middle = String(size || "").trim();
    if (!left && !right) return middle;
    return left + "+" + middle + "+" + right;
  }
  function parseSpan(text) {
    const raw = String(text || "").trim();
    if (!raw) return { empty: true, parts: 0, before: "", size: "", after: "" };
    const parts = raw.split("+").map((part) => part.trim());
    if (parts.length === 1) return { empty: false, parts: 1, before: "", size: parts[0], after: "" };
    if (parts.length === 2) return { empty: false, parts: 2, before: parts[0], size: parts[1], after: "" };
    return { empty: false, parts: parts.length, before: parts[0], size: parts[1], after: parts[2] };
  }
  function displayDim(opening, key) {
    const size = (opening.dims && opening.dims[key]) || "";
    const axis = spanAxis(opening, key);
    if (!axis || !String(size).trim()) return size;
    const pair = axisEdging(opening, key, axis);
    return formatSpan(pair.before, size, pair.after);
  }
  function finalDim(opening, key, suggest) {
    const size = String((opening.dims && opening.dims[key]) || "").trim() || String(suggest || "").trim();
    const axis = spanAxis(opening, key);
    if (!axis || !size) return size;
    const pair = axisEdging(opening, key, axis);
    return formatSpan(pair.before, size, pair.after);
  }
  function applySpan(opening, key, text) {
    ensureOpening(opening);
    const axis = spanAxis(opening, key);
    if (!axis) {
      opening.dims[key] = text;
      return;
    }
    const parsed = parseSpan(text);
    opening.dims[key] = parsed.size;
    if (parsed.empty || parsed.parts === 1) {
      setAxisEdging(opening, key, axis, "", "");
      return;
    }
    const current = axisEdging(opening, key, axis);
    const after = parsed.parts >= 3 ? parsed.after : current.after;
    setAxisEdging(opening, key, axis, parsed.before, after);
  }
  function drawVal(dims, key, fallback) {
    return real(dims, key) ?? fallback;
  }
  function boundsOf(points) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const point of points) {
      minX = Math.min(minX, point[0]);
      minY = Math.min(minY, point[1]);
      maxX = Math.max(maxX, point[0]);
      maxY = Math.max(maxY, point[1]);
    }
    return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
  }
  function shoe(points) {
    let sum = 0;
    for (let i = 0; i < points.length; i++) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      sum += a[0] * b[1] - b[0] * a[1];
    }
    return Math.abs(sum) / 2;
  }
  function dist(a, b) {
    return Math.hypot(a[0] - b[0], a[1] - b[1]);
  }
  function lowHigh(a, b) {
    return a[1] <= b[1] ? [a, b] : [b, a];
  }
  function centerZip(points) {
    const box = boundsOf(points);
    const x = (box.minX + box.maxX) / 2;
    return { id: "center", title: "По центру", from: [x, box.minY], to: [x, box.maxY] };
  }
  function sideZips(points, leftFrom, leftTo, rightFrom, rightTo) {
    const left = lowHigh(leftFrom, leftTo);
    const right = lowHigh(rightFrom, rightTo);
    return [
      { id: "left", title: "Слева", from: left[0], to: left[1] },
      { id: "right", title: "Справа", from: right[0], to: right[1] },
      centerZip(points),
    ];
  }
  function emptyMetrics() {
    return { areaCm2: null, widthCm: null, heightCm: null };
  }
  function metricsFrom(points, areaCm2) {
    const box = boundsOf(points);
    return { areaCm2, widthCm: box.width, heightCm: box.height };
  }
  function quadPoints(bottom, top, left, right) {
    const width = Math.max(bottom, top);
    const x0 = (width - bottom) / 2;
    const tx0 = (width - top) / 2;
    return [[x0, 0], [x0 + bottom, 0], [tx0 + top, right], [tx0, left]];
  }
  function quadEdges(keys) {
    return [
      { key: keys[0], title: keys[4] || "Низ", driver: true },
      { key: keys[1], title: keys[5] || "Справа", driver: true },
      { key: keys[2], title: keys[6] || "Верх", driver: true },
      { key: keys[3], title: keys[7] || "Слева", driver: true },
    ];
  }
  function resolvedQuad(dims, fallbackBottom, fallbackTop, fallbackLeft, fallbackRight) {
    const bottom = real(dims, "bottom");
    const top = real(dims, "top");
    const left = real(dims, "left");
    const right = real(dims, "right");
    const w1 = bottom ?? top;
    const w2 = top ?? bottom;
    const h1 = left ?? right;
    const h2 = right ?? left;
    const metrics = w1 && h1
      ? metricsFrom(quadPoints(w1, w2, h1, h2), shoe(quadPoints(w1, w2, h1, h2)))
      : emptyMetrics();
    const points = quadPoints(
      w1 ?? fallbackBottom,
      w2 ?? fallbackTop,
      h1 ?? fallbackLeft,
      h2 ?? fallbackRight
    );
    return { points, metrics };
  }
  function edgeList(points) {
    return points.map((_, index) => ({ key: "e" + index, title: "Грань " + (index + 1), driver: true }));
  }
  function edgeZips(points) {
    const zips = points.map((_, index) => {
      const pair = lowHigh(points[index], points[(index + 1) % points.length]);
      return { id: "e" + index, title: "Грань " + (index + 1), from: pair[0], to: pair[1] };
    });
    zips.push(centerZip(points));
    return zips;
  }
  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }
  function archPoints(width, wall, rise) {
    const r = rise / 2 + (width * width) / (8 * rise);
    const cx = width / 2;
    const cy = wall + rise - r;
    const points = [[0, 0], [width, 0], [width, wall]];
    const start = Math.atan2(wall - cy, width - cx);
    const end = Math.atan2(wall - cy, 0 - cx);
    for (let i = 1; i <= 18; i++) {
      const ang = start + (end - start) * (i / 18);
      points.push([cx + r * Math.cos(ang), cy + r * Math.sin(ang)]);
    }
    return points;
  }
  function segmentArea(width, rise) {
    if (!(width > 0) || !(rise > 0)) return 0;
    const r = rise / 2 + (width * width) / (8 * rise);
    const inside = Math.max(-1, Math.min(1, (r - rise) / r));
    return r * r * Math.acos(inside) - (r - rise) * Math.sqrt(Math.max(0, 2 * r * rise - rise * rise));
  }
  function defaultCustom() {
    return [
      { x: 18, y: 76 },
      { x: 82, y: 76 },
      { x: 82, y: 22 },
      { x: 18, y: 22 },
    ];
  }

  function ensureOpening(opening) {
    if (!opening.dims) opening.dims = {};
    if (!opening.shape) {
      opening.shape = "rect";
      if (opening.wBot || opening.wTop || opening.wMid || opening.hLeft || opening.hMid || opening.hRight) {
        opening.dims.bottom = opening.wBot || opening.wMid || opening.wTop || "";
        opening.dims.top = opening.wTop || "";
        opening.dims.left = opening.hLeft || opening.hMid || "";
        opening.dims.right = opening.hRight || "";
      }
    }
    if (!Array.isArray(opening.zippers)) {
      opening.zippers = [];
      if (opening.zip === "одна") opening.zippers.push({ edge: "left", height: "" });
      if (opening.zip === "две") {
        opening.zippers.push({ edge: "left", height: "" }, { edge: "right", height: "" });
      }
    }
    opening.zippers = opening.zippers.map((zip) => {
      const hadOffset = String(zip.offset || "").trim() !== "";
      const center = zip.center === false || zip.center === "нет" ? false : (zip.center === true || zip.center === "да" ? true : !hadOffset);
      return {
        count: zip.count || "1",
        gap: zip.gap || "",
        center,
        offsetLeft: zip.offsetLeft || (!center && zip.from !== "right" ? zip.offset || "" : ""),
        offsetRight: zip.offsetRight || (!center && zip.from === "right" ? zip.offset || "" : ""),
        height: zip.height || "",
      };
    });
    opening.edgingTop = String(opening.edgingTop || "").trim() ? opening.edgingTop : "5";
    opening.edgingBottom = String(opening.edgingBottom || "").trim() ? opening.edgingBottom : "5";
    opening.edgingLeft = String(opening.edgingLeft || "").trim() ? opening.edgingLeft : "5";
    opening.edgingRight = String(opening.edgingRight || "").trim() ? opening.edgingRight : "5";
    if (!opening.edgeEdging || typeof opening.edgeEdging !== "object") opening.edgeEdging = {};
    opening.skirtHeight = opening.skirtHeight || "";
    if (opening.weights == null) {
      const job = window.__zamerCurrent && window.__zamerCurrent();
      opening.weights = job && job.weights ? String(job.weights) : "";
    }
    if (!Array.isArray(opening.fasteners)) opening.fasteners = [];
    migrateFasteners(opening);
    if (!Array.isArray(opening.cutouts)) opening.cutouts = [];
    if (!Array.isArray(opening.rails)) opening.rails = [];
    if (opening.sketchNo == null) opening.sketchNo = "";
    if (!opening.rails.length && String(opening.rail || "").trim()) {
      opening.rails.push({ offset: "", width: "", height: String(opening.rail).trim(), fasten: "" });
    }
    opening.rails = opening.rails.map((rail) => {
      const chosen = ["eyelet", "strap", "none"].includes(rail.fasten)
        ? rail.fasten
        : [rail.fastenTop, rail.fastenSides, rail.fastenBottom].find((kind) => ["eyelet", "strap", "none"].includes(kind)) || "";
      return {
        offset: rail.offset || "",
        width: rail.width || "",
        height: rail.height || "",
        fasten: chosen,
      };
    });
    if (opening.kit !== "да" && opening.kit !== "нет") {
      const job = window.__zamerCurrent && window.__zamerCurrent();
      opening.kit = job && job.kit === "да" ? "да" : "нет";
      opening.beamSides = opening.kit === "да" && job && Array.isArray(job.beamSides) ? job.beamSides.slice() : [];
    }
    if (!Array.isArray(opening.beamSides)) opening.beamSides = [];
    if (opening.shape === "square" && opening.dims.side) {
      ["bottom", "top", "left", "right"].forEach((key) => {
        if (!opening.dims[key]) opening.dims[key] = opening.dims.side;
      });
    }
    if (opening.shape === "custom" && (!opening.custom || !opening.custom.points || opening.custom.points.length < 3)) {
      opening.custom = { points: defaultCustom() };
    }
    return opening;
  }

  function migrateFasteners(opening) {
    if (opening.fastenTop == null || opening.fastenSides == null || opening.fastenBottom == null) {
      const rows = opening.fasteners || [];
      const kindOf = (side) => {
        const row = rows.find((item) => item.side === side && item.kind);
        return row ? row.kind : "";
      };
      if (opening.fastenTop == null) {
        const kind = kindOf("top");
        opening.fastenTop = kind === "strap" ? "strap" : kind === "eyelet" ? "eyelet" : "";
      }
      if (opening.fastenSides == null) {
        const kind = kindOf("left") || kindOf("right");
        opening.fastenSides = kind === "strap" || kind === "none" || kind === "eyelet" ? kind : "";
      }
      if (opening.fastenBottom == null) {
        const kind = kindOf("bottom");
        opening.fastenBottom = kind === "strap" || kind === "none" || kind === "eyelet" ? kind : "";
      }
    }
    opening.fastenTop = opening.fastenTop === "strap" ? "strap" : opening.fastenTop === "eyelet" ? "eyelet" : "";
    opening.fastenSides = ["eyelet", "strap", "none"].includes(opening.fastenSides) ? opening.fastenSides : "";
    opening.fastenBottom = ["eyelet", "strap", "none"].includes(opening.fastenBottom) ? opening.fastenBottom : "";
  }

  function buildGeometry(opening) {
    ensureOpening(opening);
    const dims = opening.dims;
    const shape = opening.shape;
    if (shape === "rect" || shape === "trap-bottom" || shape === "trap-top" || shape === "slope-left" || shape === "slope-right") {
      const defaults = {
        rect: [160, 160, 200, 200],
        "trap-bottom": [180, 110, 160, 160],
        "trap-top": [110, 180, 160, 160],
        "slope-left": [160, 160, 200, 120],
        "slope-right": [160, 160, 120, 200],
      }[shape];
      const built = resolvedQuad(dims, defaults[0], defaults[1], defaults[2], defaults[3]);
      const titles = shape === "rect"
        ? ["Ширина", "Справа", "Верх", "Высота"]
        : ["Низ", "Справа", "Верх", "Слева"];
      return {
        points: built.points,
        edges: quadEdges(["bottom", "right", "top", "left", titles[0], titles[1], titles[2], titles[3]]),
        zipEdges: sideZips(built.points, built.points[0], built.points[3], built.points[1], built.points[2]),
        metrics: built.metrics,
        unit: 1,
      };
    }
    if (shape === "square") {
      const side = real(dims, "side") ?? real(dims, "bottom") ?? real(dims, "top") ?? real(dims, "left") ?? real(dims, "right");
      const size = side ?? 180;
      const points = [[0, 0], [size, 0], [size, size], [0, size]];
      return {
        points,
        edges: [
          { key: "bottom", title: "Низ", driver: true },
          { key: "right", title: "Справа", driver: true },
          { key: "top", title: "Верх", driver: true },
          { key: "left", title: "Слева", driver: true },
        ],
        zipEdges: sideZips(points, points[0], points[3], points[1], points[2]),
        metrics: side ? { areaCm2: side * side, widthCm: side, heightCm: side } : emptyMetrics(),
        unit: 1,
      };
    }
    if (shape === "trap-left" || shape === "trap-right") {
      const bottom = real(dims, "bottom");
      const top = real(dims, "top");
      const height = real(dims, "height");
      const b = bottom ?? (top ? top * 1.4 : 180);
      const t = top ?? (bottom ? bottom * 0.7 : 120);
      const h = height ?? 160;
      const points = shape === "trap-left"
        ? [[0, 0], [b, 0], [t, h], [0, h]]
        : [[0, 0], [b, 0], [b, h], [b - t, h]];
      let metrics = emptyMetrics();
      if (bottom && top && height) {
        const realPoints = shape === "trap-left"
          ? [[0, 0], [bottom, 0], [top, height], [0, height]]
          : [[0, 0], [bottom, 0], [bottom, height], [bottom - top, height]];
        metrics = metricsFrom(realPoints, shoe(realPoints));
      }
      return {
        points,
        edges: [
          { key: "bottom", title: "Низ", driver: true },
          { key: "slope", title: "Скос", driver: false },
          { key: "top", title: "Верх", driver: true },
          { key: "height", title: "Высота", driver: true },
        ],
        zipEdges: sideZips(points, points[0], points[3], points[1], points[2]),
        metrics,
        unit: 1,
      };
    }
    if (shape === "triangle" || shape === "triangle-right") {
      const bottom = real(dims, "bottom");
      const left = real(dims, "left");
      const right = real(dims, "right");
      const height = real(dims, "height");
      const b = bottom ?? 180;
      let points;
      let metrics = emptyMetrics();
      if (shape === "triangle-right") {
        const h = height ?? 160;
        points = [[0, 0], [b, 0], [0, h]];
        if (bottom && height) metrics = { areaCm2: bottom * height / 2, widthCm: bottom, heightCm: height };
        return {
          points,
          edges: [
            { key: "bottom", title: "Низ", driver: true },
            { key: "hyp", title: "Скос", driver: false },
            { key: "height", title: "Высота", driver: true },
          ],
          zipEdges: sideZips(points, points[0], points[2], points[1], points[2]),
          metrics,
          unit: 1,
        };
      }
      if (bottom && left && right) {
        const x = (left * left - right * right + bottom * bottom) / (2 * bottom);
        const h = Math.sqrt(Math.max(0, left * left - x * x));
        points = [[0, 0], [bottom, 0], [x, h]];
        metrics = { areaCm2: bottom * h / 2, widthCm: bottom, heightCm: h };
      } else if (bottom && height) {
        points = [[0, 0], [bottom, 0], [bottom / 2, height]];
        metrics = { areaCm2: bottom * height / 2, widthCm: bottom, heightCm: height };
      } else {
        points = [[0, 0], [b, 0], [b / 2, 160]];
      }
      return {
        points,
        edges: [
          { key: "bottom", title: "Низ", driver: true },
          { key: "right", title: "Правая", driver: true },
          { key: "left", title: "Левая", driver: true },
        ],
        zipEdges: sideZips(points, points[0], points[2], points[1], points[2]),
        metrics,
        unit: 1,
      };
    }
    if (shape === "house") {
      const width = real(dims, "bottom");
      const wallL = real(dims, "wallL");
      const wallR = real(dims, "wallR");
      const rise = real(dims, "rise");
      const w = width ?? 180;
      const hl = wallL ?? wallR ?? 140;
      const hr = wallR ?? wallL ?? 140;
      const up = rise ?? 60;
      const points = [[0, 0], [w, 0], [w, hr], [w / 2, Math.max(hl, hr) + up], [0, hl]];
      let metrics = emptyMetrics();
      if (width && (wallL || wallR) && rise) {
        const realL = wallL ?? wallR;
        const realR = wallR ?? wallL;
        const realPoints = [[0, 0], [width, 0], [width, realR], [width / 2, Math.max(realL, realR) + rise], [0, realL]];
        metrics = metricsFrom(realPoints, shoe(realPoints));
      }
      return {
        points,
        edges: [
          { key: "bottom", title: "Низ", driver: true },
          { key: "wallR", title: "Справа", driver: true },
          { key: "roofR", title: "Скат", driver: false },
          { key: "roofL", title: "Скат", driver: false },
          { key: "wallL", title: "Слева", driver: true },
        ],
        zipEdges: sideZips(points, points[0], points[4], points[1], points[2]),
        metrics,
        unit: 1,
        extra: [{ key: "rise", title: "Подъём", at: [w / 2, Math.max(hl, hr) + up] }],
      };
    }
    if (shape === "arch") {
      const width = real(dims, "bottom");
      const wall = real(dims, "wall");
      const rise = real(dims, "rise");
      const w = width ?? 160;
      const wallH = wall ?? 120;
      const up = rise ?? 50;
      const points = archPoints(w, wallH, Math.max(8, up));
      let metrics = emptyMetrics();
      if (width && wall) {
        const area = width * wall + (rise ? segmentArea(width, rise) : 0);
        metrics = { areaCm2: area, widthCm: width, heightCm: wall + (rise || 0) };
      }
      const wallIndex = 2;
      const leftIndex = points.length - 1;
      return {
        points,
        edges: [
          { key: "bottom", title: "Низ", driver: true, a: 0, b: 1 },
          { key: "wall", title: "Стена", driver: true, a: 1, b: wallIndex, echo: false },
          { key: "rise", title: "Подъём", driver: true, at: [w / 2, wallH + up] },
          { key: "wall", title: "Стена", driver: true, a: leftIndex, b: 0, echo: true },
        ],
        zipEdges: sideZips(points, points[0], points[leftIndex], points[1], points[wallIndex]),
        metrics,
        unit: 1,
      };
    }
    if (shape === "half-arch-left" || shape === "half-arch-right") {
      const width = real(dims, "bottom");
      const wall = real(dims, "wall");
      const rise = real(dims, "rise");
      const w = width ?? 160;
      const wallH = wall ?? 120;
      const up = rise ?? 70;
      const points = [[0, 0], [w, 0]];
      if (shape === "half-arch-left") {
        points.push([w, wallH]);
        for (let i = 1; i <= 14; i++) {
          const ang = (Math.PI / 2) * (i / 14);
          points.push([w * Math.cos(ang), wallH + up * Math.sin(ang)]);
        }
      } else {
        points.push([w, wallH + up]);
        for (let i = 1; i <= 14; i++) {
          const ang = Math.PI / 2 + (Math.PI / 2) * (i / 14);
          points.push([w + w * Math.cos(ang), wallH + up * Math.sin(ang)]);
        }
      }
      let metrics = emptyMetrics();
      if (width && wall) {
        const extra = rise ? Math.PI * width * rise / 4 : 0;
        metrics = { areaCm2: width * wall + extra, widthCm: width, heightCm: wall + (rise || 0) };
      }
      const tall = shape === "half-arch-left" ? points[points.length - 1] : points[2];
      const short = shape === "half-arch-left" ? points[2] : points[points.length - 1];
      return {
        points,
        edges: [
          { key: "bottom", title: "Низ", driver: true, a: 0, b: 1 },
          shape === "half-arch-left"
            ? { key: "wall", title: "Стена", driver: true, a: 1, b: 2 }
            : { key: "wall", title: "Стена", driver: true, a: points.length - 1, b: 0 },
          { key: "rise", title: "Подъём", driver: true, at: shape === "half-arch-left" ? [w * 0.45, wallH + up * 0.75] : [w * 0.55, wallH + up * 0.75] },
        ],
        zipEdges: sideZips(points, points[0], tall, points[1], short),
        metrics,
        unit: 1,
      };
    }
    if (shape === "circle") {
      const diameter = real(dims, "diameter");
      const d = diameter ?? 160;
      const r = d / 2;
      const points = [];
      for (let i = 0; i < 32; i++) {
        const ang = (Math.PI * 2 * i) / 32;
        points.push([r + r * Math.cos(ang), r + r * Math.sin(ang)]);
      }
      return {
        points,
        edges: [{ key: "diameter", title: "Диаметр", driver: true, at: [r, r] }],
        zipEdges: [
          { id: "left", title: "Слева", from: [r * 0.35, r * 0.2], to: [r * 0.35, r * 1.8] },
          { id: "right", title: "Справа", from: [r * 1.65, r * 0.2], to: [r * 1.65, r * 1.8] },
          { id: "center", title: "По центру", from: [r, 0], to: [r, d] },
        ],
        metrics: diameter ? { areaCm2: Math.PI * r * r, widthCm: diameter, heightCm: diameter } : emptyMetrics(),
        unit: 1,
      };
    }
    if (shape === "oval") {
      const width = real(dims, "width");
      const height = real(dims, "height");
      const w = width ?? 180;
      const h = height ?? 140;
      const points = [];
      for (let i = 0; i < 32; i++) {
        const ang = (Math.PI * 2 * i) / 32;
        points.push([w / 2 + (w / 2) * Math.cos(ang), h / 2 + (h / 2) * Math.sin(ang)]);
      }
      return {
        points,
        edges: [
          { key: "width", title: "Ширина", driver: true, at: [w / 2, 0] },
          { key: "height", title: "Высота", driver: true, at: [0, h / 2] },
        ],
        zipEdges: [
          { id: "left", title: "Слева", from: [w * 0.22, h * 0.15], to: [w * 0.22, h * 0.85] },
          { id: "right", title: "Справа", from: [w * 0.78, h * 0.15], to: [w * 0.78, h * 0.85] },
          { id: "center", title: "По центру", from: [w / 2, 0], to: [w / 2, h] },
        ],
        metrics: width && height ? { areaCm2: Math.PI * (width / 2) * (height / 2), widthCm: width, heightCm: height } : emptyMetrics(),
        unit: 1,
      };
    }
    if (shape === "hex") {
      const sides = [0, 1, 2, 3, 4, 5].map((index) => real(dims, "e" + index)).filter(Boolean);
      const side = sides.length ? sides.reduce((sum, value) => sum + value, 0) / sides.length : 70;
      const h = (Math.sqrt(3) / 2) * side;
      const points = [
        [side, 0],
        [side * 1.5, h],
        [side, h * 2],
        [0, h * 2],
        [-side * 0.5, h],
        [0, 0],
      ];
      const metrics = sides.length
        ? metricsFrom(points.map((point) => [point[0] * (side / (sides.length ? side : 1)), point[1]]), shoe(points))
        : emptyMetrics();
      if (sides.length) {
        metrics.areaCm2 = (3 * Math.sqrt(3) / 2) * side * side;
      }
      return {
        points,
        edges: edgeList(points),
        zipEdges: edgeZips(points),
        metrics,
        unit: 1,
      };
    }
    if (shape === "octagon") {
      const side = real(dims, "side");
      const s = side ?? 55;
      const cut = s / Math.SQRT2;
      const width = s + 2 * cut;
      const points = [
        [cut, 0], [cut + s, 0], [width, cut], [width, cut + s],
        [cut + s, width], [cut, width], [0, cut + s], [0, cut],
      ];
      return {
        points,
        edges: points.map((_, index) => ({ key: "side", title: "Сторона", driver: true, echo: index > 0 })),
        zipEdges: sideZips(points, points[7], points[6], points[2], points[3]),
        metrics: side ? { areaCm2: 2 * (1 + Math.SQRT2) * side * side, widthCm: width, heightCm: width } : emptyMetrics(),
        unit: 1,
      };
    }
    if (shape === "parallelogram") {
      const bottom = real(dims, "bottom");
      const height = real(dims, "height");
      const skew = real(dims, "skew") ?? 0;
      const b = bottom ?? 170;
      const h = height ?? 150;
      const shift = real(dims, "skew") ?? 40;
      const points = [[0, 0], [b, 0], [b + shift, h], [shift, h]];
      let metrics = emptyMetrics();
      if (bottom && height) {
        const realPoints = [[0, 0], [bottom, 0], [bottom + skew, height], [skew, height]];
        metrics = { areaCm2: bottom * height, widthCm: bottom + skew, heightCm: height };
        void realPoints;
      }
      return {
        points,
        edges: [
          { key: "bottom", title: "Низ", driver: true },
          { key: "side", title: "Бок", driver: false },
          { key: "top", title: "Верх", driver: false },
          { key: "height", title: "Высота", driver: true, at: [shift / 2, h / 2] },
        ],
        zipEdges: sideZips(points, points[0], points[3], points[1], points[2]),
        metrics,
        unit: 1,
        extra: [{ key: "skew", title: "Сдвиг", at: [shift / 2, h] }],
      };
    }
    if (shape === "rhombus") {
      const d1 = real(dims, "d1");
      const d2 = real(dims, "d2");
      const a = d1 ?? 160;
      const c = d2 ?? 180;
      const points = [[a / 2, 0], [a, c / 2], [a / 2, c], [0, c / 2]];
      return {
        points,
        edges: points.map((_, index) => ({ key: "e" + index, title: "Грань " + (index + 1), driver: false })),
        zipEdges: edgeZips(points),
        metrics: d1 && d2 ? { areaCm2: d1 * d2 / 2, widthCm: d1, heightCm: d2 } : emptyMetrics(),
        unit: 1,
        extra: [
          { key: "d1", title: "Диагональ", at: [a / 2, c * 0.62] },
          { key: "d2", title: "Диагональ", at: [a / 2, c * 0.4] },
        ],
      };
    }
    if (shape === "l-shape") {
      const outerW = real(dims, "outerW");
      const outerH = real(dims, "outerH");
      const cutW = real(dims, "cutW");
      const cutH = real(dims, "cutH");
      const W = outerW ?? 180;
      const H = outerH ?? 200;
      const cw = Math.min(cutW ?? 70, W - 10);
      const ch = Math.min(cutH ?? 80, H - 10);
      const points = [[0, 0], [W, 0], [W, H - ch], [W - cw, H - ch], [W - cw, H], [0, H]];
      let metrics = emptyMetrics();
      if (outerW && outerH && cutW && cutH && cutW < outerW && cutH < outerH) {
        metrics = { areaCm2: outerW * outerH - cutW * cutH, widthCm: outerW, heightCm: outerH };
      }
      return {
        points,
        edges: [
          { key: "outerW", title: "Ширина", driver: true },
          { key: "low", title: "Низ", driver: false },
          { key: "cutW", title: "Вырез", driver: true },
          { key: "cutH", title: "Вырез", driver: true },
          { key: "top", title: "Верх", driver: false },
          { key: "outerH", title: "Высота", driver: true },
        ],
        zipEdges: sideZips(points, points[0], points[5], points[1], points[2]),
        metrics,
        unit: 1,
      };
    }
    if (shape === "u-shape") {
      const width = real(dims, "width");
      const height = real(dims, "height");
      const gap = real(dims, "gap");
      const leg = real(dims, "leg");
      const W = width ?? 180;
      const H = height ?? 200;
      const G = Math.min(gap ?? 80, W - 20);
      const T = Math.min(leg ?? 40, Math.min(W, H) / 2);
      const S = (W - G) / 2;
      const points = [[0, 0], [S, 0], [S, H - T], [S + G, H - T], [S + G, 0], [W, 0], [W, H], [0, H]];
      let metrics = emptyMetrics();
      if (width && height && gap && leg && gap < width && leg < height) {
        metrics = { areaCm2: width * height - gap * (height - leg), widthCm: width, heightCm: height };
      }
      return {
        points,
        edges: [
          { key: "leg2", title: "Стойка", driver: false },
          { key: "inner", title: "Внутри", driver: false },
          { key: "gap", title: "Проём", driver: true, at: [W / 2, (H - T) * 0.72] },
          { key: "inner2", title: "Внутри", driver: false },
          { key: "leg3", title: "Стойка", driver: false },
          { key: "height", title: "Высота", driver: true },
          { key: "width", title: "Ширина", driver: true },
          { key: "left", title: "Слева", driver: false },
        ],
        zipEdges: sideZips(points, points[0], points[7], points[5], points[6]),
        metrics,
        unit: 1,
        extra: [{ key: "leg", title: "Верх", at: [W / 2, H - T / 2] }],
      };
    }
    if (shape === "door") {
      const width = real(dims, "width");
      const height = real(dims, "height");
      const doorW = real(dims, "doorW");
      const doorH = real(dims, "doorH");
      const W = width ?? 180;
      const H = height ?? 210;
      const dw = Math.min(doorW ?? 70, W - 16);
      const dh = Math.min(doorH ?? 180, H - 16);
      const x0 = (W - dw) / 2;
      const points = [[0, 0], [x0, 0], [x0, dh], [x0 + dw, dh], [x0 + dw, 0], [W, 0], [W, H], [0, H]];
      let metrics = emptyMetrics();
      if (width && height && doorW && doorH && doorW < width && doorH < height) {
        metrics = { areaCm2: width * height - doorW * doorH, widthCm: width, heightCm: height };
      }
      return {
        points,
        edges: [
          { key: "leftBot", title: "Низ", driver: false },
          { key: "doorH", title: "Дверь", driver: true },
          { key: "doorW", title: "Дверь", driver: true, at: [W / 2, dh * 0.8] },
          { key: "doorH2", title: "Дверь", driver: false },
          { key: "rightBot", title: "Низ", driver: false },
          { key: "height", title: "Высота", driver: true },
          { key: "width", title: "Ширина", driver: true },
          { key: "left", title: "Слева", driver: false },
        ],
        zipEdges: sideZips(points, points[0], points[7], points[5], points[6]),
        metrics,
        unit: 1,
      };
    }
    if (shape === "chamfer") {
      const width = real(dims, "width");
      const height = real(dims, "height");
      const cut = real(dims, "cut");
      const W = width ?? 180;
      const H = height ?? 200;
      const C = Math.min(cut ?? 30, Math.min(W, H) / 3);
      const points = [[C, 0], [W - C, 0], [W, C], [W, H - C], [W - C, H], [C, H], [0, H - C], [0, C]];
      let metrics = emptyMetrics();
      if (width && height) {
        const c = cut && cut * 2 < Math.min(width, height) ? cut : 0;
        metrics = { areaCm2: width * height - 2 * c * c, widthCm: width, heightCm: height };
      }
      return {
        points,
        edges: [
          { key: "bottom", title: "Низ", driver: false },
          { key: "cut", title: "Срез", driver: true },
          { key: "height", title: "Высота", driver: true },
          { key: "cut2", title: "Срез", driver: false },
          { key: "top", title: "Верх", driver: false },
          { key: "cut3", title: "Срез", driver: false },
          { key: "left", title: "Слева", driver: false },
          { key: "cut4", title: "Срез", driver: false },
        ],
        zipEdges: sideZips(points, points[7], points[6], points[2], points[3]),
        metrics,
        unit: 1,
        extra: [
          { key: "width", title: "Ширина", at: [W / 2, 0] },
        ],
      };
    }
    if (shape === "transom") {
      const width = real(dims, "width");
      const height = real(dims, "height");
      const transom = real(dims, "transom");
      const W = width ?? 160;
      const H = height ?? 210;
      const T = Math.min(transom ?? 40, H - 20);
      const points = [[0, 0], [W, 0], [W, H], [0, H]];
      return {
        points,
        edges: [
          { key: "width", title: "Ширина", driver: true },
          { key: "height", title: "Высота", driver: true },
          { key: "top", title: "Верх", driver: false },
          { key: "left", title: "Слева", driver: false },
        ],
        zipEdges: sideZips(points, points[0], points[3], points[1], points[2]),
        metrics: width && height ? { areaCm2: width * height, widthCm: width, heightCm: height } : emptyMetrics(),
        unit: 1,
        split: { y: H - T, key: "transom", title: "Фрамуга" },
      };
    }
    const customPoints = opening.custom && opening.custom.points && opening.custom.points.length >= 3
      ? opening.custom.points
      : defaultCustom();
    const points = customPoints.map((point) => [point.x, 100 - point.y]);
    const edges = edgeList(points);
    const drawLens = points.map((point, index) => dist(point, points[(index + 1) % points.length]));
    const ratios = [];
    edges.forEach((edge, index) => {
      const cm = real(dims, edge.key);
      if (cm && drawLens[index]) ratios.push(cm / drawLens[index]);
    });
    let metrics = emptyMetrics();
    let unit = 0;
    if (ratios.length) {
      unit = ratios.reduce((sum, value) => sum + value, 0) / ratios.length;
      const box = boundsOf(points);
      metrics = {
        areaCm2: shoe(points) * unit * unit,
        widthCm: box.width * unit,
        heightCm: box.height * unit,
      };
    }
    return { points, edges, zipEdges: edgeZips(points), metrics, unit, custom: true };
  }

  function shapeTitle(id) {
    const found = SHAPES.find((item) => item.id === id);
    return found ? found.title : "Проём";
  }

  function iconSvg(shape) {
    const opening = {
      shape,
      dims: {},
      zippers: [],
      custom: shape === "custom" ? { points: [{ x: 16, y: 72 }, { x: 78, y: 80 }, { x: 86, y: 28 }, { x: 40, y: 18 }, { x: 14, y: 36 }] } : null,
    };
    const geom = buildGeometry(opening);
    const box = boundsOf(geom.points);
    const width = box.width || 1;
    const height = box.height || 1;
    const scale = Math.min(62 / width, 34 / height);
    const ox = (72 - width * scale) / 2;
    const oy = (46 - height * scale) / 2 + height * scale;
    const d = geom.points.map((point, index) => {
      const x = ox + (point[0] - box.minX) * scale;
      const y = oy - (point[1] - box.minY) * scale;
      return (index ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1);
    }).join(" ") + " Z";
    return `<svg viewBox="0 0 72 46" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>`;
  }

  function projector(points, width, height, pads) {
    const padX = pads && pads.x != null ? pads.x : 80;
    const padY = pads && pads.y != null ? pads.y : 120;
    const box = boundsOf(points);
    const innerW = Math.max(40, width - padX * 2);
    const innerH = Math.max(40, height - padY * 2);
    const scale = Math.min(innerW / (box.width || 1), innerH / (box.height || 1));
    const ox = padX + (innerW - box.width * scale) / 2;
    const oy = padY + (innerH - box.height * scale) / 2 + box.height * scale;
    return {
      scale,
      toScreen(point) {
        return [ox + (point[0] - box.minX) * scale, oy - (point[1] - box.minY) * scale];
      },
    };
  }

  function svgEl(name, attrs) {
    const node = document.createElementNS(SVG, name);
    Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, value));
    return node;
  }

  function placeInput(layer, key, x, y, value, placeholder, label, extraClass) {
    let input = layer.querySelector(`[data-dim="${key}"]`);
    if (!input) {
      input = document.createElement("input");
      input.dataset.dim = key;
      input.autocomplete = "off";
      input.spellcheck = false;
      layer.appendChild(input);
    }
    input.inputMode = extraClass === "span" ? "text" : "decimal";
    input.className = extraClass ? "dim " + extraClass : "dim";
    input.setAttribute("aria-label", label);
    input.placeholder = placeholder;
    if (document.activeElement !== input) input.value = value || "";
    const stage = layer.parentElement;
    const maxX = stage.clientWidth - 8;
    const maxY = stage.clientHeight - 8;
    const box = visualBox(input);
    const halfX = Math.max(input.classList.contains("edge") ? 22 : 42, box.w / 2 + 4);
    const halfY = Math.max(20, box.h / 2 + 2);
    input.style.left = clamp(x, halfX, maxX - halfX) + "px";
    input.style.top = clamp(y, halfY, maxY - halfY) + "px";
    return input;
  }
  function labelAngle(a, b) {
    let deg = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
    if (deg > 90) deg -= 180;
    if (deg <= -90) deg += 180;
    if (Math.abs(Math.abs(deg) - 90) < 0.5) deg = -90;
    if (Math.abs(deg) < 0.5) deg = 0;
    return deg;
  }
  function visualBox(input) {
    const deg = parseFloat(input.dataset.angle || "0") * Math.PI / 180;
    const w = input.offsetWidth || 78;
    const h = input.offsetHeight || 36;
    return {
      w: Math.abs(w * Math.cos(deg)) + Math.abs(h * Math.sin(deg)),
      h: Math.abs(w * Math.sin(deg)) + Math.abs(h * Math.cos(deg)),
    };
  }
  function turnInput(input, angle) {
    const deg = angle || 0;
    input.dataset.angle = String(Math.round(deg * 10) / 10);
    input.classList.toggle("turned", Math.abs(deg) > 0.5);
    input.classList.toggle("along", Math.abs(deg) > 45);
    input.style.transform = "translate(-50%, -50%) rotate(" + deg + "deg)";
  }
  function reclampInput(input, x, y) {
    const stage = input.parentElement.parentElement;
    const maxX = stage.clientWidth - 8;
    const maxY = stage.clientHeight - 8;
    const box = visualBox(input);
    const halfX = Math.max(input.classList.contains("edge") ? 22 : 42, box.w / 2 + 4);
    const halfY = Math.max(20, box.h / 2 + 2);
    input.style.left = clamp(x, halfX, maxX - halfX) + "px";
    input.style.top = clamp(y, halfY, maxY - halfY) + "px";
  }
  function placeDim(layer, opening, key, x, y, suggest, title, angle, final) {
    const value = final ? finalDim(opening, key, suggest) : (opening.dims[key] || "");
    const input = placeInput(layer, key, x, y, value, suggest, title, final ? "span" : "size");
    if (final) {
      input.readOnly = true;
      input.style.width = Math.max(74, String(value || suggest || "").length * 8.4 + 10) + "px";
    }
    turnInput(input, angle || 0);
    reclampInput(input, x, y);
  }
  function edgingCm(opening, key) {
    const value = num(opening[key]);
    return value == null ? 5 : Math.max(0, value);
  }
  const MIN_EDGING_PX = 18;
  function edgeOffset(opening, a, b, box, unit, minUnits) {
    const mx = (a[0] + b[0]) / 2;
    const my = (a[1] + b[1]) / 2;
    const horizontal = Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1]);
    let cm = 5;
    if (horizontal) cm = my >= (box.minY + box.maxY) / 2 ? edgingCm(opening, "edgingTop") : edgingCm(opening, "edgingBottom");
    else cm = mx <= (box.minX + box.maxX) / 2 ? edgingCm(opening, "edgingLeft") : edgingCm(opening, "edgingRight");
    return Math.max(cm / (unit || 1), minUnits || 0);
  }
  function lineCross(a1, a2, b1, b2) {
    const d = (a1[0] - a2[0]) * (b1[1] - b2[1]) - (a1[1] - a2[1]) * (b1[0] - b2[0]);
    if (Math.abs(d) < 1e-6) return null;
    const t = ((a1[0] - b1[0]) * (b1[1] - b2[1]) - (a1[1] - b1[1]) * (b1[0] - b2[0])) / d;
    return [a1[0] + (a2[0] - a1[0]) * t, a1[1] + (a2[1] - a1[1]) * t];
  }
  function outerContour(points, opening, unit, minUnits) {
    const box = boundsOf(points);
    const lines = points.map((a, index) => {
      const b = points[(index + 1) % points.length];
      let nx = b[1] - a[1];
      let ny = a[0] - b[0];
      const len = Math.hypot(nx, ny) || 1;
      nx /= len;
      ny /= len;
      const mx = (a[0] + b[0]) / 2;
      const my = (a[1] + b[1]) / 2;
      const cx = (box.minX + box.maxX) / 2;
      const cy = (box.minY + box.maxY) / 2;
      if (nx * (mx - cx) + ny * (my - cy) < 0) {
        nx = -nx;
        ny = -ny;
      }
      const dist = edgeOffset(opening, a, b, box, unit, minUnits);
      return {
        a: [a[0] + nx * dist, a[1] + ny * dist],
        b: [b[0] + nx * dist, b[1] + ny * dist],
      };
    });
    return lines.map((line, index) => {
      const prev = lines[(index - 1 + lines.length) % lines.length];
      return lineCross(prev.a, prev.b, line.a, line.b) || line.a;
    });
  }
  function pathOf(points, map) {
    return points.map((point, index) => {
      const screen = map.toScreen(point);
      return (index ? "L" : "M") + screen[0].toFixed(1) + " " + screen[1].toFixed(1);
    }).join(" ") + " Z";
  }

  function paintStage(box, opening, view) {
    ensureOpening(opening);
    const stage = box.querySelector(".stage");
    if (!stage) return null;
    view = view || {};
    const board = boardOf(stage);
    const svg = view.svg || board.svg;
    const layer = view.layer || board.layer;
    if (!view.keep) {
      board.main.querySelectorAll(".stage-dims[data-dims]").forEach((node) => node.remove());
      stage.classList.toggle("has-cuts", opening.cutouts.length > 0);
      stage.classList.toggle("cuts-side", opening.cutouts.length > 0 && stage.clientWidth >= 700);
    }
    void stage.offsetWidth;
    const width = view.width || board.main.clientWidth || 340;
    const height = view.height || board.main.clientHeight || 520;
    if (width < 40) return null;
    if (!view.keep) {
      svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
      svg.replaceChildren();
    }
    const geom = buildGeometry(opening);
    const skirtCm = num(opening.skirtHeight);
    const box0 = boundsOf(geom.points);
    const unit = geom.unit || 1;
    const skirtUnits = skirtCm
      ? (geom.unit ? skirtCm / geom.unit : Math.max(10, box0.height * 0.14))
      : 0;
    const extras = [];
    let scale = view.map ? view.map.scale : projector(geom.points, width, height).scale;
    let outer = outerContour(geom.points, opening, unit, MIN_EDGING_PX / scale);
    let outerBox = boundsOf(outer);
    const fillExtras = () => {
      extras.length = 0;
      if (skirtUnits) extras.push([outerBox.minX, outerBox.minY - skirtUnits], [outerBox.maxX, outerBox.minY - skirtUnits]);
      if (hasWeight(opening)) {
        const drop = (skirtUnits || 0) + 8;
        extras.push([outerBox.minX, outerBox.minY - drop], [outerBox.maxX, outerBox.minY - drop]);
      }
      railCorners(opening, box0, unit).forEach((point) => extras.push(point));
    };
    fillExtras();
    let map = view.map || null;
    if (!map) {
      for (let pass = 0; pass < 3; pass++) {
        const fitted = projector(outer.concat(extras), width, height);
        outer = outerContour(geom.points, opening, unit, MIN_EDGING_PX / fitted.scale);
        outerBox = boundsOf(outer);
        fillExtras();
      }
      map = projector(outer.concat(extras), width, height);
      outer = outerContour(geom.points, opening, unit, MIN_EDGING_PX / map.scale);
      outerBox = boundsOf(outer);
      fillExtras();
      map = projector(outer.concat(extras), width, height);
    }
    const screen = geom.points.map((point) => map.toScreen(point));
    svg.appendChild(svgEl("path", { d: pathOf(outer, map), fill: "#e4c7a4", stroke: "#241c16", "stroke-width": "2.2", "stroke-linejoin": "round" }));
    svg.appendChild(svgEl("path", { d: pathOf(geom.points, map), fill: "#f7f1e8", stroke: "#241c16", "stroke-width": "1.8", "stroke-linejoin": "round" }));
    drawCutouts(svg, map, opening, box0, geom.unit);
    if (!view.skipCuts) paintCutViews(board.views, opening, box0, geom.unit);
    if (skirtUnits) drawSkirt(svg, map, outerBox, skirtUnits, opening.skirtHeight);
    const weightBottom = hasWeight(opening) ? drawWeight(svg, map, outerBox, skirtUnits) : null;

    const centroid = screen.reduce((acc, point) => [acc[0] + point[0] / screen.length, acc[1] + point[1] / screen.length], [0, 0]);
    const shapeMaxY = Math.max(...screen.map((point) => point[1]));
    const skirtEdge = skirtUnits ? map.toScreen([box0.minX, box0.minY - skirtUnits])[1] : shapeMaxY;
    const outerScreen = outer.map((point) => map.toScreen(point));
    const outerYs = outerScreen.map((point) => point[1]);
    const outerMinY = Math.min(...outerYs);
    const outerMaxY = Math.max(...outerYs);
    const skirtBottom = skirtUnits ? map.toScreen([outerBox.minX, outerBox.minY - skirtUnits])[1] : outerMaxY;
    const beamSides = beamSidesOf(opening);
    let bottomFloor = null;
    if (skirtUnits || weightBottom != null || beamSides.includes("bottom")) {
      bottomFloor = outerMaxY;
      if (skirtUnits) bottomFloor = Math.max(bottomFloor, skirtBottom);
      if (weightBottom != null) bottomFloor = Math.max(bottomFloor, weightBottom + 4);
      if (beamSides.includes("bottom")) {
        const base = weightBottom != null ? weightBottom : skirtBottom;
        bottomFloor = Math.max(bottomFloor, base + 16);
      }
    }
    const topCeiling = beamSides.includes("top") ? outerMinY - 14 : null;
    const used = new Set();
    const complete = geom.metrics.areaCm2 != null;

    function edgeEnds(edge, index) {
      if (edge.at) return null;
      const a = edge.a != null ? edge.a : index;
      const b = edge.b != null ? edge.b : (index + 1) % geom.points.length;
      return [screen[a], screen[b], geom.points[a], geom.points[b]];
    }

    geom.edges.forEach((edge, index) => {
      const ends = edgeEnds(edge, index);
      if (edge.echo) {
        const text = opening.dims[edge.key] || (complete && ends ? String(Math.round(dist(ends[2], ends[3]) * (geom.unit || 1))) : "");
        if (text && ends) {
          const label = svgEl("text", {
            x: String((ends[0][0] + ends[1][0]) / 2),
            y: String((ends[0][1] + ends[1][1]) / 2 - 8),
            fill: "#6d6258",
            "font-size": "13",
            "text-anchor": "middle",
          });
          label.textContent = text;
          const echoAngle = labelAngle(ends[0], ends[1]);
          const cx = (ends[0][0] + ends[1][0]) / 2;
          const cy = (ends[0][1] + ends[1][1]) / 2 - 8;
          label.setAttribute("transform", "rotate(" + echoAngle + " " + cx + " " + cy + ")");
          svg.appendChild(label);
        }
        return;
      }
      let anchor;
      if (edge.at) {
        anchor = map.toScreen(edge.at);
      } else {
        const ia = edge.a != null ? edge.a : index;
        const ib = edge.b != null ? edge.b : (index + 1) % geom.points.length;
        const a = outerScreen[ia] || ends[0];
        const b = outerScreen[ib] || ends[1];
        const fromA = ends ? ends[0] : a;
        const fromB = ends ? ends[1] : b;
        const mx = (a[0] + b[0]) / 2;
        const my = (a[1] + b[1]) / 2;
        let nx = b[1] - a[1];
        let ny = a[0] - b[0];
        const len = Math.hypot(nx, ny) || 1;
        nx /= len;
        ny /= len;
        if (nx * (mx - centroid[0]) + ny * (my - centroid[1]) < 0) {
          nx = -nx;
          ny = -ny;
        }
        const horizontal = Math.abs(a[1] - b[1]) < 8;
        let distLine = horizontal ? 12 : 28;
        let labelGap = String(edge.key).indexOf("roof") === 0 ? 28 : (horizontal ? 20 : 22);
        if (horizontal && my > centroid[1] && bottomFloor != null && my + distLine + labelGap < bottomFloor + 26) {
          distLine = Math.max(distLine, bottomFloor + 8 - my);
          labelGap = 22;
        }
        if (horizontal && my < centroid[1] && topCeiling != null && my - distLine - labelGap > topCeiling - 26) {
          distLine = Math.max(distLine, my - (topCeiling - 8));
          labelGap = 22;
        }
        const a2 = [a[0] + nx * distLine, a[1] + ny * distLine];
        const b2 = [b[0] + nx * distLine, b[1] + ny * distLine];
        if (!view.final) {
          svg.appendChild(svgEl("line", { x1: fromA[0], y1: fromA[1], x2: a2[0], y2: a2[1], stroke: "#b7aa9b", "stroke-width": "1" }));
          svg.appendChild(svgEl("line", { x1: fromB[0], y1: fromB[1], x2: b2[0], y2: b2[1], stroke: "#b7aa9b", "stroke-width": "1" }));
          svg.appendChild(svgEl("line", { x1: a2[0], y1: a2[1], x2: b2[0], y2: b2[1], stroke: "#8a8178", "stroke-width": "1" }));
        }
        anchor = [(a2[0] + b2[0]) / 2 + nx * labelGap, (a2[1] + b2[1]) / 2 + ny * labelGap];
      }
      let suggest = edge.title;
      if (complete && ends) {
        const length = dist(ends[2], ends[3]) * (geom.unit || 1);
        if (length > 0) suggest = String(Math.round(length * 10) / 10).replace(".", ",");
      }
      const key = edge.key + (edge.echo ? "-echo" : "");
      if (used.has(edge.key)) return;
      used.add(edge.key);
      const angle = ends ? labelAngle(ends[0], ends[1]) : 0;
      placeDim(layer, opening, edge.key, anchor[0], anchor[1], suggest, edge.title, angle, view.final);
      void key;
    });

    (geom.extra || []).forEach((item, index) => {
      const anchor = map.toScreen(item.at);
      const shift = index * 36;
      placeDim(layer, opening, item.key, anchor[0], anchor[1] + shift, item.title, item.title, 0, view.final);
    });

    if (geom.split) {
      const left = map.toScreen([geom.points[0][0], geom.split.y]);
      const right = map.toScreen([geom.points[1][0], geom.split.y]);
      svg.appendChild(svgEl("line", { x1: left[0], y1: left[1], x2: right[0], y2: right[1], stroke: "#241c16", "stroke-width": "1.6", "stroke-dasharray": "6 4" }));
      placeInput(layer, geom.split.key, (left[0] + right[0]) / 2, left[1] - 28, opening.dims[geom.split.key], geom.split.title, geom.split.title);
    }

    const xs = outerScreen.map((point) => point[0]);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = outerMinY;
    const maxY = outerMaxY;
    const midX = (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;
    drawFasteners(svg, map, opening, geom.points, outer, geom.unit);
    drawRails(svg, map, opening, box0, geom.unit);
    drawBeam(svg, map, geom.points, outer, beamSides, skirtUnits ? skirtBottom : null, weightBottom);
    drawZippers(svg, map, opening, geom.points, geom.unit);

    if (geom.custom && !view.final) {
      screen.forEach((point, index) => {
        const handle = svgEl("circle", {
          cx: String(point[0]),
          cy: String(point[1]),
          r: "11",
          fill: "#8d3c22",
          stroke: "#fff",
          "stroke-width": "2",
          class: "handle",
          "data-point": String(index),
        });
        svg.appendChild(handle);
      });
    }

    separateInputs(layer, stage);
    const skirtTopScreen = skirtUnits ? map.toScreen([outerBox.minX, outerBox.minY])[1] : 0;
    if (!view.final) flankSizes(layer, opening, used, skirtTopScreen, skirtUnits ? skirtEdge : 0);
    [...layer.querySelectorAll("[data-dim]")].forEach((input) => {
      const key = input.dataset.dim;
      const keep = used.has(key) || (geom.extra || []).some((item) => item.key === key) || (geom.split && geom.split.key === key);
      if (!keep) input.remove();
    });
    return { outer, outerBox, map, geom, box0, unit };
  }

  function placeEdging(layer, dimKey, edgingKey, x, y, opening, label, angle) {
    const input = placeInput(layer, dimKey, x, y, opening[edgingKey], "5", label, "edge");
    turnInput(input, angle || 0);
    reclampInput(input, x, y);
    input.dataset.edging = edgingKey;
    return input;
  }

  /* У этих форм окантовка подписана один раз по ширине и высоте, иначе поля закрывают друг друга. */
  const MANY_SIDES = ["l-shape", "u-shape", "door", "chamfer", "rhombus", "hex"];

  function flankSizes(layer, opening, used, skirtTop, skirtBottom) {
    const gap = 6;
    let leftPlaced = false;
    let rightPlaced = false;
    let topPlaced = false;
    let bottomPlaced = false;
    [...layer.querySelectorAll(".dim.size")].forEach((input) => {
      const key = input.dataset.dim;
      if (MANY_SIDES.includes(opening.shape) && !["width", "height"].includes(spanAxis(opening, key))) return;
      const angle = parseFloat(input.dataset.angle || "0");
      const rad = angle * Math.PI / 180;
      const ux = Math.cos(rad);
      const uy = Math.sin(rad);
      const x = parseFloat(input.style.left);
      const y = parseFloat(input.style.top);
      const shift = (input.offsetWidth + 48) / 2 + gap;
      if (Math.abs(angle) <= 45) {
        const leftKey = leftPlaced ? "edgingLeft__" + key : "edgingLeft";
        const rightKey = rightPlaced ? "edgingRight__" + key : "edgingRight";
        placeEdging(layer, leftKey, "edgingLeft", x - ux * shift, y - uy * shift, opening, "Окантовка слева, см", angle);
        placeEdging(layer, rightKey, "edgingRight", x + ux * shift, y + uy * shift, opening, "Окантовка справа, см", angle);
        used.add(leftKey);
        used.add(rightKey);
        leftPlaced = true;
        rightPlaced = true;
        return;
      }
      const topKey = topPlaced ? "edgingTop__" + key : "edgingTop";
      const bottomKey = bottomPlaced ? "edgingBottom__" + key : "edgingBottom";
      let bottomX = x - ux * shift;
      let bottomY = y - uy * shift;
      if (skirtBottom && bottomY + 24 > skirtTop - 4) bottomY = skirtBottom + 30;
      placeEdging(layer, topKey, "edgingTop", x + ux * shift, y + uy * shift, opening, "Окантовка сверху, см", angle);
      placeEdging(layer, bottomKey, "edgingBottom", bottomX, bottomY, opening, "Окантовка снизу, см", angle);
      used.add(topKey);
      used.add(bottomKey);
      topPlaced = true;
      bottomPlaced = true;
    });
    if (!leftPlaced) {
      placeEdging(layer, "edgingLeft", "edgingLeft", 36, stageMid(layer, "y"), opening, "Окантовка слева, см");
      used.add("edgingLeft");
    }
    if (!rightPlaced) {
      placeEdging(layer, "edgingRight", "edgingRight", layer.parentElement.clientWidth - 36, stageMid(layer, "y"), opening, "Окантовка справа, см");
      used.add("edgingRight");
    }
    if (!topPlaced) {
      placeEdging(layer, "edgingTop", "edgingTop", stageMid(layer, "x"), 28, opening, "Окантовка сверху, см");
      used.add("edgingTop");
    }
    if (!bottomPlaced) {
      placeEdging(layer, "edgingBottom", "edgingBottom", stageMid(layer, "x"), layer.parentElement.clientHeight - 28, opening, "Окантовка снизу, см");
      used.add("edgingBottom");
    }
  }

  function stageMid(layer, axis) {
    return axis === "x" ? layer.parentElement.clientWidth / 2 : layer.parentElement.clientHeight / 2;
  }

  function separateInputs(layer, stage) {
    const inputs = [...layer.querySelectorAll(".dim")];
    for (let pass = 0; pass < 10; pass++) {
      for (let i = 0; i < inputs.length; i++) {
        for (let j = i + 1; j < inputs.length; j++) {
          const a = inputs[i];
          const b = inputs[j];
          const ax = parseFloat(a.style.left);
          const ay = parseFloat(a.style.top);
          const bx = parseFloat(b.style.left);
          const by = parseFloat(b.style.top);
          const dx = bx - ax;
          const dy = by - ay;
          const boxA = visualBox(a);
          const boxB = visualBox(b);
          const aw = boxA.w;
          const ah = boxA.h;
          const bw = boxB.w;
          const bh = boxB.h;
          const minX = (aw + bw) / 2 + 6;
          const minY = (ah + bh) / 2 + 4;
          if (Math.abs(dx) < minX && Math.abs(dy) < minY) {
            if (Math.abs(dx) <= Math.abs(dy) || Math.abs(dy) < 8) {
              const push = (minX - Math.abs(dx)) * (dx >= 0 ? 1 : -1);
              b.style.left = clamp(bx + push, 42, stage.clientWidth - 42) + "px";
            } else {
              const push = (minY - Math.abs(dy)) * (dy >= 0 ? 1 : -1);
              b.style.top = clamp(by + push, 20, stage.clientHeight - 20) + "px";
            }
          }
        }
      }
    }
  }

  function sideSegment(box, side, skirtUnits) {
    if (side === "top") return [[box.minX, box.maxY], [box.maxX, box.maxY]];
    if (side === "bottom") {
      const y = box.minY - (skirtUnits || 0);
      return [[box.minX, y], [box.maxX, y]];
    }
    if (side === "left") return [[box.minX, box.minY], [box.minX, box.maxY]];
    return [[box.maxX, box.minY], [box.maxX, box.maxY]];
  }

  function drawMark(svg, x, y, kind, angle) {
    if (kind === "eyelet") {
      svg.appendChild(svgEl("circle", {
        cx: String(x), cy: String(y), r: "4.5",
        fill: "#fff", stroke: "#1f4e79", "stroke-width": "1.8",
      }));
      return;
    }
    if (kind === "strap") {
      const dx = Math.cos(angle) * 6;
      const dy = Math.sin(angle) * 6;
      svg.appendChild(svgEl("line", {
        x1: String(x - dx), y1: String(y - dy), x2: String(x + dx), y2: String(y + dy),
        stroke: "#1f4e79", "stroke-width": "2.4", "stroke-linecap": "round",
      }));
      return;
    }
    const s = 4.5;
    svg.appendChild(svgEl("line", { x1: String(x - s), y1: String(y - s), x2: String(x + s), y2: String(y + s), stroke: "#8d3c22", "stroke-width": "1.8" }));
    svg.appendChild(svgEl("line", { x1: String(x - s), y1: String(y + s), x2: String(x + s), y2: String(y - s), stroke: "#8d3c22", "stroke-width": "1.8" }));
  }

  function edgeSide(a, b, center) {
    const mx = (a[0] + b[0]) / 2;
    const my = (a[1] + b[1]) / 2;
    let nx = b[1] - a[1];
    let ny = a[0] - b[0];
    const len = Math.hypot(nx, ny) || 1;
    nx /= len;
    ny /= len;
    if (nx * (mx - center[0]) + ny * (my - center[1]) < 0) {
      nx = -nx;
      ny = -ny;
    }
    if (Math.abs(nx) > Math.abs(ny)) return nx < 0 ? "left" : "right";
    return ny > 0 ? "top" : "bottom";
  }

  function drawAlong(svg, map, segments, kind, unit) {
    const pieces = segments.map((segment) => {
      const a = map.toScreen(segment[0]);
      const b = map.toScreen(segment[1]);
      return { a, b, len: dist(segment[0], segment[1]), angle: Math.atan2(b[1] - a[1], b[0] - a[0]) };
    }).filter((piece) => piece.len > 0);
    const total = pieces.reduce((sum, piece) => sum + piece.len, 0);
    if (!total) return;
    const lengthCm = total * (unit || 1);
    const count = Math.max(2, Math.round((lengthCm || 120) / 30));
    for (let i = 0; i < count; i++) {
      let walk = ((i + 1) / (count + 1)) * total;
      let piece = pieces[pieces.length - 1];
      for (let p = 0; p < pieces.length; p++) {
        if (walk <= pieces[p].len || p === pieces.length - 1) {
          piece = pieces[p];
          break;
        }
        walk -= pieces[p].len;
      }
      const t = Math.max(0, Math.min(1, walk / piece.len));
      drawMark(svg, piece.a[0] + (piece.b[0] - piece.a[0]) * t, piece.a[1] + (piece.b[1] - piece.a[1]) * t, kind, piece.angle);
    }
  }

  function beamSidesOf(opening) {
    if (opening && opening.kit === "да" && Array.isArray(opening.beamSides)) return opening.beamSides;
    const job = window.__zamerCurrent && window.__zamerCurrent();
    if (opening && opening.kit == null && job && job.kit === "да" && Array.isArray(job.beamSides)) return job.beamSides;
    return [];
  }

  function hasWeight(opening) {
    const text = String(opening && opening.weights || "").trim().toLowerCase();
    return Boolean(text) && text !== "нет" && text !== "0";
  }

  function drawWeight(svg, map, box, skirtUnits) {
    const yModel = box.minY - (skirtUnits || 0);
    const left = map.toScreen([box.minX, yModel]);
    const right = map.toScreen([box.maxX, yModel]);
    const y = Math.max(left[1], right[1]) + 12;
    svg.appendChild(svgEl("line", {
      x1: String(left[0]),
      y1: String(y),
      x2: String(right[0]),
      y2: String(y),
      stroke: "#241c16",
      "stroke-width": "7",
      "stroke-linecap": "butt",
    }));
    return y;
  }

  function drawBeam(svg, map, points, outer, sides, skirtBottom, weightBottom) {
    if (!sides.length || outer.length !== points.length) return;
    const box = boundsOf(points);
    const center = [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2];
    points.forEach((a, index) => {
      const b = points[(index + 1) % points.length];
      const side = edgeSide(a, b, center);
      if (!sides.includes(side)) return;
      const sa = map.toScreen(outer[index]);
      const sb = map.toScreen(outer[(index + 1) % outer.length]);
      let nx = sb[1] - sa[1];
      let ny = sa[0] - sb[0];
      const len = Math.hypot(nx, ny) || 1;
      nx /= len;
      ny /= len;
      const mx = (sa[0] + sb[0]) / 2;
      const my = (sa[1] + sb[1]) / 2;
      const mid = map.toScreen(center);
      if (nx * (mx - mid[0]) + ny * (my - mid[1]) < 0) {
        nx = -nx;
        ny = -ny;
      }
      let x1 = sa[0] + nx * 10;
      let y1 = sa[1] + ny * 10;
      let x2 = sb[0] + nx * 10;
      let y2 = sb[1] + ny * 10;
      if (side === "bottom" && (skirtBottom != null || weightBottom != null)) {
        const lowest = Math.max(y1, y2);
        const floor = (weightBottom != null ? weightBottom : skirtBottom) + 12;
        if (lowest < floor) {
          const shift = floor - lowest;
          y1 += shift;
          y2 += shift;
        }
      }
      svg.appendChild(svgEl("line", {
        x1: String(x1),
        y1: String(y1),
        x2: String(x2),
        y2: String(y2),
        stroke: "#6b4a2b",
        "stroke-width": "2.4",
        "stroke-dasharray": "7 5",
        "stroke-linecap": "round",
      }));
    });
  }

  function verticalSpan(points, x) {
    const hits = [];
    points.forEach((a, index) => {
      const b = points[(index + 1) % points.length];
      if ((a[0] - x) * (b[0] - x) > 0) return;
      if (Math.abs(a[0] - b[0]) < 1e-6) {
        if (Math.abs(a[0] - x) < 1e-6) hits.push(a[1], b[1]);
        return;
      }
      const t = (x - a[0]) / (b[0] - a[0]);
      if (t < -1e-6 || t > 1 + 1e-6) return;
      hits.push(a[1] + (b[1] - a[1]) * t);
    });
    if (hits.length < 2) return null;
    hits.sort((left, right) => left - right);
    return [hits[0], hits[hits.length - 1]];
  }

  function drawZipLine(svg, from, to) {
    const steps = Math.max(5, Math.round(dist(from, to) / 9));
    let d = "";
    const dx = (to[0] - from[0]) / steps;
    const dy = (to[1] - from[1]) / steps;
    const nx = -dy;
    const ny = dx;
    const nlen = Math.hypot(nx, ny) || 1;
    for (let i = 0; i <= steps; i++) {
      const sign = i % 2 ? 1 : -1;
      const x = from[0] + dx * i + (nx / nlen) * 4 * sign;
      const y = from[1] + dy * i + (ny / nlen) * 4 * sign;
      d += (i ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1);
    }
    svg.appendChild(svgEl("path", { d, fill: "none", stroke: "#8d3c22", "stroke-width": "2.4", "stroke-linejoin": "round" }));
  }

  function zipCount(zip) {
    return Math.max(1, Math.round(num(zip.count) || 1));
  }

  function zipCentered(zip) {
    return zip.center !== false && zip.center !== "нет";
  }

  function zipPositions(zip, widthCm) {
    const count = zipCount(zip);
    const gap = num(zip.gap);
    const left = num(zip.offsetLeft);
    const right = num(zip.offsetRight);
    const xs = [];
    if (zipCentered(zip)) {
      if (count === 1) xs.push(widthCm / 2);
      else if (gap != null) {
        const start = (widthCm - (count - 1) * gap) / 2;
        for (let i = 0; i < count; i++) xs.push(start + i * gap);
      } else {
        for (let i = 0; i < count; i++) xs.push(widthCm * (i + 1) / (count + 1));
      }
      return xs;
    }
    if (count === 1) {
      if (left != null) xs.push(left);
      else if (right != null) xs.push(widthCm - right);
      else xs.push(widthCm / 2);
      return xs;
    }
    if (left != null && right != null) {
      const start = left;
      const step = (widthCm - left - right) / (count - 1);
      for (let i = 0; i < count; i++) xs.push(start + i * step);
      return xs;
    }
    const step = gap;
    const start = left != null ? left : (right != null && step != null ? widthCm - right - (count - 1) * step : null);
    if (start == null || step == null) return xs;
    for (let i = 0; i < count; i++) xs.push(start + i * step);
    return xs;
  }

  function zipCm(value) {
    const rounded = Math.round(value * 10) / 10;
    return String(rounded).replace(".", ",");
  }

  function drawDimArrow(svg, x, y, dx, dy) {
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const px = -uy;
    const py = ux;
    const size = 7;
    const wing = 2.5;
    const points = [
      [x, y],
      [x - ux * size + px * wing, y - uy * size + py * wing],
      [x - ux * size - px * wing, y - uy * size - py * wing],
    ].map((point) => point[0].toFixed(1) + "," + point[1].toFixed(1)).join(" ");
    svg.appendChild(svgEl("polygon", { points, fill: "#6b4a2b" }));
  }

  function drawDimLabel(svg, x, y, text, angle) {
    const label = svgEl("text", {
      x: String(x),
      y: String(y),
      fill: "#6b4a2b",
      "font-size": "12",
      "text-anchor": "middle",
      "dominant-baseline": "middle",
      "paint-order": "stroke",
      stroke: "#fffdf9",
      "stroke-width": "3",
    });
    if (angle) label.setAttribute("transform", "rotate(" + angle + " " + x + " " + y + ")");
    label.textContent = text;
    svg.appendChild(label);
  }

  function drawInnerDim(svg, a, b, text, shift, labelT) {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const nx = -uy;
    const ny = ux;
    const gap = shift == null ? 0 : shift;
    const a2 = [a[0] + nx * gap, a[1] + ny * gap];
    const b2 = [b[0] + nx * gap, b[1] + ny * gap];
    if (gap) {
      const over = gap > 0 ? 4 : -4;
      svg.appendChild(svgEl("line", {
        x1: String(a[0] + nx * 3), y1: String(a[1] + ny * 3),
        x2: String(a2[0] + nx * over), y2: String(a2[1] + ny * over),
        stroke: "#8a8178", "stroke-width": "1",
      }));
      svg.appendChild(svgEl("line", {
        x1: String(b[0] + nx * 3), y1: String(b[1] + ny * 3),
        x2: String(b2[0] + nx * over), y2: String(b2[1] + ny * over),
        stroke: "#8a8178", "stroke-width": "1",
      }));
    }
    const narrow = len < 46;
    const pad = narrow ? 12 : 0;
    const a3 = [a2[0] - ux * pad, a2[1] - uy * pad];
    const b3 = [b2[0] + ux * pad, b2[1] + uy * pad];
    svg.appendChild(svgEl("line", {
      x1: String(a3[0]), y1: String(a3[1]), x2: String(b3[0]), y2: String(b3[1]),
      stroke: "#6b4a2b", "stroke-width": "1.2",
    }));
    drawDimArrow(svg, a2[0], a2[1], -ux, -uy);
    drawDimArrow(svg, b2[0], b2[1], ux, uy);
    const vertical = Math.abs(dy) > Math.abs(dx);
    const labelShift = narrow ? 12 : 9;
    const side = gap < 0 ? -1 : 1;
    const t = labelT == null ? 0.5 : labelT;
    drawDimLabel(
      svg,
      a2[0] + (b2[0] - a2[0]) * t + nx * labelShift * side,
      a2[1] + (b2[1] - a2[1]) * t + ny * labelShift * side,
      text,
      vertical ? -90 : 0
    );
  }

  function drawZippers(svg, map, opening, points, unit) {
    const box = boundsOf(points);
    const scale = unit || 1;
    const widthCm = (box.maxX - box.minX) * scale;
    opening.zippers.forEach((zip) => {
      const heightCm = num(zip.height);
      if (!heightCm) return;
      const xs = zipPositions(zip, widthCm);
      xs.forEach((xCm, i) => {
        const x = box.minX + xCm / scale;
        const span = verticalSpan(points, x);
        if (!span) return;
        const y0 = span[0];
        const y1 = Math.min(span[1], y0 + heightCm / scale);
        const from = map.toScreen([x, y0]);
        const to = map.toScreen([x, y1]);
        drawZipLine(svg, from, to);
        if (i === 0) {
          const roomRight = map.toScreen([box.maxX, y0])[0] - from[0];
          drawInnerDim(svg, from, to, zip.height + " см", roomRight > 36 ? 16 : -16, 0.68);
        }
      });
      if (!xs.length) return;
      const bottomY = map.toScreen([box.minX, box.minY])[1];
      let dimY = bottomY - 26;
      (opening.rails || []).forEach((rail) => {
        const rb = railBox(rail, box, scale);
        if (!rb) return;
        const railTop = map.toScreen([rb.x, rb.y + rb.h])[1];
        const clearance = rail.offset && num(rail.offset) ? 78 : 40;
        dimY = Math.min(dimY, railTop - clearance);
      });
      const stations = [0].concat(xs, [widthCm]);
      for (let i = 1; i < stations.length; i++) {
        const spanCm = stations[i] - stations[i - 1];
        if (spanCm < 0.4) continue;
        const a = map.toScreen([box.minX + stations[i - 1] / scale, box.minY]);
        const b = map.toScreen([box.minX + stations[i] / scale, box.minY]);
        drawInnerDim(svg, a, b, zipCm(spanCm), dimY - a[1]);
      }
    });
  }

  function drawFasteners(svg, map, opening, points, outer, unit) {
    if (!points.length || outer.length !== points.length) return;
    const box = boundsOf(points);
    const center = [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2];
    const sides = { top: [], right: [], bottom: [], left: [] };
    points.forEach((a, index) => {
      const b = points[(index + 1) % points.length];
      const oa = outer[index];
      const ob = outer[(index + 1) % outer.length];
      const side = edgeSide(a, b, center);
      sides[side].push([
        [(a[0] + oa[0]) / 2, (a[1] + oa[1]) / 2],
        [(b[0] + ob[0]) / 2, (b[1] + ob[1]) / 2],
      ]);
    });
    if (opening.fastenTop) drawAlong(svg, map, sides.top, opening.fastenTop, unit);
    if (opening.fastenSides) {
      drawAlong(svg, map, sides.left, opening.fastenSides, unit);
      drawAlong(svg, map, sides.right, opening.fastenSides, unit);
    }
    if (opening.fastenBottom) drawAlong(svg, map, sides.bottom, opening.fastenBottom, unit);
  }

  function railBox(rail, box, unit) {
    const scale = unit || 1;
    const width = (num(rail && rail.width) || 0) / scale;
    const height = (num(rail && rail.height) || 0) / scale;
    if (!width || !height) return null;
    return {
      x: box.minX + (num(rail.offset) || 0) / scale,
      y: box.minY,
      w: width,
      h: height,
    };
  }

  function railCorners(opening, box, unit) {
    const points = [];
    (opening.rails || []).forEach((rail) => {
      const rb = railBox(rail, box, unit);
      if (!rb) return;
      points.push([rb.x, rb.y], [rb.x + rb.w, rb.y + rb.h]);
    });
    return points;
  }

  function drawRailArrow(svg, x, y, dir) {
    const size = 6;
    const points = dir < 0
      ? x + "," + y + " " + (x + size) + "," + (y - 3) + " " + (x + size) + "," + (y + 3)
      : x + "," + y + " " + (x - size) + "," + (y - 3) + " " + (x - size) + "," + (y + 3);
    svg.appendChild(svgEl("polygon", { points, fill: "#6b4a2b" }));
  }

  function drawRailOffset(svg, map, box, rb, text, level) {
    const topLeft = map.toScreen([box.minX, rb.y + rb.h]);
    const topRail = map.toScreen([rb.x, rb.y + rb.h]);
    const y = Math.min(topLeft[1], topRail[1]) - 26 - (level || 0) * 18;
    const x1 = topLeft[0];
    const x2 = topRail[0];
    const left = Math.min(x1, x2);
    const right = Math.max(x1, x2);
    svg.appendChild(svgEl("line", {
      x1: String(x1), y1: String(topLeft[1]), x2: String(x1), y2: String(y - 4),
      stroke: "#8a8178", "stroke-width": "1",
    }));
    svg.appendChild(svgEl("line", {
      x1: String(x2), y1: String(topRail[1]), x2: String(x2), y2: String(y - 4),
      stroke: "#8a8178", "stroke-width": "1",
    }));
    svg.appendChild(svgEl("line", {
      x1: String(left), y1: String(y), x2: String(right), y2: String(y),
      stroke: "#6b4a2b", "stroke-width": "1.2",
    }));
    drawRailArrow(svg, left, y, -1);
    drawRailArrow(svg, right, y, 1);
    const label = svgEl("text", {
      x: String((left + right) / 2),
      y: String(y - 8),
      fill: "#6b4a2b",
      "font-size": "12",
      "text-anchor": "middle",
      "paint-order": "stroke",
      stroke: "#fffdf9",
      "stroke-width": "3",
    });
    label.textContent = text;
    svg.appendChild(label);
  }

  function drawRailMark(svg, x, y, text, angle) {
    const label = svgEl("text", {
      x: String(x),
      y: String(y),
      fill: "#6b4a2b",
      "font-size": "12",
      "text-anchor": "middle",
      "dominant-baseline": "middle",
    });
    if (angle) label.setAttribute("transform", "rotate(" + angle + " " + x + " " + y + ")");
    label.textContent = text;
    svg.appendChild(label);
  }

  function drawRails(svg, map, opening, box, unit) {
    const rails = opening.rails || [];
    rails.forEach((rail) => {
      const rb = railBox(rail, box, unit);
      if (!rb) return;
      const tl = map.toScreen([rb.x, rb.y + rb.h]);
      const br = map.toScreen([rb.x + rb.w, rb.y]);
      const x = Math.min(tl[0], br[0]);
      const y = Math.min(tl[1], br[1]);
      const w = Math.abs(br[0] - tl[0]);
      const h = Math.abs(br[1] - tl[1]);
      const bandPx = Math.max(12, Math.min(MIN_EDGING_PX, w / 3, h / 3));
      const band = bandPx / (map.scale || 1);
      svg.appendChild(svgEl("rect", {
        x: String(x),
        y: String(y),
        width: String(w),
        height: String(h),
        fill: "#e4c7a4",
        stroke: "#6b4a2b",
        "stroke-width": "2",
      }));
      svg.appendChild(svgEl("rect", {
        x: String(x + bandPx),
        y: String(y + bandPx),
        width: String(Math.max(0, w - bandPx * 2)),
        height: String(Math.max(0, h - bandPx * 2)),
        fill: "#f7f1e8",
        stroke: "#6b4a2b",
        "stroke-width": "1.4",
      }));
      if (rail.width) drawInnerDim(svg, [x, y], [x + w, y], rail.width, -16);
      if (rail.height) {
        const rightRoom = box.maxX - (rb.x + rb.w);
        const leftRoom = rb.x - box.minX;
        const onRight = rightRoom >= leftRoom;
        drawInnerDim(svg, [onRight ? x + w : x, y], [onRight ? x + w : x, y + h], rail.height, onRight ? -16 : 16);
      }
      if (rail.offset && num(rail.offset)) {
        drawRailOffset(svg, map, box, rb, rail.offset, rails.indexOf(rail));
      }
      if (rail.fasten) {
        const mid = band / 2;
        const sides = [
          [[[rb.x, rb.y + rb.h - mid], [rb.x + rb.w, rb.y + rb.h - mid]]],
          [[[rb.x, rb.y + mid], [rb.x + rb.w, rb.y + mid]]],
          [[[rb.x + mid, rb.y], [rb.x + mid, rb.y + rb.h]]],
          [[[rb.x + rb.w - mid, rb.y], [rb.x + rb.w - mid, rb.y + rb.h]]],
        ];
        sides.forEach((segments) => drawAlong(svg, map, segments, rail.fasten, unit));
      }
    });
  }

  function drawSkirt(svg, map, box, skirtUnits, label) {
    const tl = map.toScreen([box.minX, box.minY]);
    const br = map.toScreen([box.maxX, box.minY - skirtUnits]);
    const x = Math.min(tl[0], br[0]);
    const y = Math.min(tl[1], br[1]);
    svg.appendChild(svgEl("rect", {
      x: String(x),
      y: String(y),
      width: String(Math.abs(br[0] - tl[0])),
      height: String(Math.abs(br[1] - tl[1])),
      fill: "#efe4d4",
      stroke: "#241c16",
      "stroke-width": "2",
    }));
    const caption = svgEl("text", {
      x: String((tl[0] + br[0]) / 2),
      y: String((tl[1] + br[1]) / 2 + 4),
      fill: "#6d6258",
      "font-size": "13",
      "text-anchor": "middle",
    });
    caption.textContent = "юбка " + label + " см";
    svg.appendChild(caption);
    const room = Math.abs(br[0] - tl[0]) - 6;
    let drawn = caption.getComputedTextLength ? caption.getComputedTextLength() : 0;
    if (drawn > room && room > 24) {
      caption.setAttribute("font-size", String(Math.max(9, 13 * room / drawn)));
      drawn = caption.getComputedTextLength ? caption.getComputedTextLength() : drawn;
    }
    if (drawn > room && room > 16) {
      caption.textContent = label + " см";
      caption.setAttribute("font-size", "11");
    }
  }

  function boardOf(stage) {
    let main = stage.querySelector(".stage-main");
    if (!main) {
      main = document.createElement("div");
      main.className = "stage-main";
      stage.appendChild(main);
    }
    let svg = main.querySelector("svg") || stage.querySelector(":scope > svg");
    let layer = main.querySelector(".stage-dims:not([data-dims])") || stage.querySelector(":scope > .stage-dims:not([data-dims])");
    if (svg && svg.parentElement !== main) main.appendChild(svg);
    if (layer && layer.parentElement !== main) main.appendChild(layer);
    if (!svg) {
      svg = svgEl("svg", { role: "img" });
      main.appendChild(svg);
    }
    if (!layer) {
      layer = document.createElement("div");
      layer.className = "stage-dims";
      main.appendChild(layer);
    }
    let views = stage.querySelector(".cut-views");
    if (!views) {
      views = document.createElement("div");
      views.className = "cut-views";
      stage.appendChild(views);
    }
    return { main, svg, layer, views };
  }

  function cutSideName(side) {
    return { top: "сверху", bottom: "снизу", left: "слева", right: "справа" }[side] || side;
  }

  function cutOffsetRef(side) {
    return side === "top" || side === "bottom" ? "от левого края" : "от низа";
  }

  function cmLabel(value) {
    const text = String(value ?? "").trim();
    return text || "—";
  }

  function ensureHatch(svg, id) {
    let defs = svg.querySelector("defs");
    if (!defs) {
      defs = svgEl("defs", {});
      svg.insertBefore(defs, svg.firstChild);
    }
    if (defs.querySelector("#" + id)) return;
    const pattern = svgEl("pattern", {
      id,
      patternUnits: "userSpaceOnUse",
      width: "7",
      height: "7",
      patternTransform: "rotate(45)",
    });
    pattern.appendChild(svgEl("rect", { width: "7", height: "7", fill: "#fff8f4" }));
    pattern.appendChild(svgEl("line", {
      x1: "0",
      y1: "0",
      x2: "0",
      y2: "7",
      stroke: "#8d3c22",
      "stroke-width": "1.5",
    }));
    defs.appendChild(pattern);
  }

  function cutBox(cut, box, unit) {
    const scale = unit || 1;
    const offset = (num(cut.offset) || 0) / scale;
    const span = (num(cut.width) || 20) / scale;
    const depth = (num(cut.depth) || 12) / scale;
    let x = box.minX;
    let y = box.minY;
    let w = span;
    let h = depth;
    if (cut.side === "top") {
      x = box.minX + offset;
      y = box.maxY - depth;
    } else if (cut.side === "bottom") {
      x = box.minX + offset;
      y = box.minY;
    } else if (cut.side === "left") {
      x = box.minX;
      y = box.minY + offset;
      w = depth;
      h = span;
    } else {
      x = box.maxX - depth;
      y = box.minY + offset;
      w = depth;
      h = span;
    }
    return { x, y, w, h };
  }

  function drawCutouts(svg, map, opening, box, unit) {
    if (!opening.cutouts.length) return;
    ensureHatch(svg, "cut-hatch");
    const many = opening.cutouts.length > 1;
    opening.cutouts.forEach((cut, index) => {
      const rect = cutBox(cut, box, unit);
      const p1 = map.toScreen([rect.x, rect.y]);
      const p2 = map.toScreen([rect.x + rect.w, rect.y + rect.h]);
      const left = Math.min(p1[0], p2[0]);
      const top = Math.min(p1[1], p2[1]);
      const width = Math.abs(p2[0] - p1[0]);
      const height = Math.abs(p2[1] - p1[1]);
      svg.appendChild(svgEl("rect", {
        x: String(left),
        y: String(top),
        width: String(width),
        height: String(height),
        fill: "url(#cut-hatch)",
        stroke: "#8d3c22",
        "stroke-width": "1.8",
      }));
      if (!many) return;
      const cx = left + width / 2;
      const cy = top + height / 2;
      svg.appendChild(svgEl("circle", {
        cx: String(cx),
        cy: String(cy),
        r: "11",
        fill: "#fff",
        stroke: "#8d3c22",
        "stroke-width": "1.6",
      }));
      const mark = svgEl("text", {
        x: String(cx),
        y: String(cy + 4),
        fill: "#8d3c22",
        "font-size": "13",
        "font-weight": "700",
        "text-anchor": "middle",
      });
      mark.textContent = String(index + 1);
      svg.appendChild(mark);
    });
  }

  function cutPoint(side, u, v, origin, scale) {
    if (side === "top") return [origin[0] + u * scale, origin[1] + v * scale];
    if (side === "bottom") return [origin[0] + u * scale, origin[1] - v * scale];
    if (side === "left") return [origin[0] + v * scale, origin[1] - u * scale];
    return [origin[0] - v * scale, origin[1] - u * scale];
  }

  function addCutText(svg, x, y, text, size, anchor) {
    const node = svgEl("text", {
      x: String(x),
      y: String(y),
      fill: "#241c16",
      "font-size": String(size || 12),
      "text-anchor": anchor || "middle",
    });
    node.textContent = text;
    svg.appendChild(node);
    return node;
  }

  function cutOutside(side) {
    if (side === "top") return [0, -1];
    if (side === "bottom") return [0, 1];
    if (side === "left") return [-1, 0];
    return [1, 0];
  }

  function cutAlong(side) {
    if (side === "top" || side === "bottom") return [1, 0];
    return [0, -1];
  }

  function drawCutDim(svg, a, b, label, outward, gap) {
    const a2 = [a[0] + outward[0] * gap, a[1] + outward[1] * gap];
    const b2 = [b[0] + outward[0] * gap, b[1] + outward[1] * gap];
    svg.appendChild(svgEl("line", { x1: a[0], y1: a[1], x2: a2[0], y2: a2[1], stroke: "#b7aa9b", "stroke-width": "1" }));
    svg.appendChild(svgEl("line", { x1: b[0], y1: b[1], x2: b2[0], y2: b2[1], stroke: "#b7aa9b", "stroke-width": "1" }));
    svg.appendChild(svgEl("line", { x1: a2[0], y1: a2[1], x2: b2[0], y2: b2[1], stroke: "#6d6258", "stroke-width": "1.2" }));
    const dx = b2[0] - a2[0];
    const dy = b2[1] - a2[1];
    drawDimArrow(svg, a2[0], a2[1], -dx, -dy);
    drawDimArrow(svg, b2[0], b2[1], dx, dy);
    addCutText(svg, (a2[0] + b2[0]) / 2 + outward[0] * 12, (a2[1] + b2[1]) / 2 + outward[1] * 12 + 4, label, 12);
  }

  function openingLabel(opening) {
    const job = window.__zamerCurrent && window.__zamerCurrent();
    const index = job ? job.openings.indexOf(opening) : 0;
    return openingNo(opening, index < 0 ? 0 : index);
  }

  function paintCutViews(root, opening, box, unit) {
    root.replaceChildren();
    if (!opening.cutouts.length) return;
    const many = opening.cutouts.length > 1;
    opening.cutouts.forEach((cut, index) => {
      const card = document.createElement("div");
      card.className = "cut-view";
      card.appendChild(drawCutDetail(cut, index, many, box, unit, openingLabel(opening)));
      root.appendChild(card);
    });
  }

  function drawCutDetail(cut, index, many, box, unit, windowNo) {
    const side = cut.side === "top" || cut.side === "bottom" || cut.side === "right" ? cut.side : "left";
    const offset = num(cut.offset);
    const width = num(cut.width);
    const depth = num(cut.depth);
    const off = offset == null ? 0 : Math.max(0, offset);
    const span = width == null ? 20 : Math.max(4, width);
    const deep = depth == null ? 12 : Math.max(4, depth);
    const tail = Math.max(10, Math.min(span, 22));
    const along = off + span + tail;
    const inward = deep + 16;
    const viewW = 460;
    const viewH = 360;
    const svg = svgEl("svg", { viewBox: "0 0 " + viewW + " " + viewH, role: "img" });
    ensureHatch(svg, "cut-detail-hatch");
    const title = "Окно " + (windowNo || "—") + " · " + (many ? "Вырез " + (index + 1) : "Вырез") + " · " + cutSideName(side);
    addCutText(svg, viewW / 2, 22, title, 15);
    const padX = 64;
    const padY = 52;
    const upright = side === "left" || side === "right";
    const foot = side === "bottom" ? 122 : 86;
    const scale = Math.min((viewW - padX * 2) / (upright ? inward : along), (viewH - padY - foot) / (upright ? along : inward));
    let origin;
    if (side === "top") origin = [padX, padY];
    else if (side === "bottom") origin = [padX, padY + inward * scale];
    else if (side === "left") origin = [padX, padY + along * scale];
    else origin = [padX + inward * scale, padY + along * scale];
    const p = (u, v) => cutPoint(side, u, v, origin, scale);
    const outline = [p(0, 0), p(off, 0), p(off, deep), p(off + span, deep), p(off + span, 0), p(along, 0), p(along, inward), p(0, inward)];
    svg.appendChild(svgEl("polygon", {
      points: outline.map((point) => point[0].toFixed(1) + "," + point[1].toFixed(1)).join(" "),
      fill: "#f7f1e8",
      stroke: "#241c16",
      "stroke-width": "1.6",
      "stroke-linejoin": "round",
    }));
    const notch = [p(off, 0), p(off + span, 0), p(off + span, deep), p(off, deep)];
    svg.appendChild(svgEl("polygon", {
      points: notch.map((point) => point[0].toFixed(1) + "," + point[1].toFixed(1)).join(" "),
      fill: "url(#cut-detail-hatch)",
      stroke: "#8d3c22",
      "stroke-width": "1.8",
    }));
    const outward = cutOutside(side);
    const alongDir = cutAlong(side);
    if (off > 0.4) drawCutDim(svg, p(0, 0), p(off, 0), cmLabel(cut.offset), outward, 36);
    drawCutDim(svg, p(off, 0), p(off + span, 0), cmLabel(cut.width), outward, 16);
    drawCutDim(svg, p(off + span, 0), p(off + span, deep), cmLabel(cut.depth), alongDir, 18);
    addCutText(svg, 14, viewH - 46, "Отступ " + cmLabel(cut.offset) + " см " + cutOffsetRef(side), 13, "start");
    addCutText(svg, 14, viewH - 28, "Ширина " + cmLabel(cut.width) + " см, глубина " + cmLabel(cut.depth) + " см", 13, "start");
    const sideCm = side === "top" || side === "bottom" ? box.width * (unit || 1) : box.height * (unit || 1);
    addCutText(svg, 14, viewH - 10, "Сторона окна " + (sideCm ? String(Math.round(sideCm * 10) / 10).replace(".", ",") : "—") + " см", 13, "start");
    return svg;
  }

  function production(opening, geom) {
    const skirtCm = num(opening.skirtHeight) || 0;
    const cutAreaCm2 = opening.cutouts.reduce((sum, cut) => {
      const width = num(cut.width);
      const depth = num(cut.depth);
      return width && depth ? sum + width * depth : sum;
    }, 0);
    return { skirtCm, cutAreaCm2, geom };
  }

  function openingNo(opening, index) {
    return String((index || 0) + 1);
  }

  function overlapGroups(job) {
    const openings = (job && job.openings) || [];
    const byNo = new Map();
    openings.forEach((opening, index) => {
      const no = openingNo(opening, index);
      if (!byNo.has(no)) byNo.set(no, opening);
    });
    const rightOf = new Map();
    const leftOf = new Map();
    ((job && job.overlaps) || []).forEach((pair) => {
      const left = byNo.get(String(pair && pair.left || "").trim());
      const right = byNo.get(String(pair && pair.right || "").trim());
      if (!left || !right || left.id === right.id) return;
      if (rightOf.has(left.id) || leftOf.has(right.id)) return;
      let cursor = right;
      const seen = new Set();
      while (cursor && !seen.has(cursor.id)) {
        if (cursor.id === left.id) return;
        seen.add(cursor.id);
        cursor = rightOf.get(cursor.id);
      }
      rightOf.set(left.id, right);
      leftOf.set(right.id, left);
    });
    const used = new Set();
    const groups = [];
    const startChain = (opening) => {
      const chain = [opening];
      used.add(opening.id);
      let cursor = opening;
      while (rightOf.has(cursor.id)) {
        cursor = rightOf.get(cursor.id);
        if (used.has(cursor.id)) break;
        chain.push(cursor);
        used.add(cursor.id);
      }
      groups.push(chain);
    };
    openings.forEach((opening) => {
      if (!used.has(opening.id) && !leftOf.has(opening.id) && rightOf.has(opening.id)) startChain(opening);
    });
    openings.forEach((opening) => {
      if (!used.has(opening.id)) groups.push([opening]);
    });
    return groups;
  }

  function openingExtent(opening, scale) {
    const geom = buildGeometry(opening);
    const unit = geom.unit || 1;
    const box0 = boundsOf(geom.points);
    const skirtCm = num(opening.skirtHeight);
    const skirtUnits = skirtCm ? (geom.unit ? skirtCm / geom.unit : Math.max(10, box0.height * 0.14)) : 0;
    const outer = outerContour(geom.points, opening, unit, scale ? MIN_EDGING_PX / scale : 0);
    const outerBox = boundsOf(outer);
    let minY = outerBox.minY;
    let maxY = outerBox.maxY;
    if (skirtUnits) minY -= skirtUnits;
    if (hasWeight(opening)) minY -= 8;
    railCorners(opening, box0, unit).forEach((point) => {
      minY = Math.min(minY, point[1]);
      maxY = Math.max(maxY, point[1]);
    });
    return { opening, geom, unit, box0, outer, outerBox, minX: outerBox.minX, maxX: outerBox.maxX, minY, maxY };
  }

  function layoutOverlap(openings, gapCm, scale) {
    const items = openings.map((opening) => openingExtent(opening, scale));
    let cursor = 0;
    items.forEach((item, index) => {
      item.placeX = cursor - item.minX * item.unit;
      item.placeY = -item.minY * item.unit;
      cursor += (item.maxX - item.minX) * item.unit;
      if (index < items.length - 1) cursor += gapCm;
    });
    const points = [];
    items.forEach((item) => {
      const corners = [
        [item.minX, item.minY], [item.maxX, item.minY], [item.minX, item.maxY], [item.maxX, item.maxY],
      ];
      corners.forEach((point) => points.push([item.placeX + point[0] * item.unit, item.placeY + point[1] * item.unit]));
    });
    return { items, points };
  }

  function worldMap(base, item) {
    return {
      scale: base.scale * item.unit,
      toScreen(point) {
        return base.toScreen([item.placeX + point[0] * item.unit, item.placeY + point[1] * item.unit]);
      },
    };
  }

  function outerTopCorner(paint, rightSide) {
    const screen = paint.outer.map((point) => paint.map.toScreen(point));
    const top = Math.min(...screen.map((point) => point[1]));
    const band = screen.filter((point) => point[1] <= top + 3);
    const pool = band.length ? band : screen;
    return pool.reduce((best, point) => {
      if (rightSide) return point[0] > best[0] ? point : best;
      return point[0] < best[0] ? point : best;
    }, pool[0]);
  }

  function overlapOvalPoint(start, end, rx, ry, t) {
    let radiusX = Math.abs(rx);
    let radiusY = Math.abs(ry);
    const dx = (start[0] - end[0]) / 2;
    const dy = (start[1] - end[1]) / 2;
    const lambda = (dx * dx) / (radiusX * radiusX) + (dy * dy) / (radiusY * radiusY);
    if (lambda > 1) {
      const scale = Math.sqrt(lambda);
      radiusX *= scale;
      radiusY *= scale;
    }
    const rxSq = radiusX * radiusX;
    const rySq = radiusY * radiusY;
    const denom = rxSq * dy * dy + rySq * dx * dx;
    const coef = -Math.sqrt(Math.max(0, (rxSq * rySq - rxSq * dy * dy - rySq * dx * dx) / (denom || 1)));
    const cx = coef * (radiusX * dy / radiusY) + (start[0] + end[0]) / 2;
    const cy = coef * (-radiusY * dx / radiusX) + (start[1] + end[1]) / 2;
    const angle = (ux, uy, vx, vy) => {
      const dot = ux * vx + uy * vy;
      const len = Math.hypot(ux, uy) * Math.hypot(vx, vy) || 1;
      let value = Math.acos(Math.min(1, Math.max(-1, dot / len)));
      if (ux * vy - uy * vx < 0) value = -value;
      return value;
    };
    const theta = angle(1, 0, (start[0] - cx) / radiusX, (start[1] - cy) / radiusY);
    let delta = angle((start[0] - cx) / radiusX, (start[1] - cy) / radiusY, (end[0] - cx) / radiusX, (end[1] - cy) / radiusY);
    if (delta < 0) delta += Math.PI * 2;
    const current = theta + delta * t;
    return [cx + radiusX * Math.cos(current), cy + radiusY * Math.sin(current)];
  }

  function drawOverlapPiece(svg, start, end, rx, ry, from, to) {
    const steps = 16;
    let d = "";
    for (let i = 0; i <= steps; i++) {
      const point = overlapOvalPoint(start, end, rx, ry, from + (to - from) * (i / steps));
      d += (i ? " L " : "M ") + point[0].toFixed(1) + " " + point[1].toFixed(1);
    }
    svg.appendChild(svgEl("path", {
      d,
      fill: "none",
      stroke: "#8d3c22",
      "stroke-width": "2.2",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
    }));
  }

  function drawOverlapArc(svg, leftPaint, rightPaint, split) {
    const start = outerTopCorner(leftPaint, true);
    const end = outerTopCorner(rightPaint, false);
    const span = Math.abs(end[0] - start[0]);
    if (span < 4) return;
    const rx = span / 2;
    const ry = Math.max(26, Math.min(52, span * 0.32));
    if (split) {
      drawOverlapPiece(svg, start, end, rx, ry, 0, 0.38);
      drawOverlapPiece(svg, start, end, rx, ry, 0.5, 1);
      return;
    }
    svg.appendChild(svgEl("path", {
      d: "M " + start[0].toFixed(1) + " " + start[1].toFixed(1)
        + " A " + rx.toFixed(1) + " " + ry.toFixed(1) + " 0 0 1 "
        + end[0].toFixed(1) + " " + end[1].toFixed(1),
      fill: "none",
      stroke: "#8d3c22",
      "stroke-width": "2.2",
      "stroke-linecap": "round",
    }));
  }

  function paintGroup(box, openings) {
    const stage = box.querySelector(".stage");
    if (!stage || !openings.length) return;
    if (openings.length === 1) {
      paintStage(box, openings[0]);
      return;
    }
    const board = boardOf(stage);
    board.main.querySelectorAll(".stage-dims[data-dims]").forEach((node) => node.remove());
    board.layer.replaceChildren();
    const anyCuts = openings.some((opening) => opening.cutouts && opening.cutouts.length);
    stage.classList.toggle("has-cuts", anyCuts);
    stage.classList.toggle("cuts-side", anyCuts && stage.clientWidth >= 700);
    void stage.offsetWidth;
    const width = board.main.clientWidth || 340;
    const height = board.main.clientHeight || 520;
    if (width < 40) return;
    board.svg.setAttribute("viewBox", "0 0 " + width + " " + height);
    board.svg.replaceChildren();
    board.views.replaceChildren();
    let gapCm = 16;
    let laid = layoutOverlap(openings, gapCm, 0);
    let base = projector(laid.points, width, height);
    for (let pass = 0; pass < 3; pass++) {
      gapCm = 156 / (base.scale || 1);
      laid = layoutOverlap(openings, gapCm, base.scale);
      base = projector(laid.points, width, height);
    }
    const painted = laid.items.map((item) => {
      const layer = document.createElement("div");
      layer.className = "stage-dims";
      layer.dataset.dims = item.opening.id;
      board.main.appendChild(layer);
      const map = worldMap(base, item);
      const result = paintStage(box, item.opening, {
        keep: true,
        skipCuts: true,
        svg: board.svg,
        layer,
        map,
        width,
        height,
      });
      const top = map.toScreen([(item.minX + item.maxX) / 2, item.maxY]);
      const mark = svgEl("text", {
        x: String(top[0]),
        y: String(top[1] - 16),
        fill: "#241c16",
        "font-size": "14",
        "font-weight": "700",
        "text-anchor": "middle",
      });
      const job = window.__zamerCurrent && window.__zamerCurrent();
      const index = job ? job.openings.findIndex((opening) => opening.id === item.opening.id) : 0;
      mark.textContent = openingNo(item.opening, index < 0 ? 0 : index);
      board.svg.appendChild(mark);
      return result;
    });
    for (let index = 0; index < painted.length - 1; index++) {
      if (painted[index] && painted[index + 1]) drawOverlapArc(board.svg, painted[index], painted[index + 1], openings.length > 2);
    }
    openings.forEach((opening) => {
      if (!opening.cutouts || !opening.cutouts.length) return;
      const geom = buildGeometry(opening);
      opening.cutouts.forEach((cut, cutIndex) => {
        const card = document.createElement("div");
        card.className = "cut-view";
        card.appendChild(drawCutDetail(cut, cutIndex, opening.cutouts.length > 1, boundsOf(geom.points), geom.unit, openingLabel(opening)));
        board.views.appendChild(card);
      });
    });
  }

  function overlapLinks(job) {
    const rightOf = new Map();
    overlapGroups(job).forEach((group) => {
      for (let index = 0; index < group.length - 1; index++) rightOf.set(group[index].id, group[index + 1]);
    });
    return rightOf;
  }

  function sheetSequence(job) {
    const groups = overlapGroups(job);
    const groupOf = new Map();
    groups.forEach((group) => group.forEach((opening) => groupOf.set(opening.id, group)));
    const seen = new Set();
    const sequence = [];
    ((job && job.openings) || []).forEach((opening) => {
      if (seen.has(opening.id)) return;
      (groupOf.get(opening.id) || [opening]).forEach((item) => {
        if (seen.has(item.id)) return;
        seen.add(item.id);
        sequence.push(item);
      });
    });
    return sequence;
  }

  const SHEET_PAD = 18;
  const LABEL_X = 56;
  const LABEL_TOP = 68;
  const LABEL_BOTTOM = 52;
  const COL_GAP = 26;
  const ROW_GAP = 20;

  function sheetRows(sequence, cols) {
    const rows = [];
    for (let index = 0; index < sequence.length; index += cols) rows.push(sequence.slice(index, index + cols));
    return rows;
  }

  function windowSize(opening, scale) {
    const item = openingExtent(opening, scale);
    return {
      item,
      w: Math.max(1, (item.maxX - item.minX) * item.unit),
      h: Math.max(1, (item.maxY - item.minY) * item.unit),
    };
  }

  function measureRow(row, scale) {
    const sizes = row.map((opening) => windowSize(opening, scale));
    const widths = sizes.map((size) => size.w * scale + LABEL_X * 2);
    const heights = sizes.map((size) => size.h * scale + LABEL_TOP + LABEL_BOTTOM);
    return {
      sizes,
      widths,
      width: widths.reduce((sum, value) => sum + value, 0) + COL_GAP * Math.max(0, row.length - 1),
      height: Math.max.apply(null, heights),
    };
  }

  function layoutSize(rows, scale) {
    const measured = rows.map((row) => measureRow(row, scale));
    return {
      measured,
      width: Math.max.apply(null, measured.map((row) => row.width)) + SHEET_PAD * 2,
      height: measured.reduce((sum, row) => sum + row.height, 0) + ROW_GAP * Math.max(0, rows.length - 1) + SHEET_PAD * 2,
    };
  }

  function bestScale(rows, maxW, maxH) {
    let lo = 0.12;
    let hi = 10;
    for (let step = 0; step < 22; step++) {
      const mid = (lo + hi) / 2;
      const size = layoutSize(rows, mid);
      if (size.width <= maxW + 0.5 && (maxH == null || size.height <= maxH + 0.5)) lo = mid;
      else hi = mid;
    }
    return lo;
  }

  function chooseSheetLayout(sequence, maxW, maxH, minHeight) {
    let best = null;
    for (let cols = 1; cols <= sequence.length; cols++) {
      const rows = sheetRows(sequence, cols);
      const scale = bestScale(rows, maxW, maxH);
      const size = layoutSize(rows, scale);
      const shortest = Math.min.apply(null, sequence.map((opening) => windowSize(opening, scale).h * scale));
      if (minHeight) {
        if (shortest >= minHeight || !best) best = { cols, rows, scale, size, shortest };
        else break;
        continue;
      }
      const fit = Math.min(maxW / size.width, (maxH || size.height) / size.height);
      const shown = scale * fit;
      const empty = cols - (sequence.length % cols || cols);
      const better = !best
        || shown > best.shown * 1.04
        || (shown >= best.shown * 0.96 && (empty < best.empty || (empty === best.empty && shown > best.shown)));
      if (better) best = { cols, rows, scale, size, shortest, shown, empty };
    }
    return best;
  }

  function placeMap(item, x, y, slotW, slotH, scale) {
    const contentW = (item.maxX - item.minX) * item.unit * scale;
    const contentH = (item.maxY - item.minY) * item.unit * scale;
    const left = x + (slotW - contentW) / 2;
    const bottom = y + slotH - LABEL_BOTTOM;
    return {
      scale,
      toScreen(point) {
        return [
          left + (point[0] - item.minX) * item.unit * scale,
          bottom - (point[1] - item.minY) * item.unit * scale,
        ];
      },
    };
  }

  function drawOverlapSide(svg, paint, side) {
    const corner = outerTopCorner(paint, side === "right");
    const reach = 42;
    const start = side === "right" ? [corner[0] - reach, corner[1]] : [corner[0], corner[1] + reach];
    const end = side === "right" ? [corner[0], corner[1] + reach] : [corner[0] + reach, corner[1]];
    const radius = Math.hypot(end[0] - start[0], end[1] - start[1]) / 2;
    svg.appendChild(svgEl("path", {
      d: "M " + start[0].toFixed(1) + " " + start[1].toFixed(1)
        + " A " + radius.toFixed(1) + " " + radius.toFixed(1) + " 0 1 1 "
        + end[0].toFixed(1) + " " + end[1].toFixed(1),
      fill: "none",
      stroke: "#8d3c22",
      "stroke-width": "2.4",
      "stroke-linecap": "round",
    }));
  }

  function paintSheet(box, job, options) {
    const stage = box.querySelector(".stage");
    const openings = (job && job.openings) || [];
    if (!stage || !openings.length) return;
    options = options || {};
    const board = boardOf(stage);
    board.main.querySelectorAll(".stage-dims[data-dims]").forEach((node) => node.remove());
    board.layer.replaceChildren();
    const anyCuts = !options.skipCuts && openings.some((opening) => opening.cutouts && opening.cutouts.length);
    stage.classList.toggle("has-cuts", anyCuts);
    stage.classList.remove("cuts-side");
    if (options.width) {
      stage.style.width = options.width + "px";
      board.main.style.width = options.width + "px";
    }
    void stage.offsetWidth;
    const limitW = options.width || Math.max(board.main.clientWidth || stage.clientWidth || 340, 280);
    const rightOf = overlapLinks(job);
    const sequence = sheetSequence(job);
    const layout = chooseSheetLayout(
      sequence,
      limitW,
      options.fit ? (options.height || 980) : null,
      options.fit ? 0 : 200
    );
    const rows = layout.rows;
    const scale = layout.scale;
    const packed = layout.size;
    const contentW = Math.ceil(packed.width);
    const height = Math.ceil(packed.height);
    const width = options.fit ? contentW : limitW;
    if (options.fit) {
      stage.style.width = width + "px";
      board.main.style.width = width + "px";
    }
    board.main.style.width = width + "px";
    board.main.style.height = height + "px";
    stage.style.height = "auto";
    board.svg.setAttribute("viewBox", "0 0 " + width + " " + height);
    board.svg.style.width = "100%";
    board.svg.style.height = height + "px";
    stage.dataset.sheetBreaks = packed.measured.map((row) => Math.round(row.height)).join(",");
    board.svg.replaceChildren();
    board.views.replaceChildren();
    const painted = new Map();
    let top = SHEET_PAD;
    rows.forEach((row, rowIndex) => {
      const measured = packed.measured[rowIndex];
      const rowWidth = measured.width;
      let cursor = Math.max(SHEET_PAD, (width - rowWidth) / 2);
      row.forEach((opening, index) => {
        const slot = measured.widths[index];
        const item = measured.sizes[index].item;
        const layer = document.createElement("div");
        layer.className = "stage-dims";
        layer.dataset.dims = opening.id;
        board.main.appendChild(layer);
        const map = placeMap(item, cursor, top, slot, measured.height, scale);
        cursor += slot + COL_GAP;
        const result = paintStage(box, opening, {
          keep: true,
          skipCuts: true,
          final: true,
          svg: board.svg,
          layer,
          map,
          width,
          height,
        });
        result.row = rowIndex;
        const spanX = item.box0.maxX - item.box0.minX;
        const spanY = item.box0.maxY - item.box0.minY;
        const markAt = map.toScreen([item.box0.minX + spanX * 0.16, item.box0.maxY - spanY * 0.16]);
        const mark = svgEl("text", {
          x: String(markAt[0]),
          y: String(markAt[1]),
          fill: "#241c16",
          "font-size": "20",
          "font-weight": "700",
          "text-anchor": "middle",
        });
        mark.textContent = openingNo(opening, job.openings.indexOf(opening));
        board.svg.appendChild(mark);
        painted.set(opening.id, result);
      });
      top += measured.height + ROW_GAP;
    });
    openings.forEach((opening) => {
      const next = rightOf.get(opening.id);
      if (!next || !painted.get(opening.id) || !painted.get(next.id)) return;
      const leftPaint = painted.get(opening.id);
      const rightPaint = painted.get(next.id);
      if (leftPaint.row === rightPaint.row) {
        drawOverlapArc(board.svg, leftPaint, rightPaint, rows[leftPaint.row].length > 2);
        return;
      }
      drawOverlapSide(board.svg, leftPaint, "right");
      drawOverlapSide(board.svg, rightPaint, "left");
    });
    if (options.skipCuts) return;
    openings.forEach((opening) => {
      if (!opening.cutouts || !opening.cutouts.length) return;
      const geom = buildGeometry(opening);
      opening.cutouts.forEach((cut, cutIndex) => {
        const card = document.createElement("div");
        card.className = "cut-view";
        card.appendChild(drawCutDetail(cut, cutIndex, opening.cutouts.length > 1, boundsOf(geom.points), geom.unit, openingLabel(opening)));
        board.views.appendChild(card);
      });
    });
  }

  function paintAll() {
    const job = window.__zamerCurrent && window.__zamerCurrent();
    if (!job) return;
    document.querySelectorAll("[data-opening]").forEach((box) => {
      const opening = job.openings.find((item) => item.id === box.dataset.opening);
      if (opening) paintStage(box, opening);
    });
    document.querySelectorAll("[data-assembly-sheet]").forEach((box) => paintSheet(box, job));
    document.querySelectorAll("[data-assembly]").forEach((box) => {
      const opening = job.openings.find((item) => item.id === box.dataset.assembly);
      if (opening) paintStage(box, opening);
    });
    document.querySelectorAll("[data-assembly-group]").forEach((box) => {
      const ids = String(box.dataset.assemblyGroup || "").split(",").filter(Boolean);
      const openings = ids.map((id) => job.openings.find((item) => item.id === id)).filter(Boolean);
      if (openings.length) paintGroup(box, openings);
    });
  }

  function applyShape(opening, shapeId) {
    ensureOpening(opening);
    if (shapeId === "custom" && opening.shape !== "custom") {
      const geom = buildGeometry(opening);
      const box = boundsOf(geom.points);
      opening.custom = {
        points: geom.points.filter((_, index, list) => index === 0 || dist(geom.points[index], geom.points[index - 1]) > 0.4).map((point) => ({
          x: box.width ? ((point[0] - box.minX) / box.width) * 76 + 12 : 50,
          y: box.height ? ((box.maxY - point[1]) / box.height) * 76 + 12 : 50,
        })),
      };
      if (opening.custom.points.length < 3) opening.custom.points = defaultCustom();
    }
    opening.shape = shapeId;
    if (shapeId === "square") {
      const side = opening.dims.side || opening.dims.bottom || opening.dims.left || opening.dims.top || opening.dims.right || "";
      opening.dims.side = side;
      opening.dims.bottom = side;
      opening.dims.top = side;
      opening.dims.left = side;
      opening.dims.right = side;
    }
  }

  function addCustomPoint(opening) {
    ensureOpening(opening);
    const points = opening.custom.points;
    let best = 0;
    let bestLen = -1;
    points.forEach((point, index) => {
      const next = points[(index + 1) % points.length];
      const length = Math.hypot(next.x - point.x, next.y - point.y);
      if (length > bestLen) {
        bestLen = length;
        best = index;
      }
    });
    const next = points[(best + 1) % points.length];
    const inserted = { x: (points[best].x + next.x) / 2, y: (points[best].y + next.y) / 2 };
    const oldCount = points.length;
    points.splice(best + 1, 0, inserted);
    const nextDims = {};
    const nextEdge = {};
    for (let index = 0; index < oldCount; index++) {
      const value = opening.dims["e" + index] || "";
      const edge = opening.edgeEdging["e" + index];
      if (index <= best) {
        nextDims["e" + index] = value;
        if (edge) nextEdge["e" + index] = edge;
      } else {
        nextDims["e" + (index + 1)] = value;
        if (edge) nextEdge["e" + (index + 1)] = edge;
      }
    }
    nextDims["e" + (best + 1)] = "";
    Object.keys(opening.dims).forEach((key) => {
      if (/^e\d+$/.test(key)) delete opening.dims[key];
    });
    Object.assign(opening.dims, nextDims);
    opening.edgeEdging = nextEdge;
  }

  function removeCustomPoint(opening) {
    ensureOpening(opening);
    if (opening.custom.points.length <= 3) return;
    const last = opening.custom.points.length - 1;
    opening.custom.points.pop();
    delete opening.dims["e" + last];
    delete opening.dims["e" + (last - 1)];
    delete opening.edgeEdging["e" + last];
    delete opening.edgeEdging["e" + (last - 1)];
  }

  function describe(opening) {
    ensureOpening(opening);
    const geom = buildGeometry(opening);
    const bits = [];
    const seen = new Set();
    geom.edges.forEach((edge) => {
      if (seen.has(edge.key)) return;
      seen.add(edge.key);
      if (opening.dims[edge.key]) bits.push(edge.title + " " + opening.dims[edge.key]);
    });
    (geom.extra || []).forEach((item) => {
      if (opening.dims[item.key]) bits.push(item.title + " " + displayDim(opening, item.key));
    });
    if (geom.split && opening.dims[geom.split.key]) bits.push(geom.split.title + " " + opening.dims[geom.split.key]);
    const widthCm = geom.metrics.widthCm;
    const zips = opening.zippers.map((zip) => {
      const count = zip.count || "1";
      const bits = [count + " шт."];
      if (zip.height) bits.push("высота " + zip.height + " см");
      if (zipCentered(zip)) bits.push("по центру");
      const xs = widthCm ? zipPositions(zip, widthCm) : [];
      if (xs.length) {
        bits.push("слева " + zipCm(xs[0]) + " см");
        bits.push("справа " + zipCm(widthCm - xs[xs.length - 1]) + " см");
        if (xs.length > 1) bits.push("между ними " + zipCm(xs[1] - xs[0]) + " см");
      } else {
        if (zip.offsetLeft) bits.push("слева " + zip.offsetLeft + " см");
        if (zip.offsetRight) bits.push("справа " + zip.offsetRight + " см");
        if (zip.gap && Number(String(zip.count || "1").replace(",", ".")) > 1) bits.push("между ними " + zip.gap + " см");
      }
      return bits.join(", ");
    });
    const kindName = { eyelet: "круглые люверсы", strap: "скоба или ремешок", none: "нет крепежа" };
    const fasteners = [];
    if (opening.fastenTop) fasteners.push("сверху: " + kindName[opening.fastenTop]);
    if (opening.fastenSides) fasteners.push("слева и справа: " + kindName[opening.fastenSides]);
    if (opening.fastenBottom) fasteners.push("снизу: " + kindName[opening.fastenBottom]);
    const rails = (opening.rails || []).map((rail, index) => {
      const mark = opening.rails.length > 1 ? (index + 1) + ". " : "";
      const fasten = rail.fasten ? kindName[rail.fasten] : "не указан";
      return mark + "отступ " + (rail.offset || "0") + " см, " + (rail.width || "—") + "×" + (rail.height || "—") + " см, крепёж: " + fasten;
    });
    const sideName = { top: "верх", bottom: "низ", left: "слева", right: "справа" };
    const cutouts = opening.cutouts.map((cut, index) => {
      const mark = opening.cutouts.length > 1 ? (index + 1) + ". " : "";
      return mark + (sideName[cut.side] || cut.side) + ", отступ " + (cut.offset || "—") + " " + (cut.side === "top" || cut.side === "bottom" ? "от левого края" : "от низа") + ", " + (cut.width || "—") + "×" + (cut.depth || "—") + " см";
    });
    return {
      shape: shapeTitle(opening.shape),
      dims: bits.join(", "),
      edging: `окантовка по ширине ${opening.edgingLeft || "—"}+размер+${opening.edgingRight || "—"}, по высоте ${opening.edgingBottom || "—"}+размер+${opening.edgingTop || "—"}`,
      zips: zips.length ? zips.join("; ") : "без молнии",
      skirt: opening.skirtHeight ? opening.skirtHeight + " см" : "нет",
      weights: hasWeight(opening) ? String(opening.weights).trim() : "нет",
      fasteners: fasteners.length ? fasteners.join("; ") : "не указан",
      cutouts: cutouts.length ? cutouts.join("; ") : "нет",
      rails: rails.length ? rails.join("; ") : "нет",
    };
  }

  window.ZamerDraw = {
    SHAPES,
    ensureOpening,
    buildGeometry,
    iconSvg,
    paintStage,
    paintGroup,
    paintSheet,
    paintAll,
    overlapGroups,
    openingNo,
    PAD_X: 80,
    PAD_Y: 120,
    applyShape,
    addCustomPoint,
    removeCustomPoint,
    describe,
    production,
    shapeTitle,
    zipPositions,
    zipCentered,
    spanAxis,
    applySpan,
    displayDim,
  };
})();
