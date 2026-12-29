import type { UserProfile } from '../types';

const STORAGE_KEY = 'she_rise_ai_encrypted_profile_v1';
const DEVICE_KEY_NAME = 'she_rise_ai_device_key_v1';

export function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function createDefaultProfile(): UserProfile {
  return {
    consentAsked: false,
    consentGranted: false,
    language: 'te',
    lowDataMode: false,
    interests: ['tailoring', 'financial-literacy'],
    currentLevel: 'beginner',
    dailyGoalMinutes: 15,
    todayMinutesDone: 0,
    lastActiveDate: getTodayIso(),
    location: { village: '', mandal: '', district: '' },
    currentSkillId: 'tailoring',
    completedLessonIds: [],
    tutorialSeen: false,
    savedResources: [],
    resume: {
      fullName: '',
      villageOrDistrict: '',
      education: '',
      skills: '',
      experience: '',
      goal: '',
    },
    pdfDocs: [],
    chatMessages: [],
  };
}

// Convert ArrayBuffer <-> Base64 cleanly
function bufToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBuf(b64: string): ArrayBuffer {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

async function getOrCreateDeviceKey(): Promise<CryptoKey | null> {
  if (typeof window === 'undefined' || !window.crypto?.subtle) return null;
  try {
    let rawB64 = localStorage.getItem(DEVICE_KEY_NAME);
    if (!rawB64) {
      const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
      const exported = await crypto.subtle.exportKey('raw', key);
      rawB64 = bufToBase64(exported);
      localStorage.setItem(DEVICE_KEY_NAME, rawB64);
      return key;
    }
    const raw = base64ToBuf(rawB64);
    return await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
  } catch {
    return null;
  }
}

export async function loadProfile(): Promise<UserProfile> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultProfile();
    const parsedWrap = JSON.parse(raw) as { v?: number; iv?: string; ct?: string; plain?: UserProfile };

    let profile: UserProfile | null = null;
    if (parsedWrap.v === 1 && parsedWrap.iv && parsedWrap.ct) {
      const key = await getOrCreateDeviceKey();
      if (key) {
        const decrypted = await crypto.subtle.decrypt(
          { name: 'AES-GCM', iv: new Uint8Array(base64ToBuf(parsedWrap.iv)) },
          key,
          base64ToBuf(parsedWrap.ct)
        );
        profile = JSON.parse(new TextDecoder().decode(decrypted)) as UserProfile;
      }
    } else if (parsedWrap.plain) {
      profile = parsedWrap.plain;
    }

    if (!profile) return createDefaultProfile();

    // Reset daily progress counter if a new day has started (preserve completed lessons!)
    const today = getTodayIso();
    if (profile.lastActiveDate !== today) {
      profile.todayMinutesDone = 0;
      profile.lastActiveDate = today;
    }

    return {
      ...createDefaultProfile(),
      ...profile,
      location: { ...createDefaultProfile().location, ...(profile.location || {}) },
      resume: { ...createDefaultProfile().resume, ...(profile.resume || {}) },
    };
  } catch {
    return createDefaultProfile();
  }
}

export async function saveProfile(profile: UserProfile): Promise<void> {
  // Respect user privacy consent before persisting personal data
  if (!profile.consentGranted) return;

  try {
    const json = JSON.stringify(profile);
    const key = await getOrCreateDeviceKey();
    if (key && window.crypto?.subtle) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const encoded = new TextEncoder().encode(json);
      const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ v: 1, iv: bufToBase64(iv.buffer), ct: bufToBase64(ct) })
      );
    } else {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ plain: profile }));
    }
  } catch (err) {
    console.warn('[SHE RISE] Could not save encrypted profile:', err);
  }
}

export function clearAllStoredData(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(DEVICE_KEY_NAME);
  } catch {
    // ignore storage restriction errors
  }
}
