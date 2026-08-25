// Determines whether the signed-in user may create/edit content.
//
// The owner (also hardcoded in firestore.rules as ownerUid()) is always an
// admin. Anyone else must have a document in the `admins` collection keyed by
// their Auth UID. The rules let a user read only their own admin doc, so this
// check works for non-admins too (returns false instead of throwing).
import { db } from "./firebase.js";
import { doc, getDoc } from "firebase/firestore";

const OWNER_UID = "aqAnygCl3nWkrKzwxLHPsfuQLpI3";

export async function isCurrentUserAdmin(user) {
  if (!user) return false;
  if (user.uid === OWNER_UID) return true;
  try {
    const snap = await getDoc(doc(db, "admins", user.uid));
    return snap.exists();
  } catch {
    // Permission denied (e.g. rules not deployed yet) => treat as not an admin.
    return false;
  }
}
