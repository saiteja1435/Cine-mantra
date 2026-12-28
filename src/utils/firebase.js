import { initializeApp, getApps } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';

export const firebaseConfig = {
  apiKey: 'AIzaSyB7KGxmc3FlZ4H6EH_3N-hDU4SN3Yk-5xE',
  authDomain: 'cinemantra.firebaseapp.com',
  projectId: 'cinemantra',
  storageBucket: 'cinemantra.firebasestorage.app',
  messagingSenderId: '461799461974',
  appId: '1:461799461974:web:be373f976cd685e9eb17f7',
};

export const firebaseApp = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);
export const googleProvider = new GoogleAuthProvider();
