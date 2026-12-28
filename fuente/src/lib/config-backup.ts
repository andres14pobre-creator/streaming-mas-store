function openBackup(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("streaming-store-backup", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("config");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
export async function writeBackup(config: unknown) {
  const db = await openBackup();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction("config", "readwrite");
      transaction.objectStore("config").put(config, "main");
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally { db.close(); }
}
export async function readBackup(): Promise<unknown> {
  const db = await openBackup();
  try {
    return await new Promise((resolve, reject) => {
      const request = db.transaction("config").objectStore("config").get("main");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally { db.close(); }
}