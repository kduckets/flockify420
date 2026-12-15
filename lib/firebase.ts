import { initializeApp, getApps } from "firebase/app";
import { getAuth } from "firebase/auth";
import { restoreAuthFromCookie } from "@/lib/authCookie";

const firebaseConfig = {
  apiKey:            process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain:        process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  databaseURL:       process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL,
  projectId:         process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket:     process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
};

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
// Must run before getAuth() reads persisted state.
restoreAuthFromCookie(firebaseConfig.apiKey, app.name);
export const auth = getAuth(app);
