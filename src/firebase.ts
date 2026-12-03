import { initializeApp } from "firebase/app";
import {
  initializeAnalytics,
  setDefaultEventParameters,
} from "firebase/analytics";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { embedEventParams } from "@/lib/embed-context";

const apiKey = import.meta.env.VITE_FIREBASE_API_KEY;
const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN;
const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;
const storageBucket = import.meta.env.VITE_FIREBASE_STORAGE_BUCKET;
const messagingSenderId = import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID;
const appId = import.meta.env.VITE_FIREBASE_APP_ID;
const measurementId = import.meta.env.VITE_FIREBASE_MEASUREMENT_ID;

const firebaseConfig = {
  apiKey,
  authDomain,
  projectId,
  storageBucket,
  messagingSenderId,
  appId,
  measurementId,
};

const app = initializeApp(firebaseConfig);

// is_embedded and embed_host go on every event — page views and the automatic
// ones too — so traffic can be split by the site that embeds this page.
// Set before initializeAnalytics so the first events carry them.
if (typeof window !== "undefined") {
  setDefaultEventParameters(embedEventParams);
}

// send_page_view: false — FirebaseRouteAnalytics sends every page view, so
// the automatic one counted each load twice.
// cookie_flags — lets Analytics keep its cookie when the page is embedded in
// another site (e.g. lbdfi.org/live), so returning visitors are not counted
// as new ones.
export const analytics =
  typeof window !== "undefined"
    ? initializeAnalytics(app, {
        config: {
          send_page_view: false,
          cookie_flags: "SameSite=None;Secure",
        },
      })
    : undefined;

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
export default app;
