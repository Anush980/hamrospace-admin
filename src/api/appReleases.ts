import { api } from '@/lib/api';

export type ReleaseStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

export interface AppRelease {
  id: string;
  versionName: string;
  versionCode: number;
  releaseNotes: string | null;
  fileSizeBytes: number;
  sha256: string;
  fileName: string | null;
  certificateSha256: string | null;
  status: ReleaseStatus;
  uploadedAt: string;
  publishedAt: string | null;
  downloadUrl: string | null;
}

interface PresignResponse {
  uploadUrl: string;
  objectKey: string;
  expiresInSeconds: number;
}

export const appReleasesApi = {
  list: () => api.get<AppRelease[]>('/v1/admin/app-releases'),
  presign: (fileName: string, size: number) =>
    api.post<PresignResponse>('/v1/admin/app-releases/presign', { fileName, size }),
  create: (objectKey: string, releaseNotes: string) =>
    api.post<AppRelease>('/v1/admin/app-releases', { objectKey, releaseNotes: releaseNotes || null }),
  publish: (id: string) => api.post<AppRelease>(`/v1/admin/app-releases/${id}/publish`),
  unpublish: (id: string) => api.post<AppRelease>(`/v1/admin/app-releases/${id}/unpublish`),
  rollback: (id: string) => api.post<AppRelease>(`/v1/admin/app-releases/${id}/rollback`),
};

/** Direct PUT to the presigned S3 URL with real upload progress. */
export function uploadApkToPresignedUrl(url: string, file: File, onProgress: (percent: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    xhr.setRequestHeader('Content-Type', 'application/vnd.android.package-archive');
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error('Storage rejected the APK upload. Check the bucket CORS settings.'));
    };
    xhr.onerror = () => reject(new Error('Could not reach storage. Check the bucket CORS settings and your connection.'));
    xhr.onabort = () => reject(new Error('Upload cancelled.'));
    xhr.send(file);
  });
}
