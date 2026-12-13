
import { initializeApp } from "firebase/app";
import {
  FacebookAuthProvider,
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
} from "firebase/auth";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

const app = initializeApp(firebaseConfig);

export const firebaseAuth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: "select_account",
});

const facebookProvider = new FacebookAuthProvider();

export async function signInWithGoogle() {
  const result = await signInWithPopup(
    firebaseAuth,
    googleProvider,
  );

  const idToken = await result.user.getIdToken();

  return {
    idToken,
    name: result.user.displayName,
    email: result.user.email,
    photoURL: result.user.photoURL,
  };
}

export async function signInWithFacebook() {
  const result = await signInWithPopup(
    firebaseAuth,
    facebookProvider,
  );

  const idToken = await result.user.getIdToken();

  return {
    idToken,
    name: result.user.displayName,
    email: result.user.email,
    photoURL: result.user.photoURL,
  };
}
