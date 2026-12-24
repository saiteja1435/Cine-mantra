import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
} from 'firebase/auth';
import { setApiUid } from '../utils/api';

const firebaseConfig = {
  apiKey: 'AIzaSyB7KGxmc3FlZ4H6EH_3N-hDU4SN3Yk-5xE',
  authDomain: 'cinemantra.firebaseapp.com',
  projectId: 'cinemantra',
  storageBucket: 'cinemantra.firebasestorage.app',
  messagingSenderId: '461799461974',
  appId: '1:461799461974:web:be373f976cd685e9eb17f7',
};

const firebaseApp = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);
const googleProvider = new GoogleAuthProvider();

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

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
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
    try {
      await signInWithPopup(auth, googleProvider);
      return { ok: true };
    } catch (e) {
      if (e.code === 'auth/popup-closed-by-user') return { ok: false, cancelled: true };
      return { ok: false, error: 'Google sign-in failed. Try again.' };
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
