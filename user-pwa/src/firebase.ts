import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const envVal = (v: unknown, fallback: string) =>
  typeof v === "string" && v.trim().length > 0 ? v.trim() : fallback;

const stripTrailingSlash = (url: string) => url.replace(/\/+$/, "");

const firebaseConfig = {
  apiKey: envVal(import.meta.env.VITE_FIREBASE_API_KEY, "AIzaSyC1QYFbqx-BLyM5YNM76TBtYUZuwdG8O20"),
  authDomain: envVal(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN, "gen-lang-client-0057089952.firebaseapp.com"),
  projectId: envVal(import.meta.env.VITE_FIREBASE_PROJECT_ID, "gen-lang-client-0057089952"),
  storageBucket: envVal(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET, "gen-lang-client-0057089952.firebasestorage.app"),
  messagingSenderId: envVal(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID, "430527937322"),
  appId: envVal(import.meta.env.VITE_FIREBASE_APP_ID, "1:430527937322:android:f39cfa931b54e7b2203c53")
};

export const FIRESTORE_DATABASE_ID = envVal(
  import.meta.env.VITE_FIRESTORE_DATABASE_ID,
  "ai-studio-android-arenora-891d625d-9f90-452c-a3fe-59115b766898"
);

const explicitSiteOrigin = stripTrailingSlash(envVal(import.meta.env.VITE_NETLIFY_SITE_URL, ""));
const defaultFunctionsBase = explicitSiteOrigin
  ? `${explicitSiteOrigin}/.netlify/functions`
  : "/.netlify/functions";

export const FUNCTIONS_BASE_URL = stripTrailingSlash(
  envVal(
    import.meta.env.VITE_NETLIFY_FUNCTIONS_BASE_URL,
    envVal(import.meta.env.VITE_FUNCTIONS_BASE_URL, defaultFunctionsBase)
  )
);

export const PLACE_GAME_BET_URL = envVal(
  import.meta.env.VITE_PLACE_GAME_BET_URL,
  `${FUNCTIONS_BASE_URL}/placeGameBet`
);

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const storage = getStorage(app);
export const db = initializeFirestore(
  app,
  {
    localCache: persistentLocalCache({
      tabManager: persistentMultipleTabManager()
    })
  },
  FIRESTORE_DATABASE_ID
);
