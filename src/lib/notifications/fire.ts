export function fireActivityNotification(promise: Promise<void>): void {
  void promise.catch((error) => {
    if (process.env.NODE_ENV === "development") {
      console.error("[notifications]", error);
    }
  });
}
