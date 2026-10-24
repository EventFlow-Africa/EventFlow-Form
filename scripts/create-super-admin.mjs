import { cert, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore } from "firebase-admin/firestore";

const email = (process.argv[2] || "").trim().toLowerCase();
if (!email) {
  console.error("Usage: node --env-file=.env.local scripts/create-super-admin.mjs <email>");
  process.exit(1);
}

initializeApp({
  credential: cert({
    projectId: process.env.FIREBASE_PROJECT_ID,
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    privateKey: (process.env.FIREBASE_PRIVATE_KEY || "").replace(/\\n/g, "\n"),
  }),
});

const user = await getAuth().getUserByEmail(email);
await getFirestore().collection("admins").doc(user.uid).set(
  {
    email,
    name: user.displayName || "",
    role: "super_admin",
    status: "active",
    invitedBy: "script",
    createdAt: FieldValue.serverTimestamp(),
  },
  { merge: true },
);
console.log(`Done. ${email} is now a super admin.`);