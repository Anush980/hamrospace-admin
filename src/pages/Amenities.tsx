import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Search, Sparkles, Trash2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { amenitiesApi, type AmenityFilter } from '@/api/amenities';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Field, Input, Select, Switch, Textarea } from '@/components/ui/Fields';
import { Modal } from '@/components/ui/Modal';
import { PageHeader } from '@/components/ui/Misc';
import { Pagination } from '@/components/ui/Pagination';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { Table, Td, Th, Tr } from '@/components/ui/Table';
import { useToast } from '@/context/ToastContext';
import { ApiError } from '@/lib/api';
import { useDebounced } from '@/lib/hooks';
import type { Amenity, AmenityInput } from '@/types/api';

const empty: AmenityInput = { name: '', description: '', iconUrl: '', featured: false, active: true };

export default function Amenities() {
  const toast = useToast();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [active, setActive] = useState<'' | 'true' | 'false'>('');
  const [featured, setFeatured] = useState<'' | 'true' | 'false'>('');
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState<Amenity | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Amenity | null>(null);
  const keyword = useDebounced(search.trim());

  useEffect(() => setPage(0), [keyword, active, featured]);

  const filter: AmenityFilter = {
    search: keyword || undefined,
    isActive: active === '' ? undefined : active === 'true',
    isFeatured: featured === '' ? undefined : featured === 'true',
  };
  const list = useQuery({
    queryKey: ['amenities', 'list', filter, page],
    queryFn: () => amenitiesApi.list(filter, { page, size: 12 }),
    placeholderData: (prev) => prev,
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['amenities'] });
    qc.invalidateQueries({ queryKey: ['count', 'amenities'] });
  };
  const fail = (e: Error) => toast.error(e.message);
  const toggleActive = useMutation({ mutationFn: (id: string) => amenitiesApi.toggleActive(id), onSuccess: refresh, onError: fail });
  const toggleFeatured = useMutation({ mutationFn: (id: string) => amenitiesApi.toggleFeatured(id), onSuccess: refresh, onError: fail });
  const remove = useMutation({
    mutationFn: (id: string) => amenitiesApi.remove(id),
    onSuccess: () => {
      toast.success('Amenity deleted.');
      setDeleting(null);
      refresh();
    },
    onError: fail,
  });

  return (
    <>
      <PageHeader
        title="Amenities"
        subtitle="The features hosts can tick on a listing, like Wi-Fi or parking. Featured ones are highlighted to guests."
        actions={
          <Button icon={Plus} onClick={() => setEditing('new')}>
            New amenity
          </Button>
        }
      />

      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search amenities" className="pl-10" aria-label="Search amenities" />
          </div>
          <Select value={active} onChange={(e) => setActive(e.target.value as typeof active)} className="w-auto" aria-label="Filter by active">
            <option value="">Active and inactive</option>
            <option value="true">Active only</option>
            <option value="false">Inactive only</option>
          </Select>
          <Select value={featured} onChange={(e) => setFeatured(e.target.value as typeof featured)} className="w-auto" aria-label="Filter by featured">
            <option value="">Featured or not</option>
            <option value="true">Featured only</option>
            <option value="false">Not featured</option>
          </Select>
        </div>

        {list.isLoading ? (
          <div className="space-y-3 p-5">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : list.isError ? (
          <ErrorState error={list.error} onRetry={() => list.refetch()} />
        ) : list.data!.content.length === 0 ? (
          <EmptyState icon={Sparkles} title="No amenities" message="Create the first amenity hosts can choose from." action={<Button icon={Plus} onClick={() => setEditing('new')}>New amenity</Button>} />
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  <Th>Amenity</Th>
                  <Th>Featured</Th>
                  <Th>Active</Th>
                  <Th className="text-right">Actions</Th>
                </tr>
              </thead>
              <tbody>
                {list.data!.content.map((a) => (
                  <Tr key={a.id}>
                    <Td>
                      <div className="flex items-center gap-3">
                        {a.iconUrl ? (
                          <img src={a.iconUrl} alt="" className="h-10 w-10 shrink-0 rounded-lg bg-subtle object-contain p-1.5" />
                        ) : (
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-subtle text-muted">
                            <Sparkles className="h-4 w-4" />
                          </span>
                        )}
                        <div className="min-w-0">
                          <p className="font-bold text-ink">{a.name}</p>
                          {a.description && <p className="max-w-[360px] truncate text-xs text-muted">{a.description}</p>}
                        </div>
                      </div>
                    </Td>
                    <Td>
                      <Switch label={`Featured: ${a.name}`} checked={a.featured} disabled={toggleFeatured.isPending} onChange={() => toggleFeatured.mutate(a.id)} />
                    </Td>
                    <Td>
                      <Switch label={`Active: ${a.name}`} checked={a.active} disabled={toggleActive.isPending} onChange={() => toggleActive.mutate(a.id)} />
                    </Td>
                    <Td className="text-right">
                      <div className="inline-flex gap-1">
                        <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setEditing(a)} aria-label={`Edit ${a.name}`}>
                          Edit
                        </Button>
                        <Button size="sm" variant="ghost" icon={Trash2} className="text-danger" onClick={() => setDeleting(a)} aria-label={`Delete ${a.name}`} />
                      </div>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
            <Pagination data={list.data!} onPage={setPage} />
          </>
        )}
      </Card>

      <AmenityForm
        target={editing}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          refresh();
        }}
      />

      <ConfirmDialog
        open={!!deleting}
        title={`Delete "${deleting?.name}"?`}
        message="It will no longer be offered to hosts. Listings that already use it may be affected. To keep the data, switch it off instead."
        confirmLabel="Delete amenity"
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}

function AmenityForm({ target, onClose, onSaved }: { target: Amenity | 'new' | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const isNew = target === 'new';
  const [form, setForm] = useState<AmenityInput>(empty);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!target) return;
    setError(null);
    setForm(target === 'new' ? empty : { name: target.name, description: target.description ?? '', iconUrl: target.iconUrl ?? '', featured: target.featured, active: target.active });
  }, [target]);

  const save = useMutation({
    mutationFn: () => (isNew ? amenitiesApi.create(form) : amenitiesApi.update((target as Amenity).id, form)),
    onSuccess: () => {
      toast.success(isNew ? 'Amenity created.' : 'Amenity saved.');
      onSaved();
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : 'Could not save the amenity.'),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return setError('Give the amenity a name.');
    setError(null);
    save.mutate();
  };

  return (
    <Modal
      open={!!target}
      onClose={onClose}
      title={isNew ? 'New amenity' : 'Edit amenity'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={save.isPending}>
            Cancel
          </Button>
          <Button type="submit" form="amenity-form" loading={save.isPending}>
            {isNew ? 'Create' : 'Save changes'}
          </Button>
        </>
      }
    >
      <form id="amenity-form" onSubmit={submit} className="space-y-4">
        {error && <p className="rounded-xl border border-danger/30 bg-danger-soft p-3 text-sm text-danger">{error}</p>}
        <Field label="Name">
          <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Free Wi-Fi" autoFocus />
        </Field>
        <Field label="Description (optional)">
          <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="A short explanation guests will see" />
        </Field>
        <Field label="Icon URL (optional)" hint="A link to a small square image or SVG.">
          <div className="flex items-center gap-3">
            {form.iconUrl && <img src={form.iconUrl} alt="" className="h-10 w-10 shrink-0 rounded-lg bg-subtle object-contain p-1.5" />}
            <Input value={form.iconUrl} onChange={(e) => setForm({ ...form, iconUrl: e.target.value })} placeholder="https://..." />
          </div>
        </Field>
        <div className="flex items-center justify-between rounded-xl border border-line p-3.5">
          <div>
            <p className="text-sm font-bold text-ink">Active</p>
            <p className="text-xs text-muted">Hosts can choose it on new listings.</p>
          </div>
          <Switch label="Active" checked={form.active} onChange={(v) => setForm({ ...form, active: v })} />
        </div>
        <div className="flex items-center justify-between rounded-xl border border-line p-3.5">
          <div>
            <p className="text-sm font-bold text-ink">Featured</p>
            <p className="text-xs text-muted">Highlighted in filters and listing pages.</p>
          </div>
          <Switch label="Featured" checked={form.featured} onChange={(v) => setForm({ ...form, featured: v })} />
        </div>
      </form>
    </Modal>
  );
}
