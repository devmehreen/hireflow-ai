export function shouldBlockCandidateFormSubmit(isLocked: boolean): boolean {
  return isLocked;
}

export function shouldReleaseCandidateFormSubmitLock(succeeded: boolean): boolean {
  return !succeeded;
}
