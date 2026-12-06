import { db, doc, setDoc, serverTimestamp, increment } from "./firebase.js";
import {
  $, genPassportNo, todayLocal, fmtDate, resizePhoto, fitCard, openFull, exportPdf, exportPng, withTimeout, setMsg
} from "./common.js";
import { buildPassport, PASSPORT_SIZE } from "./cards.js";

const form = $("#form");
const els = {
  name: $("#name"), unit: $("#unit"), sex: $("#sex"), type: $("#type"), district: $("#district"),
  bsid: $("#bsid"), issue: $("#issue"), until: $("#until"), photo: $("#photo")
};
const UNTIL = "2026-12-29"; // the same for everyone
const state = { photo: "", passportNo: "", saved: false, issueDate: todayLocal() };

els.issue.value = fmtDate(state.issueDate);
els.until.value = fmtDate(UNTIL);

function readData() {
  return {
    passportNo: state.passportNo,
    name: els.name.value.trim(),
    unit: els.unit.value.trim(),
    sex: els.sex.value,
    type: els.type.value,
    district: els.district.value.trim(),
    bsId: els.bsid.value.trim().toUpperCase(),
    issueDate: state.issueDate,
    validUntil: UNTIL,
    photo: state.photo
  };
}

// ---- Live preview, scaled to fit the screen ----
const fit = $("#fit"), scaler = $("#scaler"), fullBtn = $("#full");
fitCard(fit, scaler, PASSPORT_SIZE.w, PASSPORT_SIZE.h, (s) => { fullBtn.hidden = s >= 0.98; });

let queued = false;
function render() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    scaler.replaceChildren(buildPassport(readData()));
  });
}
form.addEventListener("input", render);
render();
// Redraw once fonts are ready so the preview uses the right typefaces.
if (document.fonts && document.fonts.ready) document.fonts.ready.then(render);

fullBtn.addEventListener("click", () => openFull(() => buildPassport(readData())));

// ---- Photo ----
els.photo.addEventListener("change", async () => {
  const file = els.photo.files[0];
  if (!file) return;
  try {
    state.photo = await resizePhoto(file);
    $("#thumb").style.backgroundImage = `url(${state.photo})`;
    setMsg($("#msg"), "");
    render();
  } catch (err) {
    state.photo = "";
    els.photo.value = "";
    setMsg($("#msg"), err.message, "error");
  }
});

// ---- Save ----
function validate() {
  const d = readData();
  if (!/[A-Za-z]/.test(d.name)) return "Write your name in English letters (A to Z).";
  if (!form.checkValidity()) { form.reportValidity(); return "Please fill in every field."; }
  if (!state.photo) return "Please add your photo.";
  return "";
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (state.saved) return;
  const problem = validate();
  if (problem) { setMsg($("#msg"), problem, "error"); return; }

  const btn = $("#submit");
  state.issueDate = todayLocal(); // use the real date at the moment of saving
  els.issue.value = fmtDate(state.issueDate);
  btn.disabled = true;
  setMsg($("#msg"), "Saving your passport...");

  const d = readData();
  let savedNo = "";
  try {
    // A new number is tried again if it is already taken.
    for (let i = 0; i < 8 && !savedNo; i++) {
      const no = genPassportNo();
      try {
        await withTimeout(setDoc(doc(db, "passports", no), {
          passportNo: no, name: d.name, unit: d.unit, sex: d.sex, type: d.type,
          district: d.district, bsId: d.bsId, issueDate: d.issueDate,
          validUntil: d.validUntil, photo: d.photo, createdAt: serverTimestamp()
        }));
        savedNo = no;
        // Update public total counter without exposing the passports list.
        setDoc(doc(db, "stats", "counts"), { passports: increment(1) }, { merge: true }).catch(() => {});
      } catch (err) {
        if (/Timed out/.test(err.message)) throw err;
      }
    }
    if (!savedNo) throw new Error("Could not save. Check your internet connection and try again.");
  } catch (err) {
    setMsg($("#msg"), err.message, "error");
    btn.disabled = false;
    return;
  }

  state.passportNo = savedNo;
  state.saved = true;
  try { localStorage.setItem("rm26_last", savedNo); } catch (_) { /* storage may be blocked */ }

  [...form.elements].forEach((x) => { x.disabled = true; });
  btn.textContent = "Passport saved";
  setMsg($("#msg"), "");
  $("#pnoText").textContent = savedNo;
  $("#toPass").href = "pass.html?no=" + encodeURIComponent(savedNo);
  $("#result").hidden = false;
  render();
  $("#result").scrollIntoView({ behavior: "smooth", block: "start" });
});

// ---- After saving ----
$("#copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(state.passportNo);
    $("#copy").textContent = "Copied";
  } catch (_) {
    setMsg($("#msg2"), "Could not copy. Select the number and copy it by hand.", "error");
  }
});

$("#download").addEventListener("click", async () => {
  const b = $("#download");
  b.disabled = true;
  b.textContent = "Preparing PDF...";
  try {
    await exportPdf(() => buildPassport(readData()), PASSPORT_SIZE.w, PASSPORT_SIZE.h, `Passport-${state.passportNo}.pdf`);
    setMsg($("#msg2"), "");
  } catch (err) {
    setMsg($("#msg2"), err.message, "error");
  }
  b.disabled = false;
  b.textContent = "Download passport PDF";
});

$("#downloadPng").addEventListener("click", async () => {
  const b = $("#downloadPng");
  b.disabled = true;
  b.textContent = "Preparing PNG...";
  try {
    await exportPng(() => buildPassport(readData()), `Passport-${state.passportNo}.png`);
    setMsg($("#msg2"), "");
  } catch (err) {
    setMsg($("#msg2"), err.message, "error");
  }
  b.disabled = false;
  b.textContent = "Download passport PNG";
});
