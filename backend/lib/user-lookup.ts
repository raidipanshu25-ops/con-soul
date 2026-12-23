import { db } from "@/backend/config/firebase";

/** Normalize user email addresses consistently for lookups and storage. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Look up a user document in Firestore by normalized lowercase email,
 * falling back to the trimmed raw casing for legacy records.
 */
export async function findUserByEmail(email: string) {
  const trimmed = email.trim();
  const normalized = trimmed.toLowerCase();
  const usersRef = db.collection("users");

  const normalizedSnap = await usersRef
    .where("email", "==", normalized)
    .limit(1)
    .get();
  if (!normalizedSnap.empty) {
    return normalizedSnap.docs[0];
  }

  if (trimmed !== normalized) {
    const legacySnap = await usersRef
      .where("email", "==", trimmed)
      .limit(1)
      .get();
    if (!legacySnap.empty) {
      return legacySnap.docs[0];
    }
  }

  return null;
}
