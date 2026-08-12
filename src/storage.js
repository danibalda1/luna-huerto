// storage.js — Persistencia local con AsyncStorage
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEYS = {
  premium: 'luna_huerto:premium',
  notifHour: 'luna_huerto:notif_hour',
  notifEnabled: 'luna_huerto:notif_enabled',
  notes: 'luna_huerto:notes',
};

export async function loadPremium() {
  try {
    return (await AsyncStorage.getItem(KEYS.premium)) === 'true';
  } catch {
    return false;
  }
}

export async function savePremium(v) {
  try {
    await AsyncStorage.setItem(KEYS.premium, v ? 'true' : 'false');
  } catch {}
}

export async function loadNotifHour() {
  try {
    const h = await AsyncStorage.getItem(KEYS.notifHour);
    return h != null ? parseInt(h, 10) : 8;
  } catch {
    return 8;
  }
}

export async function saveNotifHour(h) {
  try {
    await AsyncStorage.setItem(KEYS.notifHour, String(h));
  } catch {}
}

export async function loadNotifEnabled() {
  try {
    return (await AsyncStorage.getItem(KEYS.notifEnabled)) === 'true';
  } catch {
    return false;
  }
}

export async function saveNotifEnabled(v) {
  try {
    await AsyncStorage.setItem(KEYS.notifEnabled, v ? 'true' : 'false');
  } catch {}
}

// Notas del huerto por fecha: { 'YYYY-MM-DD': 'texto' }
export async function loadNotes() {
  try {
    const raw = await AsyncStorage.getItem(KEYS.notes);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export async function saveNote(dateKey, text) {
  const notes = await loadNotes();
  if (text.trim() === '') {
    delete notes[dateKey];
  } else {
    notes[dateKey] = text.trim();
  }
  try {
    await AsyncStorage.setItem(KEYS.notes, JSON.stringify(notes));
  } catch {}
}
