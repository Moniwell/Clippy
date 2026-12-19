"use client";

/**
 * Video storage service.
 *
 * The prototype stores uploads in the browser (IndexedDB), written in chunks so upload
 * progress is real and mirrors a multipart cloud upload. To connect cloud storage
 * (Supabase Storage, S3, R2…), implement `StorageService` and swap `storage` below.
 */

export interface UploadProgress {
  loaded: number;
  total: number;
}

export interface StorageService {
  readonly label: string;
  upload(file: File, opts?: { onProgress?: (p: UploadProgress) => void; signal?: AbortSignal }): Promise<{ key: string }>;
  getUrl(key: string): Promise<string | null>;
  remove(key: string): Promise<void>;
}

const DB_NAME = "clippy-media";
const STORE = "chunks";
const META = "files";
const CHUNK = 8 * 1024 * 1024;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      if (!db.objectStoreNames.contains(META)) db.createObjectStore(META);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function tx<T>(db: IDBDatabase, stores: string[], mode: IDBTransactionMode, fn: (t: IDBTransaction) => IDBRequest<T> | void): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const t = db.transaction(stores, mode);
    const req = fn(t);
    t.oncomplete = () => resolve(req ? req.result : undefined);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error ?? new DOMException("Aborted", "AbortError"));
  });
}

const urlCache = new Map<string, string>();

class BrowserStorage implements StorageService {
  readonly label = "This browser (IndexedDB)";

  async upload(file: File, opts: { onProgress?: (p: UploadProgress) => void; signal?: AbortSignal } = {}) {
    const db = await openDb();
    const key = `vid_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    const count = Math.max(1, Math.ceil(file.size / CHUNK));
    try {
      for (let i = 0; i < count; i++) {
        if (opts.signal?.aborted) throw new DOMException("Upload cancelled", "AbortError");
        const part = file.slice(i * CHUNK, Math.min(file.size, (i + 1) * CHUNK));
        // Read into memory so the stored chunk doesn't depend on the original file handle.
        const buf = await part.arrayBuffer();
        await tx(db, [STORE], "readwrite", (t) => t.objectStore(STORE).put(buf, `${key}:${i}`));
        opts.onProgress?.({ loaded: Math.min(file.size, (i + 1) * CHUNK), total: file.size });
      }
      await tx(db, [META], "readwrite", (t) => t.objectStore(META).put({ count, type: file.type, size: file.size }, key));
    } catch (err) {
      await this.remove(key).catch(() => {});
      if (err instanceof DOMException && err.name === "QuotaExceededError") {
        throw new Error("Your browser ran out of storage space for this video. Try a smaller file.");
      }
      throw err;
    } finally {
      db.close();
    }
    return { key };
  }

  async getUrl(key: string) {
    if (urlCache.has(key)) return urlCache.get(key)!;
    const db = await openDb();
    try {
      const meta = (await tx(db, [META], "readonly", (t) => t.objectStore(META).get(key))) as
        | { count: number; type: string }
        | undefined;
      if (!meta) return null;
      const parts: ArrayBuffer[] = [];
      for (let i = 0; i < meta.count; i++) {
        const chunk = (await tx(db, [STORE], "readonly", (t) => t.objectStore(STORE).get(`${key}:${i}`))) as ArrayBuffer | undefined;
        if (!chunk) return null;
        parts.push(chunk);
      }
      const url = URL.createObjectURL(new Blob(parts, { type: meta.type || "video/mp4" }));
      urlCache.set(key, url);
      return url;
    } finally {
      db.close();
    }
  }

  async remove(key: string) {
    const db = await openDb();
    try {
      const meta = (await tx(db, [META], "readonly", (t) => t.objectStore(META).get(key))) as { count: number } | undefined;
      await tx(db, [STORE, META], "readwrite", (t) => {
        const count = meta?.count ?? 0;
        for (let i = 0; i < count; i++) t.objectStore(STORE).delete(`${key}:${i}`);
        t.objectStore(META).delete(key);
      });
      const url = urlCache.get(key);
      if (url) URL.revokeObjectURL(url);
      urlCache.delete(key);
    } finally {
      db.close();
    }
  }
}

export const storage: StorageService = new BrowserStorage();

// ---------- validation & metadata helpers ----------

export const MAX_UPLOAD_BYTES = 1024 * 1024 * 1024; // 1 GB for the in-browser prototype
export const ACCEPTED_TYPES = ["video/mp4", "video/webm", "video/quicktime", "video/x-m4v", "video/ogg"];
export const ACCEPTED_EXT = [".mp4", ".webm", ".mov", ".m4v", ".ogv"];

export function validateVideoFile(file: File): string | null {
  const ext = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
  if (!ACCEPTED_TYPES.includes(file.type) && !ACCEPTED_EXT.includes(ext)) {
    return "That file type isn't supported. Upload an MP4, MOV or WebM video.";
  }
  if (file.size === 0) return "This file is empty.";
  if (file.size > MAX_UPLOAD_BYTES) return "This video is larger than 1 GB, the limit for the browser prototype.";
  return null;
}

/** Loads duration and a small JPEG thumbnail. Rejects if the browser can't decode the file. */
export function readVideoMetadata(file: File): Promise<{ duration: number; thumbnail?: string; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.muted = true;
    video.playsInline = true;
    video.src = url;
    const fail = () => {
      URL.revokeObjectURL(url);
      reject(new Error("This browser can't play this video. Try an MP4 (H.264) or WebM file."));
    };
    const timer = setTimeout(fail, 15000);
    video.onerror = () => {
      clearTimeout(timer);
      fail();
    };
    video.onloadedmetadata = () => {
      if (!Number.isFinite(video.duration) || video.duration <= 0 || video.videoWidth === 0) {
        clearTimeout(timer);
        fail();
        return;
      }
      video.currentTime = Math.min(1, video.duration / 4);
    };
    video.onseeked = () => {
      clearTimeout(timer);
      let thumbnail: string | undefined;
      try {
        const canvas = document.createElement("canvas");
        const w = 320;
        canvas.width = w;
        canvas.height = Math.round((w * video.videoHeight) / video.videoWidth);
        canvas.getContext("2d")!.drawImage(video, 0, 0, canvas.width, canvas.height);
        thumbnail = canvas.toDataURL("image/jpeg", 0.7);
      } catch {}
      const result = { duration: video.duration, thumbnail, width: video.videoWidth, height: video.videoHeight };
      URL.revokeObjectURL(url);
      resolve(result);
    };
  });
}
