export async function resetPassword(email: string) {
  console.log('Mock: Reset password for', email);
  return { error: null };
}

export async function updatePassword(password: string) {
  console.log('Mock: Update password');
  return { error: null };
}

export async function signOut() {
  console.log('Mock: Sign out');
  return { error: null };
}
