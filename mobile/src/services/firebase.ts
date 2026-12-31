import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  connectAuthEmulator,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import {
  getFirestore,
  connectFirestoreEmulator,
  collection,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { getStorage, connectStorageEmulator, ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import type { SessionSummary, ShotMetrics } from '../types/analysis';

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || 'demo-api-key',
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || 'shotvision-ai-dev.firebaseapp.com',
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || 'shotvision-ai-dev',
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || 'shotvision-ai-dev.appspot.com',
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '000000000000',
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || '1:000000000000:web:demo',
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

let emulatorsConnected = false;
if (process.env.EXPO_PUBLIC_USE_FIREBASE_EMULATOR === 'true' && !emulatorsConnected) {
  emulatorsConnected = true;
  try {
    connectAuthEmulator(auth, 'http://localhost:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, 'localhost', 8080);
    connectStorageEmulator(storage, 'localhost', 9199);
  } catch {
    // Already connected in hot-reload
  }
}

export async function signInUser(email: string, password: string): Promise<User> {
  const cred = await signInWithEmailAndPassword(auth, email, password);
  return cred.user;
}

export async function registerUser(email: string, password: string, displayName: string): Promise<User> {
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  await setDoc(doc(db, 'users', cred.user.uid), {
    displayName,
    email,
    createdAt: serverTimestamp(),
    preferredHand: 'right',
  });
  return cred.user;
}

export async function logoutUser(): Promise<void> {
  await signOut(auth);
}

export function subscribeToAuth(cb: (user: User | null) => void) {
  return onAuthStateChanged(auth, cb);
}

export async function uploadSessionVideo(uid: string, sessionId: string, blob: Blob): Promise<string> {
  const storageRef = ref(storage, `videos/${uid}/${sessionId}.mp4`);
  await uploadBytes(storageRef, blob, { contentType: 'video/mp4' });
  return getDownloadURL(storageRef);
}

export function subscribeToSessions(uid: string, cb: (sessions: SessionSummary[]) => void) {
  const q = query(collection(db, 'users', uid, 'sessions'), orderBy('createdAt', 'desc'));
  return onSnapshot(q, (snap) => {
    const list: SessionSummary[] = snap.docs.map((d) => d.data() as SessionSummary);
    cb(list);
  });
}

export async function fetchSessionShots(uid: string, sessionId: string): Promise<ShotMetrics[]> {
  const q = query(
    collection(db, 'users', uid, 'sessions', sessionId, 'shots'),
    orderBy('shot_index', 'asc')
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => d.data() as ShotMetrics);
}
