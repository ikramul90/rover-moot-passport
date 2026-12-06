// Builds the passport card and the boarding pass card as HTML elements.
// Both are fixed-size designs; the pages scale them to fit small screens.
import { esc, fmtDate, mrz, qrDataUrl, verifyUrl, barcodeSVG } from "./common.js";

export const PASSPORT_SIZE = { w: 640, h: 670 };
export const PASS_SIZE = { w: 760, h: 440 };

let uid = 0;

const up = (s) => esc(String(s || "").toUpperCase());
const dash = (s) => (s ? up(s) : "&ndash;");
// Pick a font size by text length: sizes = [[maxLength, px], ...]
const pick = (text, sizes) => {
  const n = String(text || "").length;
  return (sizes.find(([max]) => n <= max) || sizes[sizes.length - 1])[1];
};
const safePhoto = (p) => typeof p === "string" && /^data:image\/(jpeg|png|webp);base64,/.test(p);

function rosette(size, color) {
  let s = "";
  for (let i = 0; i < 12; i++) s += `<ellipse cx="120" cy="120" rx="100" ry="38" transform="rotate(${i * 15} 120 120)"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="${size}" height="${size}" fill="none" stroke="${color}" stroke-width="1.2" stroke-opacity=".4">${s}<circle cx="120" cy="120" r="100"/><circle cx="120" cy="120" r="72"/></svg>`;
}

function stamp(color, size) {
  const id = "arc" + ++uid;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${size}" height="${size}" viewBox="0 0 200 200">
    <defs><path id="${id}" d="M100,100 m-72,0 a72,72 0 1,1 144,0 a72,72 0 1,1 -144,0"/></defs>
    <circle cx="100" cy="100" r="95" fill="none" stroke="${color}" stroke-width="5"/>
    <circle cx="100" cy="100" r="88" fill="none" stroke="${color}" stroke-width="1.5"/>
    <circle cx="100" cy="100" r="52" fill="none" stroke="${color}" stroke-width="2"/>
    <text font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="14" fill="${color}" textLength="440" lengthAdjust="spacing">
      <textPath href="#${id}" xlink:href="#${id}">12TH NATIONAL ROVER MOOT 2026 &#9733; ARRIVAL &#9733; </textPath>
    </text>
    <g font-family="Arial, Helvetica, sans-serif" font-weight="700" fill="${color}" text-anchor="middle">
      <text x="100" y="86" font-size="15">ARRIVED</text>
      <text x="100" y="114" font-size="27">19 DEC</text>
      <text x="100" y="134" font-size="16">2026</text>
    </g>
  </svg>`;
}

const SILHOUETTE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 130" width="100%" height="100%"><rect width="100" height="130" fill="#dcebe3"/><circle cx="50" cy="46" r="20" fill="#9fc1b1"/><path d="M12 130c0-30 16-46 38-46s38 16 38 46z" fill="#9fc1b1"/></svg>`;

// ------------------------------------------------------------------ PASSPORT
export function buildPassport(d) {
  const el = document.createElement("div");
  el.className = "pp";
  const no = d.passportNo || "RMT-2026-######";
  const [line1, line2] = mrz({ name: d.name, passportNo: no, bsId: d.bsId, issueDate: d.issueDate });
  const qr = qrDataUrl(verifyUrl(d.passportNo || "RMT-2026-000000"));
  const sex = d.sex ? d.sex.toUpperCase() : "";
  const photo = safePhoto(d.photo)
    ? `<img class="pp-photo" src="${d.photo}" alt="">`
    : `<div class="pp-photo pp-nophoto">${SILHOUETTE}</div>`;

  const f = (cls, label, value, px) =>
    `<div class="${cls}"><span>${label}</span><b style="font-size:${px}px">${dash(value)}</b></div>`;
  const half = (v) => pick(v, [[9, 16], [13, 14], [99, 12.5]]);

  el.innerHTML = `
    <div class="pp-topbg"></div>
    <div class="pp-fold"></div>
    <div class="pp-no-v">${esc(no)}</div>

    <div class="pp-seal pp-seal-top">${rosette(250, "#006a4e")}<img src="moot-logo.png" alt=""></div>
    <img class="pp-seal pp-seal-mid" src="scout-emblem.png" alt="">

    <div class="pp-qr"><img src="${qr}" alt=""><span>SCAN TO VERIFY</span></div>
    <img class="pp-prep" src="prepared-by.png" alt="">
    <div class="pp-stamp">${stamp("#b42a2f", 190)}</div>
    <div class="pp-sig"><img src="signature.png" alt=""><i></i><span>Authorized Signature</span></div>

    <div class="pp-head">
      <small>12th NATIONAL ROVER MOOT - 2026</small>
      <h2>PASSPORT</h2>
    </div>
    <img class="pp-logo" src="moot-logo.png" alt="">

    ${photo}
    <div class="pp-pn"><span>Passport no.</span><b>${esc(no)}</b></div>

    <div class="pp-fields">
      ${f("full", "Name", d.name, pick(d.name, [[20, 19], [30, 16], [99, 14]]))}
      ${f("full", "Unit", d.unit, pick(d.unit, [[34, 16], [52, 13.5], [99, 12]]))}
      ${f("", "Sex", sex, half(sex))}
      ${f("", "District", d.district, pick(d.district, [[13, 16], [18, 14], [99, 12.5]]))}
      ${f("", "Date of issue", fmtDate(d.issueDate), 14.5)}
      ${f("", "Type", d.type, half(d.type))}
      ${f("", "Valid until", fmtDate(d.validUntil), 14.5)}
      ${f("", "BS ID", d.bsId, half(d.bsId))}
    </div>

    <div class="pp-mrz"><div>${esc(line1)}</div><div>${esc(line2)}</div></div>
  `;
  return el;
}

// -------------------------------------------------------------- BOARDING PASS
function airportCode(district) {
  const first = String(district || "").split(",")[0].replace(/[^A-Za-z]/g, "").toUpperCase();
  return first.slice(0, 3).padEnd(3, "X") || "BGD";
}

const PLANE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="34" height="34"><path transform="rotate(90 12 12)" d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z" fill="#d93a3f"/></svg>`;

export function buildPass(p, t) {
  // p = passport data, t = ticket data { flight, gate, seat }
  const el = document.createElement("div");
  el.className = "bp";
  const from = airportCode(p.district);
  const date = "19 DEC 2026";
  const seed = p.passportNo + t.flight + t.seat;

  const fld = (label, value, x, y, w, px = 19, cls = "") =>
    `<div class="f${cls ? " " + cls : ""}" style="left:${x}px;top:${y}px;width:${w}px"><span>${label}</span><b style="font-size:${px}px">${up(value)}</b></div>`;

  el.innerHTML = `
    <img class="bp-map" src="bd-map.png" alt="">
    <img class="bp-emb-bg" src="scout-emblem.png" alt="">

    <div class="bp-band">
      <img class="bp-logo" src="moot-logo.png" alt="">
      <div class="bp-title"><small>12th NATIONAL ROVER MOOT - 2026</small><b>BOARDING PASS</b></div>
      <div class="bp-stubtitle"><small>ROVER MOOT 2026</small><b>BOARDING PASS</b></div>
    </div>

    ${fld("Passenger name", p.name, 24, 112, 232, pick(p.name, [[16, 20], [26, 17], [99, 14]]))}
    ${fld("Flight", t.flight, 270, 112, 86)}
    ${fld("Date", date, 366, 112, 116, 17)}
    ${fld("Seat", t.seat, 484, 112, 50)}

    <div class="f" style="left:24px;top:176px;width:150px"><span>From</span><em>${esc(from)}</em><u>${up(p.district)}</u></div>
    <div class="bp-route">${PLANE}</div>
    <div class="f" style="left:384px;top:176px;width:150px"><span>To</span><em>RMP</em><u>ROVER MOOT, PURBACHAL</u></div>

    ${fld("Unit", p.unit, 24, 292, 276, pick(p.unit, [[30, 16], [99, 13]]))}
    ${fld("Type", p.type, 312, 292, 114, pick(p.type, [[11, 15], [99, 13.5]]))}
    ${fld("Sex", p.sex, 438, 292, 96, 15, "nw")}

    ${fld("Gate", t.gate, 24, 352, 58)}
    ${fld("Boarding time", "09:00 AM", 92, 352, 112, 16)}
    ${fld("Departure", "09:30 AM", 214, 352, 112, 16)}
    ${fld("BS ID", p.bsId, 336, 352, 100, pick(p.bsId, [[8, 16], [99, 13.5]]), "nw")}

    <div class="bp-bar" style="left:24px;top:402px">${barcodeSVG(seed, 400, 26, "#2a1214")}</div>
    <div class="bp-stamp">${stamp("#0a5a43", 96)}</div>

    <div class="bp-cut"></div>
    <div class="f s" style="left:562px;top:112px;width:178px"><span>Passenger name</span><b style="font-size:${pick(p.name, [[14, 17], [99, 14]])}px">${up(p.name)}</b></div>
    <div class="f s" style="left:562px;top:168px;width:178px"><span>From &rarr; To</span><b style="font-size:26px">${esc(from)} &rarr; RMP</b></div>
    <div class="f s" style="left:562px;top:222px;width:178px"><span>Flight &middot; Date</span><b style="font-size:15px">${esc(t.flight)} &middot; ${date}</b></div>
    <div class="f s" style="left:562px;top:268px;width:178px"><span>Boarding &middot; Departure</span><b style="font-size:15px">09:00 AM &middot; 09:30 AM</b></div>
    <div class="f s" style="left:562px;top:314px;width:178px"><span>Gate &middot; Seat</span><b style="font-size:20px">${up(t.gate)} &middot; ${up(t.seat)}</b></div>
    <div class="bp-bar" style="left:562px;top:380px">${barcodeSVG(seed + "s", 176, 38, "#2a1214")}</div>
  `;
  return el;
}
