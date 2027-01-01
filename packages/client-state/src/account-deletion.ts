export const deletionConsequences = [
  'Your profile, email, sign-in details and local games will be permanently deleted. You’ll be signed out on every device.',
  'Lobbies you host will close. You’ll leave other lobbies and concede active games for your team. Paused and saved games will end without a score.',
  'Other players keep their results and statistics. Your seat becomes “Deleted player”. Older game logs may still show a name you used when you joined.',
] as const;

export function deletionError(error?: { status: number; code?: string }) {
  if (error?.code === 'INVALID_PASSWORD')
    return 'Check your password and try again.';
  if (error?.status === 429)
    return 'Too many attempts. Wait a minute and try again.';
  if (error?.status === 401 || error?.code === 'SESSION_EXPIRED')
    return 'Sign in again before deleting your account.';
  return 'Could not confirm deletion. Check your connection and try again.';
}
