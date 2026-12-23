import { useSyncExternalStore } from 'react';

// This visitor's name. null: not asked yet. '': asked, and chose to stay anonymous.
const KEY = 'footymash.name';
let name = (() => { try { return localStorage.getItem(KEY); } catch { return null; } })();
let asking = name === null;
const listeners = new Set();
const tell = () => listeners.forEach(f => f());
const subscribe = f => { listeners.add(f); return () => listeners.delete(f); };

export const myName = () => name || '';
export const useMyName = () => useSyncExternalStore(subscribe, myName);
export const useAsking = () => useSyncExternalStore(subscribe, () => asking);
export function askName() { asking = true; tell(); }
export function setMyName(n) {
  name = n; asking = false;
  try { localStorage.setItem(KEY, n); } catch { /* private mode: kept until the page closes */ }
  tell();
}
