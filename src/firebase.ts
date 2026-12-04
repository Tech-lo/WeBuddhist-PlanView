import { initializeApp } from "firebase/app";
import { initializeAnalytics } from "firebase/analytics";
import { getAuth } from "firebase/auth";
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

// send_page_view: false — FirebaseRouteAnalytics sends every page view, so
// the automatic one counted each load twice.
// cookie_flags — lets Analytics keep its cookie when the page is embedded in
// another site (e.g. lbdfi.org/live), so returning visitors are not counted
// as new ones.
// embedEventParams — is_embedded and embed_host go on every event, page views
// and the automatic ones too, so traffic can be split by the site that embeds
// this page. They are config values because setDefaultEventParameters did not
// reach the events actually sent.
export const analytics =
  typeof window !== "undefined"
    ? initializeAnalytics(app, {
        config: {
          send_page_view: false,
          cookie_flags: "SameSite=None;Secure",
          ...embedEventParams,
        },
      })
    : undefined;

export const auth = getAuth(app);
export default app;

// No Firestore and no Storage here on purpose. Both were initialised and
// exported, and nothing ever imported them — but importing a Firebase
// product is what pulls its SDK into the bundle, and Firestore alone was
// 164 kB (52 kB gzipped) of the first load. Add them back beside the first
// thing that actually reads or writes with them.
