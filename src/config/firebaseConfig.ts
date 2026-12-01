export const firebaseConfig = {
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || 'obscure-day-app',
  appId:
    process.env.EXPO_PUBLIC_FIREBASE_APP_ID ||
    '1:880925265655:web:10b1b5d9cd61fb19d44df2',
  storageBucket:
    process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET ||
    'obscure-day-app.firebasestorage.app',
  apiKey:
    process.env.EXPO_PUBLIC_FIREBASE_API_KEY ||
    'AIzaSyBj2mvFrK-_fr2yVOeYCxCZoIevO99b1KE',
  authDomain:
    process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ||
    'obscure-day-app.firebaseapp.com',
  messagingSenderId:
    process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '880925265655',
};
