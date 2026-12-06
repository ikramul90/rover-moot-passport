// Shared Firebase connection. Every page imports from this file.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore, doc, getDoc, setDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// TODO: paste YOUR config from Firebase Console > Project settings > Your apps
const firebaseConfig = {
  apiKey: "PASTE_HERE",
  authDomain: "PASTE_HERE",
  projectId: "PASTE_HERE",
  storageBucket: "PASTE_HERE",
  messagingSenderId: "PASTE_HERE",
  appId: "PASTE_HERE"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export { doc, getDoc, setDoc, serverTimestamp };

// Look up one passport by its number. Returns the data, or null if not found.
export async function getPassport(passportNo) {
  const snap = await getDoc(doc(db, "passports", passportNo.trim().toUpperCase()));
  return snap.exists() ? snap.data() : null;
}
