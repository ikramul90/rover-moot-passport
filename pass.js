import { db, doc, getDoc, serverTimestamp } from "./firebase.js";
import { writeBatch } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {
  $, rnd, normalizePassportNo, fitCard, openFull, exportPdf, exportPng, withTimeout, setMsg
} from "./common.js";
import { buildPass, PASS_SIZE } from "./cards.js";

const input = $("#no");
const fit = $("#fit"), scaler = $("#scaler"), fullBtn = $("#full"), tip = $("#tip");
let current = null; // { passport, ticket }

// Fill the box from the link (?no=...) or from the last passport made on this device.
const fromLink = new URLSearchParams(location.search).get("no");
let remembered = "";
try { remembered = localStorage.getItem("rm26_last") || ""; } catch (_) { /* ignore */ }
input.value = fromLink || remembered;

fitCard(fit, scaler, PASS_SIZE.w, PASS_SIZE.h, (s) => {
  fullBtn.hidden = s >= 0.98;
  tip.hidden = s >= 0.98 || !current;
});

function newTicket() {
  return {
    flight: "BG " + String(rnd(1000)).padStart(3, "0"),
    gate: "ABCDEFGH"[rnd(8)] + (1 + rnd(9)),
    seat: (1 + rnd(30)) + "ABCDEF"[rnd(6)]
  };
}

// Creates the ticket once. The seat is reserved in the same step, so two people never share a seat.
async function getOrCreateTicket(no) {
  const passRef = doc(db, "passes", no);
  const existing = await withTimeout(getDoc(passRef));
  if (existing.exists()) return existing.data();

  for (let i = 0; i < 15; i++) {
    const t = newTicket();
    const batch = writeBatch(db);
    batch.set(doc(db, "seats", `${t.flight.replace(" ", "")}_${t.seat}`), { passportNo: no });
    batch.set(passRef, { ...t, date: "2026-12-19", createdAt: serverTimestamp() });
    try {
      await withTimeout(batch.commit());
      return t;
    } catch (err) {
      if (/Timed out/.test(err.message)) throw err;
      // Seat taken, or another tab just made this pass. Use it if it exists, otherwise try again.
      const again = await withTimeout(getDoc(passRef));
      if (again.exists()) return again.data();
    }
  }
  throw new Error("Could not create your pass. Please try again in a moment.");
}

$("#form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const no = normalizePassportNo(input.value);
  if (!no) { setMsg($("#msg"), "That does not look like a passport number. It looks like RMT-2026-123456.", "error"); return; }

  const btn = $("#go");
  btn.disabled = true;
  setMsg($("#msg"), "Looking up your passport...");
  $("#out").hidden = true;

  try {
    const snap = await withTimeout(getDoc(doc(db, "passports", no)));
    if (!snap.exists()) {
      setMsg($("#msg"), "No passport found with this number. Check it and try again.", "error");
      btn.disabled = false;
      return;
    }
    const passport = { ...snap.data(), passportNo: no };
    const ticket = await getOrCreateTicket(no);

    current = { passport, ticket };
    input.value = no;
    scaler.replaceChildren(buildPass(passport, ticket));
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => scaler.replaceChildren(buildPass(passport, ticket)));
    $("#out").hidden = false;
    tip.hidden = fullBtn.hidden;
    setMsg($("#msg"), "Your boarding pass is ready.");
    try { localStorage.setItem("rm26_last", no); } catch (_) { /* ignore */ }
    fit.dispatchEvent(new Event("resize"));
    $("#out").scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (err) {
    setMsg($("#msg"), err.message || "Something went wrong. Try again.", "error");
  }
  btn.disabled = false;
});

fullBtn.addEventListener("click", () => current && openFull(() => buildPass(current.passport, current.ticket)));

$("#download").addEventListener("click", async () => {
  if (!current) return;
  const b = $("#download");
  b.disabled = true;
  b.textContent = "Preparing PDF...";
  try {
    await exportPdf(() => buildPass(current.passport, current.ticket), PASS_SIZE.w, PASS_SIZE.h, `BoardingPass-${current.passport.passportNo}.pdf`);
    setMsg($("#msg2"), "");
  } catch (err) {
    setMsg($("#msg2"), err.message, "error");
  }
  b.disabled = false;
  b.textContent = "Download boarding pass PDF";
});

$("#downloadPng").addEventListener("click", async () => {
  if (!current) return;
  const b = $("#downloadPng");
  b.disabled = true;
  b.textContent = "Preparing PNG...";
  try {
    await exportPng(() => buildPass(current.passport, current.ticket), `BoardingPass-${current.passport.passportNo}.png`);
    setMsg($("#msg2"), "");
  } catch (err) {
    setMsg($("#msg2"), err.message, "error");
  }
  b.disabled = false;
  b.textContent = "Download boarding pass PNG";
});

// If we arrived from the passport page, look it up straight away.
if (fromLink && normalizePassportNo(fromLink)) $("#form").requestSubmit();