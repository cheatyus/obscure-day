import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import * as FirebaseAuth from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  type Firestore,
} from 'firebase/firestore';
import { firebaseConfig } from '@/config/firebaseConfig';

function getFirebaseApp(): FirebaseApp {
  return getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
}

type ReactNativeAuthModule = typeof FirebaseAuth & {
  getReactNativePersistence?: (
    storage: typeof AsyncStorage,
  ) => FirebaseAuth.Persistence;
};

let cachedAuth: FirebaseAuth.Auth | null = null;
let cachedDb: Firestore | null = null;
let pendingUidPromise: Promise<string> | null = null;

export function getFirebaseAuth(): FirebaseAuth.Auth {
  if (cachedAuth) return cachedAuth;

  const app = getFirebaseApp();
  const rnAuth = FirebaseAuth as ReactNativeAuthModule;
  try {
    if (typeof rnAuth.getReactNativePersistence === 'function') {
      cachedAuth = FirebaseAuth.initializeAuth(app, {
        persistence: rnAuth.getReactNativePersistence(AsyncStorage),
      });
      return cachedAuth;
    }
  } catch {
    // Fall back to getAuth when Fast Refresh already initialized the Auth instance
  }

  cachedAuth = FirebaseAuth.getAuth(app);
  return cachedAuth;
}

export function getFirestoreDb(): Firestore {
  if (cachedDb) return cachedDb;

  const app = getFirebaseApp();
  try {
    cachedDb = initializeFirestore(app, {
      experimentalAutoDetectLongPolling: true,
    });
    return cachedDb;
  } catch {
    cachedDb = getFirestore(app);
    return cachedDb;
  }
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
        const cred = await FirebaseAuth.signInAnonymously(auth);
        return cred.user.uid;
      } finally {
        pendingUidPromise = null;
      }
    })();
  }
  return pendingUidPromise;
}
