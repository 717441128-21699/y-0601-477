export function getStorage<T>(key: string): T | null {
  try {
    const stored = localStorage.getItem(key);
    if (stored === null) return null;
    return JSON.parse(stored) as T;
  } catch (error) {
    console.error(`[storage] Failed to parse "${key}":`, error);
    return null;
  }
}

export function setStorage<T>(key: string, value: T): void {
  try {
    const serialized = JSON.stringify(value);
    localStorage.setItem(key, serialized);
  } catch (error) {
    console.error(`[storage] Failed to serialize "${key}":`, error);
  }
}

export function removeStorage(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch (error) {
    console.error(`[storage] Failed to remove "${key}":`, error);
  }
}
