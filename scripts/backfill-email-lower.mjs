import { cert, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

initializeApp({
  credential: cert({
    projectId: process.env.FIREBASE_PROJECT_ID,
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    privateKey: (process.env.FIREBASE_PRIVATE_KEY || "").replace(/\\n/g, "\n"),
  }),
});

const db = getFirestore();
const writer = db.bulkWriter();
const snap = await db.collection("users").get();
let changed = 0;
for (const doc of snap.docs) {
  const email = doc.get("email");
  if (typeof email === "string" && doc.get("emailLower") !== email.toLowerCase()) {
    writer.update(doc.ref, { emailLower: email.toLowerCase() });
    changed++;
  }
}
await writer.close();
console.log(`Done. Updated ${changed} of ${snap.size} users.`);