import { db, doc, getDoc } from "./firebase.js";
import { $, esc, fmtDate, todayLocal, normalizePassportNo, withTimeout, setMsg } from "./common.js";

const input = $("#no");
const box = $("#vr");

const row = (label, value, full = false) =>
  `<div${full ? ' class="full"' : ""}><dt>${label}</dt><dd>${esc(value) || "&ndash;"}</dd></div>`;

function show(html, bad = false) {
  box.className = "vr" + (bad ? " bad" : "");
  box.innerHTML = html;
  box.hidden = false;
}

async function verify(raw) {
  const no = normalizePassportNo(raw);
  box.hidden = true;
  if (!no) {
    setMsg($("#msg"), "That does not look like a passport number. It looks like RMT-2026-123456.", "error");
    return;
  }
  const btn = $("#go");
  btn.disabled = true;
  setMsg($("#msg"), "Checking...");

  try {
    const snap = await withTimeout(getDoc(doc(db, "passports", no)));
    if (!snap.exists()) {
      setMsg($("#msg"), "");
      show(`<div class="vr-top"><span class="vr-icon">!</span><div><h2>Not found</h2><p>No passport matches ${esc(no)}. Check the number and try again.</p></div></div>`, true);
      return;
    }
    const d = snap.data();
    const pass = await withTimeout(getDoc(doc(db, "passes", no)));
    const expired = d.validUntil && d.validUntil < todayLocal();

    const passBlock = pass.exists()
      ? `<div class="vr-pass"><b>Boarding pass issued.</b> Flight ${esc(pass.data().flight)}, gate ${esc(pass.data().gate)}, seat ${esc(pass.data().seat)}, 19 DEC 2026.</div>`
      : `<div class="vr-pass"><b>No boarding pass yet.</b> This passport has not generated one.</div>`;

    setMsg($("#msg"), "");
    show(`
      <div class="vr-top">
        <span class="vr-icon">${expired ? "!" : "&#10003;"}</span>
        <div><h2>${expired ? "Passport expired" : "Valid passport"}</h2><p>${esc(no)}</p></div>
      </div>
      <dl>
        ${row("Name", d.name, true)}
        ${row("Unit", d.unit, true)}
        ${row("Sex", d.sex)}
        ${row("District", d.district)}
        ${row("Type", d.type)}
        ${row("BS ID", d.bsId)}
        ${row("Date of issue", fmtDate(d.issueDate))}
        ${row("Valid until", fmtDate(d.validUntil))}
      </dl>
      ${passBlock}
    `, !!expired);
    box.scrollIntoView({ behavior: "smooth", block: "nearest" });
  } catch (err) {
    setMsg($("#msg"), err.message || "Something went wrong. Try again.", "error");
  } finally {
    btn.disabled = false;
  }
}

$("#form").addEventListener("submit", (e) => { e.preventDefault(); verify(input.value); });

// The QR code on a passport opens this page with ?no=...
const fromLink = new URLSearchParams(location.search).get("no");
if (fromLink) { input.value = fromLink; verify(fromLink); }
