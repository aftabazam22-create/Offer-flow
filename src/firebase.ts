import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  setPersistence,
  browserLocalPersistence,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  User,
} from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

export const ADMIN_UID = '3rppqbDG87TaqoUlvie02hMxpJn1';
export const ADMIN_EMAIL = 'aftab.azam22@gmail.com';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
setPersistence(auth, browserLocalPersistence).catch(() => {});

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export type GoogleRedirectIntent = 'user' | 'admin' | 'orders';
const REDIRECT_INTENT_KEY = 'offer_flow_google_redirect_intent';

export function isEmbeddedIframe(): boolean {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return true;
  }
}

export function isMobileBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
    navigator.userAgent || ''
  );
}

export function detectInAppBrowser(): string | null {
  if (typeof navigator === 'undefined') return null;
  const ua = navigator.userAgent || '';
  if (/FBAN|FBAV|FB_IAB/i.test(ua)) return 'Facebook / Messenger';
  if (/Instagram/i.test(ua)) return 'Instagram';
  if (/WhatsApp/i.test(ua)) return 'WhatsApp';
  if (/BytedanceWebview|musical_ly|TikTok/i.test(ua)) return 'TikTok';
  if (/Line\//i.test(ua)) return 'LINE';
  if (/MicroMessenger/i.test(ua)) return 'WeChat';
  if (/\bwv\b/i.test(ua) && /Android/i.test(ua)) return 'In-App Browser';
  return null;
}

export function setGoogleRedirectIntent(intent: GoogleRedirectIntent): void {
  try {
    sessionStorage.setItem(REDIRECT_INTENT_KEY, intent);
  } catch {}
}

export function consumeGoogleRedirectIntent(): GoogleRedirectIntent | null {
  try {
    const val = sessionStorage.getItem(REDIRECT_INTENT_KEY) as GoogleRedirectIntent | null;
    sessionStorage.removeItem(REDIRECT_INTENT_KEY);
    return val;
  } catch {
    return null;
  }
}

export async function signInWithGoogleByRedirect(
  intent: GoogleRedirectIntent = 'user'
): Promise<void> {
  setGoogleRedirectIntent(intent);
  await signInWithRedirect(auth, googleProvider);
}

export async function signInWithGoogleSmart(
  intent: GoogleRedirectIntent = 'user'
): Promise<{ redirected: boolean; user?: User }> {
  try {
    const cred = await signInWithPopup(auth, googleProvider);
    return { redirected: false, user: cred.user };
  } catch (err: any) {
    const code = err?.code || '';
    const shouldFallbackToRedirect =
      !isEmbeddedIframe() &&
      (code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment' ||
        code === 'auth/cancelled-popup-request' ||
        (isMobileBrowser() && code === 'auth/internal-error'));

    if (shouldFallbackToRedirect) {
      setGoogleRedirectIntent(intent);
      await signInWithRedirect(auth, googleProvider);
      return { redirected: true };
    }
    throw err;
  }
}

export async function consumeGoogleRedirectResult() {
  return getRedirectResult(auth);
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();
