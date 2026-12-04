// Import the functions you need from the SDKs you need
import { initializeApp } from 'firebase/app';
import { getAnalytics, isSupported, type Analytics } from 'firebase/analytics';

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
export const firebaseConfig = {
  apiKey: 'AIzaSyB4xapy--72PQhBd02NMw7KPjTZCHUCuZ4',
  authDomain: 'rapdig.firebaseapp.com',
  projectId: 'rapdig',
  storageBucket: 'rapdig.firebasestorage.app',
  messagingSenderId: '175590607527',
  appId: '1:175590607527:web:8044dfcfea4ede73076982',
  measurementId: 'G-X1VXZMJ0PF',
};

// Initialize Firebase
export const firebaseApp = initializeApp(firebaseConfig);

export let firebaseAnalytics: Analytics | null = null;
if (typeof window !== 'undefined') {
  isSupported()
    .then((supported) => {
      if (supported) {
        firebaseAnalytics = getAnalytics(firebaseApp);
      }
    })
    .catch(() => {
      // Analytics optional in unsupported environments
    });
}
