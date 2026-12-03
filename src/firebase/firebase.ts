import { getApp, getApps, initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyDh-ySu_ZNlvvdeE3oemIs7t0egtQFXoOU",
  authDomain: "buildtrack-5456f.firebaseapp.com",
  projectId: "buildtrack-5456f",
  messagingSenderId: "733257272519",
  appId: "1:733257272519:web:cd544017fc74ab368c82e2",
};

export const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
export const db = getFirestore(app);
