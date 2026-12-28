import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ArchiveRestore, CheckCircle2, Package, Send, UploadCloud, XCircle } from 'lucide-react';
import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { appReleasesApi, uploadApkToPresignedUrl, type AppRelease } from '@/api/appReleases';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Field, Input, Textarea } from '@/components/ui/Fields';
import { PageHeader } from '@/components/ui/Misc';
import { Skeleton } from '@/components/ui/States';
import { useToast } from '@/context/ToastContext';
import { ApiError } from '@/lib/api';
import { formatDate, formatDateTime, formatFileSize } from '@/lib/format';

type PendingAction = { type: 'publish' | 'unpublish' | 'rollback'; release: AppRelease };

function statusBadge(status: AppRelease['status']) {
  if (status === 'PUBLISHED') return <Badge tone="success">Current</Badge>;
  if (status === 'DRAFT') return <Badge tone="warn">Draft</Badge>;
  return <Badge tone="neutral">Archived</Badge>;
}

export default function AppReleases() {
  const qc = useQueryClient();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [notes, setNotes] = useState('');
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingAction | null>(null);

  const releases = useQuery({ queryKey: ['app-releases'], queryFn: appReleasesApi.list });

  const action = useMutation({
    mutationFn: async ({ type, release }: PendingAction) => {
      if (type === 'publish') return appReleasesApi.publish(release.id);
      if (type === 'unpublish') return appReleasesApi.unpublish(release.id);
      return appReleasesApi.rollback(release.id);
    },
    onSuccess: () => {
      toast.success('Release updated.');
      setPending(null);
      qc.invalidateQueries({ queryKey: ['app-releases'] });
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : 'Could not update the release.'),
  });

  function pickFile(e: ChangeEvent<HTMLInputElement>) {
    setUploadError(null);
    setProgress(0);
    setFile(e.target.files?.[0] ?? null);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!file) return setUploadError('Choose a universal APK file first.');
    if (!file.name.toLowerCase().endsWith('.apk')) return setUploadError('Only .apk files can be uploaded.');
    setUploading(true);
    setUploadError(null);
    setProgress(0);
    try {
      const presign = await appReleasesApi.presign(file.name, file.size);
      await uploadApkToPresignedUrl(presign.uploadUrl, file, setProgress);
      await appReleasesApi.create(presign.objectKey, notes.trim());
      toast.success('APK verified and saved as a draft.');
      setFile(null);
      setNotes('');
      setProgress(0);
      if (fileRef.current) fileRef.current.value = '';
      await qc.invalidateQueries({ queryKey: ['app-releases'] });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : err instanceof Error ? err.message : 'Upload failed.';
      setUploadError(msg);
      toast.error(msg);
    } finally {
      setUploading(false);
    }
  }

  const current = releases.data?.find((r) => r.status === 'PUBLISHED');

  return (
    <>
      <PageHeader
        title="Android releases"
        subtitle="Upload a universal APK, verify it on the server, then choose which version the website offers."
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,380px)_minmax(0,1fr)] xl:items-start">
        <Card>
          <CardHeader title="Upload a release" subtitle="Version details are read from the APK itself." />
          <form onSubmit={submit} className="space-y-4 p-5" noValidate>
            <div className="rounded-xl border border-line bg-subtle p-3 text-xs leading-relaxed text-body">
              Upload one universal APK. The server checks the package name, release certificate, signature and version code before saving a draft.
            </div>
            <Field label="Universal APK" hint="Signed release build only. Debug builds are rejected.">
              <Input ref={fileRef} type="file" accept=".apk,application/vnd.android.package-archive" onChange={pickFile} disabled={uploading} />
            </Field>
            {file && (
              <p className="text-xs text-muted">
                {file.name} · {formatFileSize(file.size)}
              </p>
            )}
            <Field label="Release notes" hint="Shown on the public download page.">
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={4000} placeholder="What is new in this version?" disabled={uploading} />
            </Field>
            {uploading && (
              <div>
                <div className="mb-1.5 flex justify-between text-xs font-semibold text-body">
                  <span>{progress < 100 ? 'Uploading APK…' : 'Verifying APK on the server…'}</span>
                  <span>{progress}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-subtle">
                  <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${progress}%` }} />
                </div>
              </div>
            )}
            {uploadError && <p className="rounded-xl border border-danger/30 bg-danger-soft p-3 text-sm text-danger">{uploadError}</p>}
            <Button type="submit" icon={UploadCloud} loading={uploading} className="w-full">
              Upload and verify APK
            </Button>
          </form>
        </Card>

        <div className="space-y-4">
          {current && (
            <Card className="p-4">
              <div className="flex items-center gap-2 text-sm font-bold text-success">
                <CheckCircle2 className="h-4 w-4" /> Currently offered: {current.versionName}
              </div>
              <p className="mt-1 text-xs text-muted">Version code {current.versionCode} · {formatDateTime(current.publishedAt)}</p>
            </Card>
          )}

          <Card>
            <CardHeader title="Release history" subtitle="Old files are kept when you switch versions." />
            <div className="divide-y divide-line">
              {releases.isLoading && (
                <div className="space-y-3 p-5">
                  <Skeleton className="h-14" />
                  <Skeleton className="h-14" />
                </div>
              )}
              {releases.isError && (
                <p className="p-5 text-sm text-danger">Could not load releases.</p>
              )}
              {releases.data?.length === 0 && (
                <div className="p-8 text-center">
                  <Package className="mx-auto h-8 w-8 text-muted" aria-hidden />
                  <p className="mt-2 text-sm font-semibold text-ink">No APK releases yet</p>
                  <p className="mt-1 text-xs text-muted">Upload a signed universal APK to get started.</p>
                </div>
              )}
              {releases.data?.map((r) => (
                <div key={r.id} className="flex flex-wrap items-start justify-between gap-4 p-4 sm:p-5">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-bold text-ink">v{r.versionName}</span>
                      <Badge tone="info">code {r.versionCode}</Badge>
                      {statusBadge(r.status)}
                    </div>
                    <p className="text-xs text-muted">
                      {formatFileSize(r.fileSizeBytes)} · uploaded {formatDate(r.uploadedAt)}
                      {r.publishedAt ? ` · published ${formatDateTime(r.publishedAt)}` : ''}
                    </p>
                    {r.releaseNotes && <p className="max-w-2xl whitespace-pre-line text-sm text-body">{r.releaseNotes}</p>}
                    <p className="break-all font-mono text-[11px] text-muted" title={r.sha256}>SHA-256: {r.sha256}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {r.status === 'DRAFT' && (
                      <Button size="sm" variant="success" icon={Send} onClick={() => setPending({ type: 'publish', release: r })}>
                        Publish
                      </Button>
                    )}
                    {r.status === 'PUBLISHED' && (
                      <Button size="sm" variant="secondary" icon={XCircle} onClick={() => setPending({ type: 'unpublish', release: r })}>
                        Unpublish
                      </Button>
                    )}
                    {r.status === 'ARCHIVED' && (
                      <Button size="sm" variant="secondary" icon={ArchiveRestore} onClick={() => setPending({ type: 'rollback', release: r })}>
                        Roll back to this
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={!!pending}
        title={
          pending?.type === 'publish' ? 'Publish this release?' :
          pending?.type === 'unpublish' ? 'Unpublish the current release?' :
          'Roll back to this older release?'
        }
        confirmLabel={
          pending?.type === 'publish' ? 'Publish release' :
          pending?.type === 'unpublish' ? 'Unpublish' :
          'Yes, roll back'
        }
        tone={pending?.type === 'publish' ? 'success' : 'danger'}
        loading={action.isPending}
        message={
          pending ? (
            <div className="space-y-3">
              <p>
                {pending.type === 'publish' && <>The site will offer <strong>v{pending.release.versionName}</strong> (code {pending.release.versionCode}). The previous current release stays stored as archived.</>}
                {pending.type === 'unpublish' && <>The site will stop offering <strong>v{pending.release.versionName}</strong>. The file stays stored and can be restored later.</>}
                {pending.type === 'rollback' && <>The site will offer <strong>v{pending.release.versionName}</strong> (code {pending.release.versionCode}) again. The newer file stays stored.</>}
              </p>
              {pending.type === 'rollback' && (
                <p className="flex items-start gap-2 rounded-xl border border-warn/30 bg-warn-soft p-3 text-warn">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                  Android will not install an older version code over a newer app already on a phone. Users on a newer version must uninstall it first or wait for a newer release.
                </p>
              )}
            </div>
          ) : null
        }
        onClose={() => setPending(null)}
        onConfirm={() => pending && action.mutate(pending)}
      />
    </>
  );
}
