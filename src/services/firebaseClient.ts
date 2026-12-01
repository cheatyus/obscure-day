import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, signInAnonymously, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { firebaseConfig } from '@/config/firebaseConfig';

function getFirebaseApp(): FirebaseApp {
  return getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
}

let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;
let pendingUidPromise: Promise<string> | null = null;

export function getFirebaseAuth(): Auth {
  if (!cachedAuth) {
    cachedAuth = getAuth(getFirebaseApp());
  }
  return cachedAuth;
}

export function getFirestoreDb(): Firestore {
  if (!cachedDb) {
    cachedDb = getFirestore(getFirebaseApp());
  }
  return cachedDb;
}

export function getCurrentUid(): string | null {
  return getFirebaseAuth().currentUser?.uid ?? null;
}

export async function ensureSignedInUid(): Promise<string> {
  const auth = getFirebaseAuth();
  if (auth.currentUser?.uid) {
    return auth.currentUser.uid;
  }
  if (!pendingUidPromise) {
    pendingUidPromise = (async () => {
      try {
        const current = auth.currentUser;
        if (current?.uid) return current.uid;
        const cred = await signInAnonymously(auth);
        return cred.user.uid;
      } finally {
        pendingUidPromise = null;
      }
    })();
  }
  return pendingUidPromise;
}
