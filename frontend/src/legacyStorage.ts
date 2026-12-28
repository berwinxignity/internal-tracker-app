/**
 * An older project ran on this same address (localhost:5173) and left its sign-in token in the browser. This app
 * never reads it: it signs in with a cookie that scripts cannot read. Removing it keeps the browser clean and
 * stops security checks from reporting a token that is not ours. Safe to delete once every machine has opened the app.
 */
export function removeLegacyStorage() {
  try {
    localStorage.removeItem('support-tracker-token')
  } catch {
    // Storage can be switched off; nothing to clean then.
  }
}
