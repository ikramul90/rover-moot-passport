// Shared helpers used by the passport, boarding pass and verify pages.

export const $ = (sel, root = document) => root.querySelector(sel);

// Escape text before putting it into HTML (data comes from users).
export function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
}

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

// "2026-12-05" -> "05 DEC 2026"
export function fmtDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
  return m ? `${m[3]} ${MONTHS[+m[2] - 1]} ${m[1]}` : "";
}

// "2026-12-05" -> "261205"
export function yymmdd(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
  return m ? m[1].slice(2) + m[2] + m[3] : "000000";
}

export function todayLocal() {
  return new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export function rnd(n) {
  return crypto.getRandomValues(new Uint32Array(1))[0] % n;
}

// RMT-2026-483920
export function genPassportNo() {
  return "RMT-2026-" + String(100000 + rnd(900000));
}

// Accepts "rmt20264839 20", "RMT-2026-483920" etc. Returns standard form or "".
export function normalizePassportNo(input) {
  const m = /^RMT-?2026-?(\d{6})$/.exec(String(input || "").toUpperCase().replace(/\s+/g, ""));
  return m ? `RMT-2026-${m[1]}` : "";
}

export function verifyUrl(passportNo) {
  return new URL("verify.html?no=" + encodeURIComponent(passportNo), location.href).href;
}

// ---- Passport code lines (machine readable zone) ----
function mrzNames(name) {
  const parts = String(name).toUpperCase().replace(/[^A-Z ]/g, " ").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "";
  const first = parts[0];
  const last = parts.length > 1 ? parts[parts.length - 1] : "";
  const middle = parts.slice(1, -1).join("<");
  return [first, middle, last].filter(Boolean).join("<<");
}

export function mrz({ name, passportNo, bsId, issueDate }) {
  const pad = (s) => s.padEnd(44, "<").slice(0, 44);
  const line1 = pad("P<BGD" + mrzNames(name));
  const line2 = pad(
    String(passportNo).replace(/-/g, "") + "<" +
    String(bsId).toUpperCase().replace(/[^A-Z0-9]/g, "") + "BGD" + yymmdd(issueDate)
  );
  return [line1, line2];
}

// ---- QR code (library loaded as a normal script: window.qrcode) ----
export function qrDataUrl(text) {
  const qr = window.qrcode(0, "M");
  qr.addData(text);
  qr.make();
  return qr.createDataURL(5, 0);
}

// ---- Fake barcode drawn from a seed string ----
export function barcodeSVG(seed, w, h, color = "#222") {
  let x = 0, i = 0, bars = "";
  while (x < w) {
    const c = seed.charCodeAt(i % seed.length) + i * 7;
    const bw = 1 + (c % 3);
    bars += `<rect x="${x}" y="0" width="${bw}" height="${h}" fill="${color}"/>`;
    x += bw + 1 + ((c >> 2) % 3);
    i++;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${bars}</svg>`;
}

// ---- Photo: crop to a square and shrink so it fits in the database ----
export function resizePhoto(file, outW = 400, outH = 400) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = outW; canvas.height = outH;
      const ctx = canvas.getContext("2d");
      const scale = Math.max(outW / img.width, outH / img.height);
      const w = img.width * scale, h = img.height * scale;
      ctx.drawImage(img, (outW - w) / 2, (outH - h) / 2, w, h);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("This file is not an image.")); };
    img.src = url;
  });
}

// ---- Make a fixed-size card fit the screen (used for phones) ----
// wrap: outer box, scaler: inner box holding the card, w/h: card design size.
export function fitCard(wrap, scaler, w, h, onScale) {
  wrap.style.maxWidth = w + "px";
  scaler.style.width = w + "px";
  scaler.style.height = h + "px";
  const update = () => {
    const s = Math.min(1, wrap.clientWidth / w);
    scaler.style.transform = `scale(${s})`;
    wrap.style.height = Math.round(h * s) + "px";
    if (onScale) onScale(s);
  };
  new ResizeObserver(update).observe(wrap);
  update();
}

// ---- Full size viewer (so phone users can read every detail) ----
export function openFull(buildNode) {
  let dlg = document.getElementById("fullDlg");
  if (!dlg) {
    dlg = document.createElement("dialog");
    dlg.id = "fullDlg";
    dlg.className = "full-dlg";
    dlg.innerHTML = '<button class="full-close" type="button">Close</button><div class="full-body"></div>';
    dlg.querySelector(".full-close").addEventListener("click", () => dlg.close());
    document.body.appendChild(dlg);
  }
  const body = dlg.querySelector(".full-body");
  body.replaceChildren(buildNode());
  dlg.showModal();
}

// ---- Draw a card to a canvas (used by the PDF and PNG downloads) ----
async function capture(buildNode) {
  if (!window.html2canvas) throw new Error("Download tools did not load. Check your internet and reload.");
  if (document.fonts && document.fonts.ready) await document.fonts.ready;
  const holder = document.createElement("div");
  holder.style.cssText = "position:fixed;left:-10000px;top:0;";
  const node = buildNode();
  node.classList.add("flat");
  holder.appendChild(node);
  document.body.appendChild(holder);
  try {
    return await window.html2canvas(node, { scale: 2, backgroundColor: "#ffffff", useCORS: true });
  } finally {
    holder.remove();
  }
}

// ---- PDF download ----
export async function exportPdf(buildNode, w, h, filename) {
  if (!window.jspdf) throw new Error("PDF tools did not load. Check your internet and reload.");
  const canvas = await capture(buildNode);
  const pdf = new window.jspdf.jsPDF({
    unit: "px", format: [w, h], orientation: w > h ? "landscape" : "portrait", hotfixes: ["px_scaling"]
  });
  pdf.addImage(canvas.toDataURL("image/jpeg", 0.95), "JPEG", 0, 0, w, h);
  pdf.save(filename);
}

// ---- PNG download ----
export async function exportPng(buildNode, filename) {
  const canvas = await capture(buildNode);
  const blob = await new Promise((res) => canvas.toBlob(res, "image/png"));
  if (!blob) throw new Error("Could not create the image.");
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

// Reject if something takes too long (for example no internet).
export function withTimeout(promise, ms = 15000) {
  return Promise.race([
    promise,
    new Promise((_, rej) => setTimeout(() => rej(new Error("Timed out. Check your internet connection.")), ms))
  ]);
}

export function setMsg(el, text, kind = "") {
  el.textContent = text;
  el.className = "msg " + kind;
  el.hidden = !text;
}
