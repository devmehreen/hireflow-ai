const EDITED_THRESHOLD_MS = 1000;

export function isNoteEdited(createdAt: string | Date, updatedAt: string | Date) {
  const created = new Date(createdAt).getTime();
  const updated = new Date(updatedAt).getTime();
  return updated - created > EDITED_THRESHOLD_MS;
}
