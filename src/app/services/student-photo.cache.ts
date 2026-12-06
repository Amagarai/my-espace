import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class StudentPhotoCache {
  private readonly photos = new Map<string, { key: string; url: string; at: number }>();
  private static readonly TTL_MS = 4 * 60 * 1000;

  cachedUrl(studentId: string): string | null {
    return this.photos.get(studentId)?.url ?? null;
  }

  remember(studentId: string, photoKey: string | null | undefined, signedUrl: string | null | undefined): string | null {
    if (!studentId) {
      return signedUrl || null;
    }
    const key = photoKey || '';
    const hit = this.photos.get(studentId);
    const fresh = !!hit && Date.now() - hit.at < StudentPhotoCache.TTL_MS;
    if (hit && hit.key === key && (fresh || !signedUrl)) {
      return hit.url;
    }
    if (!signedUrl) {
      this.clear(studentId);
      return null;
    }
    this.photos.set(studentId, { key, url: signedUrl, at: Date.now() });
    return signedUrl;
  }

  clear(studentId?: string): void {
    if (studentId) {
      this.photos.delete(studentId);
      return;
    }
    this.photos.clear();
  }
}
