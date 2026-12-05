export interface GoogleProfile {
  sub: string;
  email: string;
  name: string;
  emailVerified: boolean;
}

/** Google OAuth Web client ID, set as EXPO_PUBLIC_GOOGLE_CLIENT_ID at build time. */
export function googleClientId(): string | null {
  const id = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID;
  return id && id.length > 0 ? id : null;
}

function base64UrlDecode(input: string): string {
  const b64 = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
  const binary = atob(padded);
  let utf8 = '';
  for (let i = 0; i < binary.length; i++) {
    utf8 += '%' + ('00' + binary.charCodeAt(i).toString(16)).slice(-2);
  }
  return decodeURIComponent(utf8);
}

/**
 * Reads the ID token Google returns to the browser. The token comes straight from Google's
 * script over HTTPS, so we check who issued it, who it is for, and that it has not expired.
 */
export function decodeGoogleCredential(jwt: string, expectedClientId: string): GoogleProfile {
  const parts = jwt.split('.');
  if (parts.length !== 3) throw new Error('Google returned an invalid response.');
  const payload = JSON.parse(base64UrlDecode(parts[1]));
  if (payload.aud !== expectedClientId) throw new Error('Google sign-in was issued for another app.');
  if (payload.iss !== 'accounts.google.com' && payload.iss !== 'https://accounts.google.com') {
    throw new Error('Google sign-in could not be verified.');
  }
  if (typeof payload.exp !== 'number' || payload.exp * 1000 < Date.now()) {
    throw new Error('Google sign-in expired. Please try again.');
  }
  return {
    sub: String(payload.sub),
    email: String(payload.email ?? '').trim().toLowerCase(),
    name: String(payload.name ?? payload.email ?? 'Google user'),
    emailVerified: payload.email_verified === true,
  };
}
