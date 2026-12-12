import auth from '@react-native-firebase/auth';
import { GoogleSignin } from '@react-native-google-signin/google-signin';

// Replace with your Web Client ID from Firebase Console -> Authentication -> Google
GoogleSignin.configure({
  webClientId: 'YOUR_FIREBASE_WEB_CLIENT_ID.apps.googleusercontent.com',
  offlineAccess: true
});

/**
 * Opens the REAL native Android/iOS Google Account Picker showing the user's phone Google accounts.
 */
export async function signInWithRealDeviceGoogle() {
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  // Signing out first ensures the user always sees the real account chooser on their phone
  try {
    await GoogleSignin.signOut();
  } catch (_) {}
  const response = await GoogleSignin.signIn();
  const idToken = response.data?.idToken || response.idToken;
  if (!idToken) throw new Error('Google ID Token not returned.');
  const googleCredential = auth.GoogleAuthProvider.credential(idToken);
  return auth().signInWithCredential(googleCredential);
}

export async function signInWithEmailPassword(email, password) {
  try {
    return await auth().signInWithEmailAndPassword(email, password);
  } catch (err) {
    if (err.code === 'auth/user-not-found') {
      return await auth().createUserWithEmailAndPassword(email, password);
    }
    throw err;
  }
}

export async function sendPhoneOtp(phoneNumber) {
  return auth().signInWithPhoneNumber(phoneNumber);
}

export async function getFirebaseIdToken() {
  const user = auth().currentUser;
  if (!user) return null;
  return user.getIdToken(true);
}

export async function signOutApp() {
  try {
    await GoogleSignin.signOut();
  } catch (_) {}
  return auth().signOut();
}
