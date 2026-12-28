import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
} from 'firebase/auth';
import { auth, googleProvider } from '../utils/firebase';
import { setApiUid } from '../utils/api';

const EMAIL_ERROR_MAP = {
  'auth/user-not-found': 'Email not found. Please sign up',
  'auth/wrong-password': 'Wrong password. Please try again',
  'auth/email-already-in-use': 'Email already registered. Sign in instead',
  'auth/invalid-email': 'Enter a valid email address',
  'auth/weak-password': 'Password too weak. Use 6+ characters',
  'auth/too-many-requests': 'Too many attempts. Please wait',
  'auth/invalid-credential': 'Wrong email or password',
  'auth/network-request-failed': 'Network error. Check your connection',
  'auth/operation-not-allowed': 'Email login not enabled in Firebase console',
};

function formatGoogleError(err) {
  const code = err?.code || '';
  if (code === 'auth/unauthorized-domain') {
    const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
    return `Domain "${host}" is not authorized in Firebase Auth settings. Add it in Firebase Console → Authentication → Settings → Authorized domains.`;
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Google Sign-In is disabled in Firebase Console. Enable it under Authentication → Sign-in method.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Network error. Check your mobile internet connection.';
  }
  if (code === 'auth/web-storage-unsupported') {
    return 'Browser storage/cookies are blocked. Enable cookies or open in Chrome/Safari.';
  }
  return `Google sign-in failed (${code || 'unknown'}). Try Chrome/Safari or Email login.`;
}

function isInAppBrowser() {
  if (typeof navigator === 'undefined') return false;
  return /FBAN|FBAV|Instagram|WhatsApp|Line|Snapchat|Twitter|Telegram|wv\)/i.test(
    navigator.userAgent || ''
  );
}

function shouldPreferRedirect() {
  if (typeof window === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIOS = /iPad|iPhone|iPod/.test(ua) && !window.MSStream;
  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;
  return isIOS && isStandalone;
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    // Complete redirect sign-in on mobile/PWA if returning from Google OAuth
    getRedirectResult(auth).catch((e) => {
      if (e?.code) console.warn('[Auth] Redirect result error:', e.code);
    });

    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser || null);
      const uid = firebaseUser ? firebaseUser.uid : 'local';
      setApiUid(uid);
      window.CM_USER = firebaseUser || null;
      window.CM_UID = uid;
      window.CM_DISPLAY_NAME = firebaseUser
        ? firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'User'
        : null;
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  const loginWithGoogle = useCallback(async () => {
    if (isInAppBrowser()) {
      return {
        ok: false,
        error: 'Google login is blocked inside WhatsApp/Instagram browser. Tap ⋮ → Open in Chrome/Safari.',
      };
    }

    try {
      if (shouldPreferRedirect()) {
        await signInWithRedirect(auth, googleProvider);
        return { ok: true, redirecting: true };
      }
      await signInWithPopup(auth, googleProvider);
      return { ok: true };
    } catch (e) {
      const code = e?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return { ok: false, cancelled: true };
      }
      // Mobile browsers / PWAs often block popups — smoothly fall back to redirect flow
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment'
      ) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return { ok: true, redirecting: true };
        } catch (reErr) {
          return { ok: false, error: formatGoogleError(reErr) };
        }
      }
      return { ok: false, error: formatGoogleError(e) };
    }
  }, []);

  const loginWithEmail = useCallback(async (email, password) => {
    try {
      await signInWithEmailAndPassword(auth, email, password);
      return { ok: true };
    } catch (e) {
      return { ok: false, error: EMAIL_ERROR_MAP[e.code] || `Error: ${e.code || 'Unknown'}` };
    }
  }, []);

  const signupWithEmail = useCallback(async (email, password) => {
    try {
      await createUserWithEmailAndPassword(auth, email, password);
      return { ok: true };
    } catch (e) {
      return { ok: false, error: EMAIL_ERROR_MAP[e.code] || `Error: ${e.code || 'Unknown'}` };
    }
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
  }, []);

  const uid = user ? user.uid : 'local';
  const displayName = user
    ? user.displayName || user.email?.split('@')[0] || 'User'
    : null;

  return (
    <AuthContext.Provider
      value={{
        user,
        uid,
        displayName,
        isLoggedIn: Boolean(user),
        authReady,
        loginWithGoogle,
        loginWithEmail,
        signupWithEmail,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
