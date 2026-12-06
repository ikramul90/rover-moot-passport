// Shared Firebase connection. Every page imports from this file.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore, doc, getDoc, setDoc, serverTimestamp, increment
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// TODO: paste YOUR config from Firebase Console > Project settings > Your apps
const firebaseConfig = {
  apiKey: "AIzaSyCl9AIS8rFhg0LSuvZ27-Ds1XlGtzQyhmk",
  authDomain: "rover-moot-passport.firebaseapp.com",
  projectId: "rover-moot-passport",
  storageBucket: "rover-moot-passport.firebasestorage.app",
  messagingSenderId: "892830198357",
  appId: "1:892830198357:web:509d9933ef993cf41fc2dc"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export { doc, getDoc, setDoc, serverTimestamp, increment };

// Look up one passport by its number. Returns the data, or null if not found.
export async function getPassport(passportNo) {
  const snap = await getDoc(doc(db, "passports", passportNo.trim().toUpperCase()));
  return snap.exists() ? snap.data() : null;
}
