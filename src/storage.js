function profileKey(key, profile) {
  return profile ? `${key}:${profile}` : key
}

export function readStorage(key, fallback, profile) {
  try {
    return JSON.parse(localStorage.getItem(profileKey(key, profile))) ?? fallback
  } catch {
    return fallback
  }
}

export function writeStorage(key, value, profile) {
  try {
    localStorage.setItem(profileKey(key, profile), JSON.stringify(value))
    return true
  } catch {
    return false
  }
}
