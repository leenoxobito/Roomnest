import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

const projectId = process.env.FIREBASE_PROJECT_ID;
const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
const encodedPrivateKey = process.env.FIREBASE_PRIVATE_KEY_BASE64;

if (!projectId || !clientEmail || !encodedPrivateKey) {
  throw new Error("Missing Firebase Admin environment variables.");
}

const privateKey = Buffer.from(encodedPrivateKey, "base64").toString("utf8");

const firebaseApp =
  getApps().length > 0
    ? getApps()[0]
    : initializeApp({
        credential: cert({
          projectId,
          clientEmail,
          privateKey,
        }),
      });

export const firebaseAdminAuth = getAuth(firebaseApp);
