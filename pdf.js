/* Сборка PDF листа замера: все проёмы, чертежи и характеристики. */
(function () {
  const MARGIN = 56;

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("image"));
      img.src = src;
    });
  }

  function roundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  async function svgImage(svg, width, height) {
    const clone = svg.cloneNode(true);
    clone.querySelectorAll(".handle").forEach((node) => node.remove());
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    clone.setAttribute("width", String(width));
    clone.setAttribute("height", String(height));
    const xml = new XMLSerializer().serializeToString(clone);
    const url = URL.createObjectURL(new Blob([xml], { type: "image/svg+xml;charset=utf-8" }));
    try {
      return await loadImage(url);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  async function captureOpening(opening) {
    const box = document.querySelector('[data-opening="' + opening.id + '"]') || document.querySelector('[data-assembly="' + opening.id + '"]');
    const stage = box && box.querySelector(".stage");
    if (stage && stage.querySelector("svg")) return captureStage(stage);
    if (!window.ZamerDraw || !opening) return null;
    const host = document.createElement("div");
    host.style.cssText = "position:fixed;left:-14000px;top:0;width:760px;";
    host.innerHTML = '<div class="stage"><div class="stage-main"></div></div>';
    document.body.appendChild(host);
    window.ZamerDraw.paintStage(host, opening);
    const canvas = await captureStage(host.querySelector(".stage"));
    host.remove();
    return canvas;
  }

  async function captureCuts(stage) {
    const cards = [...stage.querySelectorAll(".cut-view svg")];
    if (!cards.length) return null;
    const scale = 2;
    const cardW = 460;
    const cardH = 360;
    const gap = 18;
    const cols = cards.length > 1 ? 2 : 1;
    const rows = Math.ceil(cards.length / cols);
    const width = cols * cardW + (cols - 1) * gap;
    const height = rows * cardH + (rows - 1) * gap;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const pictures = [];
    for (let index = 0; index < cards.length; index++) {
      const picture = await svgImage(cards[index], cardW, cardH);
      pictures.push(picture);
      const col = index % cols;
      const row = Math.floor(index / cols);
      const x = col * (cardW + gap) * scale;
      const y = row * (cardH + gap) * scale;
      ctx.drawImage(picture, x, y, cardW * scale, cardH * scale);
      ctx.strokeStyle = "#e0d3c2";
      ctx.strokeRect(x, y, cardW * scale, cardH * scale);
    }
    if (cards.length > 1) {
      const column = document.createElement("canvas");
      column.width = Math.round(cardW * scale);
      column.height = Math.round((cards.length * cardH + (cards.length - 1) * gap) * scale);
      const columnCtx = column.getContext("2d");
      columnCtx.fillStyle = "#ffffff";
      columnCtx.fillRect(0, 0, column.width, column.height);
      pictures.forEach((picture, index) => {
        const y = index * (cardH + gap) * scale;
        columnCtx.drawImage(picture, 0, y, cardW * scale, cardH * scale);
        columnCtx.strokeStyle = "#e0d3c2";
        columnCtx.strokeRect(0, y, cardW * scale, cardH * scale);
      });
      canvas.column = column;
    }
    return canvas;
  }

  async function captureAssemblySheet(job) {
    const many = ((job && job.openings) || []).length > 2;
    const width = many ? 1640 : 1100;
    const height = many ? 1040 : 1480;
    const host = document.createElement("div");
    host.className = "assembly-item sheet";
    host.style.cssText = "position:fixed;left:-20000px;top:0;width:" + width + "px;padding:0;border:0;";
    host.innerHTML = '<div class="stage"><div class="stage-main"></div></div>';
    document.body.appendChild(host);
    window.ZamerDraw.paintSheet(host, job, { width, height, fit: true });
    const stage = host.querySelector(".stage");
    stage.dataset.captureMain = "1";
    const canvas = await captureStage(stage);
    if (canvas) canvas.cuts = await captureCuts(stage);
    host.remove();
    return canvas;
  }

  function cropCanvas(canvas, pad) {
    if (!canvas) return null;
    const ctx = canvas.getContext("2d");
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = image.data;
    let minX = canvas.width;
    let minY = canvas.height;
    let maxX = 0;
    let maxY = 0;
    for (let y = 0; y < canvas.height; y++) {
      for (let x = 0; x < canvas.width; x++) {
        const i = (y * canvas.width + x) * 4;
        if (data[i] > 248 && data[i + 1] > 248 && data[i + 2] > 248) continue;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
    if (maxX <= minX || maxY <= minY) return canvas;
    const left = Math.max(0, minX - pad);
    const top = Math.max(0, minY - pad);
    const right = Math.min(canvas.width, maxX + pad);
    const bottom = Math.min(canvas.height, maxY + pad);
    const cropped = document.createElement("canvas");
    cropped.width = right - left;
    cropped.height = bottom - top;
    cropped.getContext("2d").drawImage(canvas, left, top, cropped.width, cropped.height, 0, 0, cropped.width, cropped.height);
    return cropped;
  }

  async function captureStage(stage) {
    const main = stage.querySelector(".stage-main") || stage;
    const svg = main.querySelector("svg");
    if (!svg) return null;
    const scrolled = stage.scrollLeft;
    stage.scrollLeft = 0;
    const mainOnly = stage.dataset.captureMain === "1";
    const mainWidth = main.clientWidth || stage.clientWidth || 340;
    const mainHeight = main.clientHeight || stage.clientHeight || 520;
    const width = mainOnly ? mainWidth : (Math.max(stage.clientWidth || 0, stage.scrollWidth || 0, mainWidth) || 340);
    const height = mainOnly ? mainHeight : (Math.max(stage.clientHeight || 0, stage.scrollHeight || 0, mainHeight) || 520);
    const scale = 2;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const origin = stage.getBoundingClientRect();
    const mainBox = main.getBoundingClientRect();
    const img = await svgImage(svg, mainWidth, mainHeight);
    ctx.drawImage(img, (mainBox.left - origin.left) * scale, (mainBox.top - origin.top) * scale, mainWidth * scale, mainHeight * scale);
    stage.querySelectorAll("input.dim").forEach((input) => {
      const box = input.getBoundingClientRect();
      const cx = (box.left + box.width / 2 - origin.left) * scale;
      const cy = (box.top + box.height / 2 - origin.top) * scale;
      const angle = (parseFloat(input.dataset.angle || "0") * Math.PI) / 180;
      const w = input.offsetWidth * scale;
      const h = input.offsetHeight * scale;
      const edge = input.classList.contains("edge");
      const span = input.classList.contains("span");
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      if (!span) {
        roundRect(ctx, -w / 2, -h / 2, w, h, 10);
        ctx.fillStyle = edge ? "#f8efe4" : "#ffffff";
        ctx.fill();
        ctx.strokeStyle = edge ? "#c47a3a" : "#e0d3c2";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.fillStyle = "#241c16";
      ctx.font = (span ? "600 28px" : edge ? "22px" : "26px") + ' "Avenir Next", "Segoe UI", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(input.value || input.placeholder || "", 0, 1);
      ctx.restore();
    });
    const views = mainOnly ? [] : [...stage.querySelectorAll(".cut-view svg")];
    for (const view of views) {
      const box = view.getBoundingClientRect();
      const picture = await svgImage(view, box.width || 160, box.height || 248);
      ctx.drawImage(
        picture,
        (box.left - origin.left) * scale,
        (box.top - origin.top) * scale,
        (box.width || 160) * scale,
        (box.height || 248) * scale
      );
    }
    stage.scrollLeft = scrolled;
    if (stage.dataset.sheetBreaks) {
      const parts = stage.dataset.sheetBreaks.split(",").map(Number).filter((value) => value > 0);
      let cursor = 0;
      canvas.breaks = parts.map((part) => {
        cursor += part * scale;
        return cursor;
      });
      if (!canvas.breaks.length || canvas.breaks[canvas.breaks.length - 1] < canvas.height) canvas.breaks.push(canvas.height);
    }
    return canvas;
  }

  function wrapLines(ctx, text, maxWidth) {
    const words = String(text || "").split(/\s+/).filter(Boolean);
    if (!words.length) return [""];
    const lines = [];
    let line = "";
    const pushChunk = (word) => {
      if (ctx.measureText(word).width <= maxWidth) {
        if (!line) line = word;
        else if (ctx.measureText(line + " " + word).width <= maxWidth) line += " " + word;
        else {
          lines.push(line);
          line = word;
        }
        return;
      }
      if (line) {
        lines.push(line);
        line = "";
      }
      let chunk = "";
      for (const ch of word) {
        if (ctx.measureText(chunk + ch).width <= maxWidth) chunk += ch;
        else {
          if (chunk) lines.push(chunk);
          chunk = ch;
        }
      }
      line = chunk;
    };
    words.forEach(pushChunk);
    if (line) lines.push(line);
    return lines;
  }

  const FORMATS = {
    portrait: { width: 1240, height: 1754 },
    landscape: { width: 1754, height: 1240 },
  };

  function Sheet() {
    this.pages = [];
    this.canvas = null;
    this.ctx = null;
    this.y = MARGIN;
    this.orientation = "portrait";
    this.addPage("portrait");
  }

  Sheet.prototype.contentWidth = function () {
    return this.canvas.width - MARGIN * 2;
  };

  Sheet.prototype.limit = function () {
    return this.canvas.height - MARGIN;
  };

  Sheet.prototype.addPage = function (orientation) {
    this.orientation = orientation || this.orientation || "portrait";
    const format = FORMATS[this.orientation] || FORMATS.portrait;
    const canvas = document.createElement("canvas");
    canvas.width = format.width;
    canvas.height = format.height;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, format.width, format.height);
    this.pages.push(canvas);
    this.canvas = canvas;
    this.ctx = ctx;
    this.y = MARGIN;
    ctx.fillStyle = "#6d6258";
    ctx.font = '22px "Avenir Next", "Segoe UI", sans-serif';
    ctx.fillText("АртОкна · замер мягких окон", MARGIN, this.y);
    this.y += 36;
  };

  Sheet.prototype.need = function (height) {
    if (this.y + height > this.limit()) this.addPage(this.orientation);
  };

  Sheet.prototype.title = function (text) {
    this.need(52);
    this.ctx.fillStyle = "#241c16";
    this.ctx.font = '500 40px Palatino, Georgia, serif';
    this.ctx.fillText(text, MARGIN, this.y + 8);
    this.y += 52;
  };

  Sheet.prototype.heading = function (text) {
    this.need(40);
    this.ctx.fillStyle = "#8d3c22";
    this.ctx.font = '600 28px "Avenir Next", "Segoe UI", sans-serif';
    this.ctx.fillText(text, MARGIN, this.y);
    this.y += 36;
  };

  Sheet.prototype.line = function (text, muted) {
    this.ctx.font = '26px "Avenir Next", "Segoe UI", sans-serif';
    const lines = wrapLines(this.ctx, text, this.contentWidth());
    this.need(lines.length * 34 + 6);
    this.ctx.fillStyle = muted ? "#6d6258" : "#241c16";
    lines.forEach((line) => {
      this.ctx.fillText(line, MARGIN, this.y);
      this.y += 34;
    });
    this.y += 4;
  };

  Sheet.prototype.image = function (canvas, maxHeight) {
    if (!canvas) return;
    const maxW = this.contentWidth();
    const scale = Math.min(maxW / canvas.width, maxHeight / canvas.height);
    const w = canvas.width * scale;
    const h = canvas.height * scale;
    this.need(h + 16);
    const x = MARGIN + (this.contentWidth() - w) / 2;
    this.ctx.drawImage(canvas, x, this.y, w, h);
    this.ctx.strokeStyle = "#e0d3c2";
    this.ctx.strokeRect(x, this.y, w, h);
    this.y += h + 20;
  };

  Sheet.prototype.fitWhole = function (canvas, reserve) {
    if (!canvas) return;
    const maxW = this.contentWidth();
    const maxH = Math.max(80, this.limit() - this.y - (reserve || 0));
    const scale = Math.min(maxW / canvas.width, maxH / canvas.height);
    const w = canvas.width * scale;
    const h = canvas.height * scale;
    const x = MARGIN + (maxW - w) / 2;
    this.ctx.drawImage(canvas, x, this.y, w, h);
    this.ctx.strokeStyle = "#e0d3c2";
    this.ctx.strokeRect(x, this.y, w, h);
    this.y += h + 36;
  };

  Sheet.prototype.fitSheet = function (canvas, reserve) {
    const cuts = canvas && canvas.cuts;
    const side = cuts && (cuts.column || cuts);
    if (canvas && side) {
      const maxW = this.contentWidth();
      const maxH = Math.max(80, this.limit() - this.y - (reserve || 0));
      const gap = 22;
      const drawScale = Math.min(maxW / canvas.width, maxH / canvas.height);
      const drawW = canvas.width * drawScale;
      const drawH = canvas.height * drawScale;
      const remain = maxW - drawW - gap;
      const cutScale = remain >= 300 ? Math.min(remain / side.width, drawH / side.height) : 0;
      if (cutScale >= 0.42) {
        const cutW = side.width * cutScale;
        const cutH = side.height * cutScale;
        let x = MARGIN + (maxW - (drawW + gap + cutW)) / 2;
        this.ctx.drawImage(canvas, x, this.y, drawW, drawH);
        this.ctx.strokeStyle = "#e0d3c2";
        this.ctx.strokeRect(x, this.y, drawW, drawH);
        this.ctx.drawImage(side, x + drawW + gap, this.y + (drawH - cutH) / 2, cutW, cutH);
        this.y += drawH + 36;
        return;
      }
    }
    this.fitWhole(canvas, reserve);
    if (!cuts) return;
    const need = Math.min(this.contentWidth() / cuts.width, 1) * cuts.height;
    if (this.y + Math.min(need, 220) > this.limit()) {
      this.addPage(this.orientation);
      this.title("Вырезы");
    }
    this.fitWhole(cuts, reserve);
  };

  Sheet.prototype.fitDrawings = function (items) {
    const drawings = (items || []).filter((item) => item && item.canvas);
    if (!drawings.length) return;
    const maxW = this.contentWidth();
    const maxH = this.limit() - this.y;
    const gap = 16;
    const captionH = 36;
    const rowScale = Math.min(...drawings.map((item) => {
      const slotW = (maxW - gap * (drawings.length - 1)) / drawings.length;
      return Math.min(slotW / item.canvas.width, (maxH - captionH) / item.canvas.height);
    }));
    const colNatural = drawings.reduce((sum, item) => {
      return sum + item.canvas.height * (maxW / item.canvas.width) + captionH;
    }, 0) + gap * (drawings.length - 1);
    const colFit = Math.min(1, maxH / colNatural);
    const colMin = Math.min(...drawings.map((item) => item.canvas.height * (maxW / item.canvas.width) * colFit));
    const rowMin = Math.min(...drawings.map((item) => item.canvas.height * rowScale));
    const useRow = drawings.length > 1 && rowMin >= colMin;
    if (useRow) {
      const slotW = (maxW - gap * (drawings.length - 1)) / drawings.length;
      let x = MARGIN;
      drawings.forEach((item) => {
        const w = item.canvas.width * rowScale;
        const h = item.canvas.height * rowScale;
        this.ctx.fillStyle = "#241c16";
        this.ctx.font = '600 24px "Avenir Next", "Segoe UI", sans-serif';
        this.ctx.textAlign = "center";
        this.ctx.fillText(item.title || "", x + slotW / 2, this.y + 24);
        this.ctx.textAlign = "left";
        const dx = x + (slotW - w) / 2;
        this.ctx.drawImage(item.canvas, dx, this.y + captionH, w, h);
        this.ctx.strokeStyle = "#e0d3c2";
        this.ctx.strokeRect(dx, this.y + captionH, w, h);
        x += slotW + gap;
      });
      const tallest = Math.max(...drawings.map((item) => item.canvas.height * rowScale));
      this.y += captionH + tallest + 20;
      return;
    }
    drawings.forEach((item, index) => {
      const natural = maxW / item.canvas.width;
      const w = item.canvas.width * natural * colFit;
      const h = item.canvas.height * natural * colFit;
      this.ctx.fillStyle = "#241c16";
      this.ctx.font = '600 24px "Avenir Next", "Segoe UI", sans-serif';
      this.ctx.fillText(item.title || "", MARGIN, this.y + 24);
      const dx = MARGIN + (maxW - w) / 2;
      this.ctx.drawImage(item.canvas, dx, this.y + captionH, w, h);
      this.ctx.strokeStyle = "#e0d3c2";
      this.ctx.strokeRect(dx, this.y + captionH, w, h);
      this.y += captionH + h + (index < drawings.length - 1 ? gap : 20);
    });
  };

  async function photoCanvas(src) {
    if (!src) return null;
    const img = await loadImage(src);
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 900 / img.width);
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas;
  }

  function jpegFromDataUrl(canvas) {
    const raw = atob(canvas.toDataURL("image/jpeg", 0.86).split(",")[1]);
    const out = new Uint8Array(raw.length);
    for (let at = 0; at < raw.length; at++) out[at] = raw.charCodeAt(at);
    return out;
  }

  function canvasJpeg(canvas) {
    return new Promise((resolve, reject) => {
      const fallback = () => {
        try { resolve(jpegFromDataUrl(canvas)); }
        catch (error) { reject(error); }
      };
      try {
        canvas.toBlob((blob) => {
          if (!blob) {
            fallback();
            return;
          }
          blob.arrayBuffer().then((buffer) => resolve(new Uint8Array(buffer)), fallback);
        }, "image/jpeg", 0.86);
      } catch (error) {
        fallback();
      }
    });
  }

  function buildPdf(pages) {
    const encoder = new TextEncoder();
    const chunks = [];
    let offset = 0;
    const offsets = [0];

    function add(bytes) {
      chunks.push(bytes);
      offset += bytes.length;
    }
    function addText(text) {
      add(encoder.encode(text));
    }
    function startObj(id) {
      offsets[id] = offset;
      addText(id + " 0 obj\n");
    }

    addText("%PDF-1.4\n");
    const pageIds = [];
    let nextId = 3;
    const kids = [];
    pages.forEach((page) => {
      const pageId = nextId++;
      const imageId = nextId++;
      const contentId = nextId++;
      pageIds.push({ pageId, imageId, contentId, page });
      kids.push(pageId + " 0 R");
    });

    startObj(1);
    addText("<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
    startObj(2);
    addText("<< /Type /Pages /Kids [" + kids.join(" ") + "] /Count " + pages.length + " >>\nendobj\n");

    pageIds.forEach((item) => {
      const landscape = item.page.width > item.page.height;
      const pageW = landscape ? 841.89 : 595.28;
      const pageH = landscape ? 595.28 : 841.89;
      const content = "q " + pageW + " 0 0 " + pageH + " 0 0 cm /Im0 Do Q\n";
      const contentBytes = encoder.encode(content);
      startObj(item.pageId);
      addText("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + pageW + " " + pageH + "] /Resources << /XObject << /Im0 " + item.imageId + " 0 R >> >> /Contents " + item.contentId + " 0 R >>\nendobj\n");
      startObj(item.imageId);
      addText("<< /Type /XObject /Subtype /Image /Width " + item.page.width + " /Height " + item.page.height + " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + item.page.jpeg.length + " >>\nstream\n");
      add(item.page.jpeg);
      addText("\nendstream\nendobj\n");
      startObj(item.contentId);
      addText("<< /Length " + contentBytes.length + " >>\nstream\n");
      add(contentBytes);
      addText("endstream\nendobj\n");
    });

    const xref = offset;
    addText("xref\n0 " + nextId + "\n");
    addText("0000000000 65535 f \n");
    for (let id = 1; id < nextId; id++) {
      addText(String(offsets[id]).padStart(10, "0") + " 00000 n \n");
    }
    addText("trailer\n<< /Size " + nextId + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n");

    const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
    const out = new Uint8Array(total);
    let cursor = 0;
    chunks.forEach((chunk) => {
      out.set(chunk, cursor);
      cursor += chunk.length;
    });
    return new Blob([out], { type: "application/pdf" });
  }

  function fileName(job) {
    const bits = ["Замер"];
    if (job.contractNo) bits.push("договор " + job.contractNo);
    else if (job.address) bits.push(job.address);
    if (job.jobDate) bits.push(job.jobDate);
    return bits.join(" ").replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim() + ".pdf";
  }

  async function saveBlob(blob, name) {
    const file = new File([blob], name, { type: "application/pdf" });
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
    /* На iPhone надёжнее окно «Поделиться». На Android оно часто открывается вместо сохранения
       или не открывается вовсе, потому что сборка PDF уже заняла несколько секунд. */
    if (ios && navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: name });
        return { how: "share" };
      } catch (error) {
        if (error && error.name === "AbortError") return { how: "cancel" };
      }
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.rel = "noopener";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 120000);
    return { how: "download", url, name };
  }

  function openingNo(opening, index) {
    return String(index + 1);
  }

  function beamLine(opening) {
    const beamNames = { left: "слева", right: "справа", top: "сверху", bottom: "снизу" };
    const beamSides = (opening.beamSides || []).map((side) => beamNames[side] || side);
    return opening.kit === "да" ? (beamSides.length ? "да, " + beamSides.join(", ") : "да") : "нет";
  }

  function panelLine(calc, api) {
    return (calc.panelW ? api.mmToCm(calc.panelW) : "—") + " × " + (calc.panelH ? api.mmToCm(calc.panelH) : "—") + " см, " + calc.panelArea.toFixed(2).replace(".", ",") + " м²";
  }

  function descriptionIntro(job) {
    return "Плёнка: " + (job.film || "—") + ". Цвет окантовки: " + (job.edging || "не указан") + ".";
  }

  function descriptionColumns(job) {
    const columns = [
      { key: "no", title: "№", weight: 0.45 },
      { key: "name", title: "Проём", weight: 1.15 },
      { key: "shape", title: "Форма", weight: 1.05 },
      { key: "dims", title: "Размеры", weight: 1.7 },
      { key: "edging", title: "Окантовка", weight: 1.7 },
      { key: "skirt", title: "Юбка", weight: 0.95 },
      { key: "weights", title: "Утяж.", weight: 0.85 },
      { key: "beam", title: "Брус", weight: 1.05 },
      { key: "fasteners", title: "Крепёж", weight: 1.35 },
      { key: "cutouts", title: "Вырезы", weight: 1.45 },
      { key: "zips", title: "Молния", weight: 1.35 },
      { key: "rails", title: "Перила", weight: 1.25 },
      { key: "panel", title: "Полотно", weight: 1.35 },
    ];
    if (job.openings.some((opening) => opening.note)) columns.push({ key: "note", title: "Пометки", weight: 1.2 });
    return columns;
  }

  function descriptionRows(job, api) {
    const totals = api.jobTotals(job);
    return job.openings.map((opening, index) => {
      const info = api.describe(opening);
      const calc = api.openingCalc(opening, totals.overlapMm);
      return {
        no: openingNo(opening, index),
        name: opening.name || "Проём",
        shape: info.shape,
        dims: info.dims || "не указаны",
        edging: info.edging.charAt(0).toUpperCase() + info.edging.slice(1),
        skirt: info.skirt,
        weights: info.weights,
        beam: beamLine(opening),
        fasteners: info.fasteners,
        cutouts: info.cutouts,
        zips: info.zips,
        rails: info.rails || "нет",
        panel: panelLine(calc, api),
        note: opening.note || "",
      };
    });
  }

  function columnWidths(columns, total) {
    const sum = columns.reduce((acc, column) => acc + column.weight, 0);
    const widths = columns.map((column) => Math.floor(total * column.weight / sum));
    widths[widths.length - 1] += total - widths.reduce((acc, width) => acc + width, 0);
    return widths;
  }

  /* Самое длинное слово колонки помещается целиком, остаток ширины делится по весам. */
  function wordWidths(ctx, columns, rows, total, fontSize, pad) {
    const face = fontSize + 'px "Avenir Next", "Segoe UI", sans-serif';
    const longest = (text) => String(text || "—").split(/\s+/).reduce((max, word) => Math.max(max, ctx.measureText(word).width), 0);
    ctx.font = "600 " + face;
    const least = columns.map((column) => longest(column.title));
    ctx.font = face;
    rows.forEach((row) => columns.forEach((column, index) => {
      least[index] = Math.max(least[index], longest(row[column.key]));
    }));
    const base = least.map((value) => Math.ceil(value) + pad * 2 + 2);
    const rest = total - base.reduce((sum, value) => sum + value, 0);
    if (rest < 0) return null;
    const extra = columnWidths(columns, rest);
    return base.map((value, index) => value + extra[index]);
  }

  function measureTable(ctx, columns, rows, width, fontSize) {
    const pad = 8;
    const fitted = wordWidths(ctx, columns, rows, width, fontSize, pad);
    const widths = fitted || columnWidths(columns, width);
    const lineH = fontSize + 8;
    ctx.font = "600 " + fontSize + 'px "Avenir Next", "Segoe UI", sans-serif';
    const headerLines = columns.map((column, index) => wrapLines(ctx, column.title, widths[index] - pad * 2));
    const headerH = Math.max(...headerLines.map((lines) => lines.length)) * lineH + pad * 2;
    ctx.font = fontSize + 'px "Avenir Next", "Segoe UI", sans-serif';
    const measured = rows.map((row) => {
      const cells = columns.map((column, index) => wrapLines(ctx, row[column.key] || "—", widths[index] - pad * 2));
      const height = Math.max(fontSize + pad * 2, Math.max(...cells.map((lines) => lines.length)) * lineH + pad * 2);
      return { row, cells, height };
    });
    return { widths, headerLines, headerH, rows: measured, fontSize, lineH, pad, broken: !fitted };
  }

  function packTable(measured, available) {
    const pages = [];
    let current = [];
    let used = measured.headerH;
    measured.rows.forEach((row) => {
      if (current.length && used + row.height > available) {
        pages.push(current);
        current = [];
        used = measured.headerH;
      }
      current.push(row);
      used += row.height;
    });
    if (current.length) pages.push(current);
    return pages;
  }

  function chooseDescriptionLayout(job, api) {
    const ctx = document.createElement("canvas").getContext("2d");
    const columns = descriptionColumns(job);
    const rows = descriptionRows(job, api);
    const intro = descriptionIntro(job);
    const fonts = [22, 20, 18, 16];
    const candidates = [];
    ["landscape", "portrait"].forEach((orientation) => {
      const format = FORMATS[orientation];
      const contentW = format.width - MARGIN * 2;
      ctx.font = '26px "Avenir Next", "Segoe UI", sans-serif';
      const introH = wrapLines(ctx, intro, contentW).length * 34 + 4;
      const top = MARGIN + 36 + 52 + introH;
      const available = format.height - MARGIN - top;
      fonts.forEach((fontSize) => {
        const table = measureTable(ctx, columns, rows, contentW, fontSize);
        const tallest = Math.max(table.headerH, ...table.rows.map((row) => row.height));
        if (tallest > available) return;
        const pages = packTable(table, available);
        candidates.push({
          orientation,
          fontSize,
          table,
          pages,
          intro,
          introH,
          available,
          fitsOne: pages.length === 1,
        });
      });
    });
    candidates.sort((a, b) => {
      if (a.table.broken !== b.table.broken) return a.table.broken ? 1 : -1;
      if (a.fitsOne !== b.fitsOne) return a.fitsOne ? -1 : 1;
      if (a.pages.length !== b.pages.length) return a.pages.length - b.pages.length;
      if (a.fontSize !== b.fontSize) return b.fontSize - a.fontSize;
      if (a.orientation !== b.orientation) return a.orientation === "landscape" ? -1 : 1;
      return 0;
    });
    if (candidates.length) return candidates[0];
    const orientation = "landscape";
    const format = FORMATS[orientation];
    const contentW = format.width - MARGIN * 2;
    ctx.font = '26px "Avenir Next", "Segoe UI", sans-serif';
    const introH = wrapLines(ctx, intro, contentW).length * 34 + 4;
    const top = MARGIN + 36 + 52 + introH;
    const available = format.height - MARGIN - top;
    const table = measureTable(ctx, columns, rows, contentW, 16);
    return { orientation, fontSize: 16, table, pages: packTable(table, available), intro, introH, available, fitsOne: false };
  }

  function drawTablePage(sheet, layout, rows) {
    const table = layout.table;
    const x0 = MARGIN;
    let y = sheet.y;
    const width = table.widths.reduce((sum, value) => sum + value, 0);
    sheet.ctx.fillStyle = "#f4efe6";
    sheet.ctx.fillRect(x0, y, width, table.headerH);
    sheet.ctx.strokeStyle = "#c9b8a4";
    sheet.ctx.lineWidth = 1.5;
    sheet.ctx.strokeRect(x0, y, width, table.headerH);
    let x = x0;
    sheet.ctx.fillStyle = "#241c16";
    sheet.ctx.font = "600 " + table.fontSize + 'px "Avenir Next", "Segoe UI", sans-serif';
    table.headerLines.forEach((lines, index) => {
      if (index) {
        sheet.ctx.beginPath();
        sheet.ctx.moveTo(x, y);
        sheet.ctx.lineTo(x, y + table.headerH);
        sheet.ctx.stroke();
      }
      lines.forEach((line, lineIndex) => {
        sheet.ctx.fillText(line, x + table.pad, y + table.pad + table.fontSize + lineIndex * table.lineH);
      });
      x += table.widths[index];
    });
    y += table.headerH;
    rows.forEach((item, rowIndex) => {
      sheet.ctx.fillStyle = rowIndex % 2 ? "#fffdf9" : "#ffffff";
      sheet.ctx.fillRect(x0, y, width, item.height);
      sheet.ctx.strokeStyle = "#e0d3c2";
      sheet.ctx.strokeRect(x0, y, width, item.height);
      let cellX = x0;
      sheet.ctx.fillStyle = "#241c16";
      sheet.ctx.font = table.fontSize + 'px "Avenir Next", "Segoe UI", sans-serif';
      item.cells.forEach((lines, index) => {
        if (index) {
          sheet.ctx.beginPath();
          sheet.ctx.moveTo(cellX, y);
          sheet.ctx.lineTo(cellX, y + item.height);
          sheet.ctx.stroke();
        }
        lines.forEach((line, lineIndex) => {
          sheet.ctx.fillText(line, cellX + table.pad, y + table.pad + table.fontSize + lineIndex * table.lineH);
        });
        cellX += table.widths[index];
      });
      y += item.height;
    });
    sheet.y = y + 36;
  }

  function drawCostTable(sheet, totals, api) {
    const items = totals.costItems || [];
    if (!items.length) {
      (totals.costLines || []).forEach((line) => sheet.line(line));
      return;
    }
    const columns = [
      { key: "name", title: "Позиция", weight: 2.2 },
      { key: "qty", title: "Кол-во", weight: 0.8 },
      { key: "price", title: "Цена", weight: 0.9 },
      { key: "sum", title: "Сумма", weight: 0.9 },
    ];
    const rows = items.map((item) => ({ name: item.name, qty: item.qty, price: item.price, sum: item.sum }));
    rows.push({
      name: "Итого",
      qty: "",
      price: "",
      sum: totals.estimate == null ? "—" : api.money(totals.estimate),
    });
    const table = measureTable(sheet.ctx, columns, rows, sheet.contentWidth(), 22);
    const height = table.headerH + table.rows.reduce((sum, row) => sum + row.height, 0) + 36;
    sheet.need(height);
    drawTablePage(sheet, { table: table }, table.rows);
  }

  function drawDescriptions(sheet, job, api) {
    const layout = chooseDescriptionLayout(job, api);
    layout.pages.forEach((rows, index) => {
      sheet.addPage(layout.orientation);
      sheet.title(index ? "Описание проёмов, продолжение" : "Описание проёмов");
      sheet.line(layout.intro, true);
      drawTablePage(sheet, layout, rows);
    });
    return layout;
  }

  async function drawPhotos(sheet, job) {
    for (let index = 0; index < job.openings.length; index++) {
      const opening = job.openings[index];
      if (!opening.photo) continue;
      const picture = await photoCanvas(opening.photo);
      if (!picture) continue;
      sheet.addPage("portrait");
      sheet.title(openingNo(opening, index) + ". " + (opening.name || "Проём") + ", фото");
      const maxH = Math.max(120, sheet.limit() - sheet.y - 20);
      sheet.image(picture, maxH);
    }
  }

  async function build(job, api) {
    const sheet = new Sheet();
    const totals = api.jobTotals(job);
    const many = job.openings.length > 2;
    sheet.title("Замер мягких окон");
    sheet.line("Договор № " + (job.contractNo || "—") + " от " + api.dateText(job.jobDate));
    sheet.line("Телефон: " + api.phoneText(job.phone));
    sheet.line("Адрес: " + (job.address || "—"));
    sheet.heading("Характеристики заказа");
    sheet.line("Плёнка: " + (job.film || "—"));
    sheet.line("Цвет окантовки: " + (job.edging || "не указан"));
    sheet.line("Тип точки креплений: " + api.fastenerText(job.fastener));
    sheet.line("Наличие бруса: " + api.beamText(job));
    if (many) {
      sheet.heading("Итог");
      sheet.line("Проёмов: " + job.openings.length);
      sheet.line("Чистая площадь, полотна с припуском: " + totals.panelArea.toFixed(2).replace(".", ",") + " м²");
      sheet.line("Расчётная площадь: " + totals.calcArea.toFixed(2).replace(".", ",") + " м²");
      sheet.line("Ремешки для рулона: " + totals.straps + " шт.");
      sheet.line("Основная стоимость");
      drawCostTable(sheet, totals, api);
      if (totals.estimate != null) sheet.line("Общая стоимость: " + api.money(totals.estimate) + (totals.costMissing ? ". Не все позиции вошли в сумму" : ""));
      if (totals.variantRows && totals.variantRows.length) {
        sheet.line("Все варианты стоимости");
        if (totals.variantNote) sheet.line(totals.variantNote, true);
        totals.variantRows.forEach((row) => sheet.line(row.title + ". " + row.detail + ". Изготовление: " + row.makeText + ". Итого: " + row.totalText));
      }
    }
    if (api.sketchCanvas && api.hasSketch) {
      sheet.addPage("portrait");
      sheet.title("Эскиз объекта");
      sheet.image(api.sketchCanvas, 1100);
    }
    if (many) {
      if (api.assembly && api.assembly.length && api.assembly[0].canvas) {
        sheet.addPage("landscape");
        sheet.title("Чертёж в сборе");
        sheet.fitSheet(api.assembly[0].canvas, 80);
        sheet.line("Ремешки для рулона: " + totals.straps + " шт.");
      }
      drawDescriptions(sheet, job, api);
      await drawPhotos(sheet, job);
    } else {
      if (api.assembly && api.assembly.length && api.assembly[0].canvas) {
        sheet.addPage("portrait");
        sheet.title("Чертёж в сборе");
        sheet.fitSheet(api.assembly[0].canvas, 80);
      }
      sheet.line("Ремешки для рулона: " + totals.straps + " шт.");
      sheet.heading("Итог");
      sheet.line("Проёмов: " + job.openings.length);
      sheet.line("Чистая площадь, полотна с припуском: " + totals.panelArea.toFixed(2).replace(".", ",") + " м²");
      sheet.line("Расчётная площадь: " + totals.calcArea.toFixed(2).replace(".", ",") + " м²");
      sheet.line("Ремешки для рулона: " + totals.straps + " шт.");
      sheet.line("Основная стоимость");
      drawCostTable(sheet, totals, api);
      if (totals.estimate != null) sheet.line("Общая стоимость: " + api.money(totals.estimate) + (totals.costMissing ? ". Не все позиции вошли в сумму" : ""));
      if (totals.variantRows && totals.variantRows.length) {
        sheet.line("Все варианты стоимости");
        if (totals.variantNote) sheet.line(totals.variantNote, true);
        totals.variantRows.forEach((row) => sheet.line(row.title + ". " + row.detail + ". Изготовление: " + row.makeText + ". Итого: " + row.totalText));
      }

      for (let index = 0; index < job.openings.length; index++) {
        const opening = job.openings[index];
        const drawing = await captureOpening(opening);
        const info = api.describe(opening);
        const calc = api.openingCalc(opening, totals.overlapMm);
        sheet.addPage("portrait");
        sheet.title(openingNo(opening, index) + ". " + (opening.name || "Проём"));
        sheet.line("Форма: " + info.shape);
        sheet.image(drawing, 980);
        sheet.heading("Характеристики проёма");
        sheet.line("Размеры: " + (info.dims || "не указаны"));
        sheet.line(info.edging.charAt(0).toUpperCase() + info.edging.slice(1));
        sheet.line("Юбка: " + info.skirt);
        sheet.line("Утяжелитель: " + info.weights);
        sheet.line("Брус: " + beamLine(opening));
        sheet.line("Крепёж: " + info.fasteners);
        sheet.line("Вырезы: " + info.cutouts);
        sheet.line("Молния: " + info.zips);
        sheet.line("Перила: " + (info.rails || "нет"));
        sheet.line("Полотно: " + panelLine(calc, api));
        if (opening.note) sheet.line("Пометки: " + opening.note);
        if (opening.photo) {
          sheet.heading("Фото проёма");
          sheet.image(await photoCanvas(opening.photo), 520);
        }
      }
    }

    if (api.preview) window.__zamerPdfPreview = sheet.pages;
    const pages = [];
    for (const canvas of sheet.pages) {
      pages.push({ width: canvas.width, height: canvas.height, jpeg: await canvasJpeg(canvas) });
    }
    return { blob: buildPdf(pages), name: fileName(job), pages: pages.length, sizes: pages.map((page) => [page.width, page.height]) };
  }

  window.ZamerPdf = { build, saveBlob, captureStage, captureAssemblySheet };
})();
