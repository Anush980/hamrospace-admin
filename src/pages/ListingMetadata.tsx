import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link2, Pencil, Plus, Trash2, Unlink } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { amenitiesApi } from '@/api/amenities';
import {
  listingMetadataApi,
  type AdminListingType,
  type AdminSpecification,
  type ListingPurpose,
  type ListingTypeInput,
  type SpecInputType,
  type SpecificationInput,
  type TypeAmenityLink,
  type TypeSpecificationLink,
} from '@/api/listingMetadata';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Field, Input, Select, Switch, Textarea } from '@/components/ui/Fields';
import { Modal } from '@/components/ui/Modal';
import { PageHeader } from '@/components/ui/Misc';
import { Pagination } from '@/components/ui/Pagination';
import { Segmented } from '@/components/ui/Segmented';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { Table, Td, Th, Tr } from '@/components/ui/Table';
import { useToast } from '@/context/ToastContext';
import { ApiError } from '@/lib/api';

type Tab = 'types' | 'specifications' | 'links';

const emptyType: ListingTypeInput = { code: '', name: '', icon: '', allowedPurposes: ['FOR_RENT'], active: true };
const emptySpec: SpecificationInput = { code: '', name: '', icon: '', inputType: 'TEXT', unit: '', options: [], active: true };

function errorMessage(e: unknown, fallback: string) {
  return e instanceof ApiError ? e.message : fallback;
}

export default function ListingMetadata() {
  const [tab, setTab] = useState<Tab>('types');
  return (
    <>
      <PageHeader
        title="Listing metadata"
        subtitle="Listing types, specifications and the fields each type asks hosts for. The Flutter app reads this live from the backend."
      />
      <div className="mb-4">
        <Segmented<Tab>
          label="Metadata section"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'types', label: 'Listing types' },
            { value: 'specifications', label: 'Specifications' },
            { value: 'links', label: 'Type fields & amenities' },
          ]}
        />
      </div>
      {tab === 'types' && <TypesSection />}
      {tab === 'specifications' && <SpecificationsSection />}
      {tab === 'links' && <LinksSection />}
    </>
  );
}

function TypesSection() {
  const toast = useToast();
  const qc = useQueryClient();
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState<AdminListingType | 'new' | null>(null);
  const [deleting, setDeleting] = useState<AdminListingType | null>(null);
  const query = useQuery({
    queryKey: ['listing-metadata', 'types', page],
    queryFn: () => listingMetadataApi.types({ page, size: 20 }),
    placeholderData: (p) => p,
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ['listing-metadata'] });
  const fail = (e: Error) => toast.error(e.message);
  const toggle = useMutation({
    mutationFn: (id: string) => listingMetadataApi.toggleTypeActive(id),
    onSuccess: () => {
      toast.success('Listing type updated.');
      refresh();
    },
    onError: fail,
  });
  const remove = useMutation({
    mutationFn: (id: string) => listingMetadataApi.disableType(id),
    onSuccess: () => {
      toast.success('Listing type disabled.');
      setDeleting(null);
      refresh();
    },
    onError: fail,
  });

  return (
    <>
      <Card>
        <div className="flex items-center justify-between border-b border-line p-4">
          <div>
            <p className="text-sm font-bold text-ink">Listing types</p>
            <p className="text-xs text-muted">Each type controls which fields appear in the add-listing wizard.</p>
          </div>
          <Button icon={Plus} onClick={() => setEditing('new')}>New type</Button>
        </div>
        {query.isLoading ? (
          <div className="space-y-3 p-5">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12" />)}</div>
        ) : query.isError ? (
          <ErrorState error={query.error} onRetry={() => query.refetch()} />
        ) : query.data!.content.length === 0 ? (
          <EmptyState icon={Link2} title="No listing types" message="Create the first listing type." action={<Button icon={Plus} onClick={() => setEditing('new')}>New type</Button>} />
        ) : (
          <>
            <Table>
              <thead><tr><Th>Type</Th><Th>Code</Th><Th>Purposes</Th><Th>Active</Th><Th className="text-right">Actions</Th></tr></thead>
              <tbody>
                {query.data!.content.map((t) => (
                  <Tr key={t.id}>
                    <Td><p className="font-bold text-ink">{t.name}</p>{t.icon && <p className="text-xs text-muted">{t.icon}</p>}</Td>
                    <Td><code>{t.code}</code></Td>
                    <Td><div className="flex flex-wrap gap-1">{t.allowedPurposes.map((p) => <Badge key={p} tone="info">{p}</Badge>)}</div></Td>
                    <Td><Switch label={`Active: ${t.name}`} checked={t.active} disabled={toggle.isPending} onChange={() => toggle.mutate(t.id)} /></Td>
                    <Td className="text-right">
                      <div className="inline-flex gap-1">
                        <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setEditing(t)}>Edit</Button>
                        <Button size="sm" variant="ghost" icon={Trash2} className="text-danger" onClick={() => setDeleting(t)} aria-label={`Delete ${t.name}`} />
                      </div>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
            <Pagination data={query.data!} onPage={setPage} />
          </>
        )}
      </Card>
      <TypeForm target={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh(); }} />
      <ConfirmDialog
        open={!!deleting}
        title={`Disable "${deleting?.name}"?`}
        message="Hosts will no longer see this type in the add-listing wizard. Existing listings using it remain editable."
        confirmLabel="Disable type"
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}

function TypeForm({ target, onClose, onSaved }: { target: AdminListingType | 'new' | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const isNew = target === 'new';
  const [form, setForm] = useState<ListingTypeInput>(emptyType);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!target) return;
    setError(null);
    setForm(target === 'new' ? emptyType : {
      code: target.code, name: target.name, icon: target.icon ?? '',
      allowedPurposes: target.allowedPurposes, active: target.active,
    });
  }, [target]);
  const save = useMutation({
    mutationFn: () => isNew ? listingMetadataApi.createType(form) : listingMetadataApi.updateType((target as AdminListingType).id, form),
    onSuccess: () => { toast.success(isNew ? 'Listing type created.' : 'Listing type saved.'); onSaved(); },
    onError: (e) => setError(errorMessage(e, 'Could not save the listing type.')),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!form.code.trim() || !form.name.trim()) return setError('Code and name are required.');
    if (form.allowedPurposes.length === 0) return setError('Select at least one allowed purpose.');
    setError(null);
    save.mutate();
  };
  const togglePurpose = (p: ListingPurpose) => {
    setForm((f) => ({
      ...f,
      allowedPurposes: f.allowedPurposes.includes(p) ? f.allowedPurposes.filter((x) => x !== p) : [...f.allowedPurposes, p],
    }));
  };
  return (
    <Modal open={!!target} onClose={onClose} title={isNew ? 'New listing type' : 'Edit listing type'} footer={
      <>
        <Button variant="secondary" onClick={onClose} disabled={save.isPending}>Cancel</Button>
        <Button loading={save.isPending} onClick={() => submit(new Event('submit') as unknown as FormEvent)}>Save type</Button>
      </>
    }>
      <form onSubmit={submit} className="space-y-4">
        {error && <p className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
        <Field label="Code *" hint="Unique code, e.g. ROOM">
          <Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} required />
        </Field>
        <Field label="Name *">
          <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        </Field>
        <Field label="Icon key" hint="Backend icon key, e.g. building, home, bed">
          <Input value={form.icon ?? ''} onChange={(e) => setForm({ ...form, icon: e.target.value })} />
        </Field>
        <Field label="Allowed purposes *">
          <div className="flex gap-4 pt-1">
            {(['FOR_RENT', 'FOR_SALE'] as ListingPurpose[]).map((p) => (
              <label key={p} className="flex items-center gap-2 text-sm font-medium text-ink">
                <input type="checkbox" checked={form.allowedPurposes.includes(p)} onChange={() => togglePurpose(p)} />
                {p}
              </label>
            ))}
          </div>
        </Field>
        <div className="flex items-center gap-3">
          <Switch label="Active" checked={form.active} onChange={(v) => setForm({ ...form, active: v })} />
          <span className="text-sm text-body">Active</span>
        </div>
      </form>
    </Modal>
  );
}

function SpecificationsSection() {
  const toast = useToast();
  const qc = useQueryClient();
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState<AdminSpecification | 'new' | null>(null);
  const [deleting, setDeleting] = useState<AdminSpecification | null>(null);
  const query = useQuery({
    queryKey: ['listing-metadata', 'specifications', page],
    queryFn: () => listingMetadataApi.specifications({ page, size: 20 }),
    placeholderData: (p) => p,
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ['listing-metadata'] });
  const fail = (e: Error) => toast.error(e.message);
  const toggle = useMutation({
    mutationFn: (id: string) => listingMetadataApi.toggleSpecificationActive(id),
    onSuccess: () => { toast.success('Specification updated.'); refresh(); },
    onError: fail,
  });
  const remove = useMutation({
    mutationFn: (id: string) => listingMetadataApi.disableSpecification(id),
    onSuccess: () => { toast.success('Specification disabled.'); setDeleting(null); refresh(); },
    onError: fail,
  });
  return (
    <>
      <Card>
        <div className="flex items-center justify-between border-b border-line p-4">
          <div>
            <p className="text-sm font-bold text-ink">Specifications</p>
            <p className="text-xs text-muted">Field definitions such as bedrooms, area, furnishing or facing.</p>
          </div>
          <Button icon={Plus} onClick={() => setEditing('new')}>New specification</Button>
        </div>
        {query.isLoading ? (
          <div className="space-y-3 p-5">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12" />)}</div>
        ) : query.isError ? (
          <ErrorState error={query.error} onRetry={() => query.refetch()} />
        ) : query.data!.content.length === 0 ? (
          <EmptyState icon={Link2} title="No specifications" message="Create the first specification." action={<Button icon={Plus} onClick={() => setEditing('new')}>New specification</Button>} />
        ) : (
          <>
            <Table>
              <thead><tr><Th>Specification</Th><Th>Code</Th><Th>Input</Th><Th>Options / unit</Th><Th>Active</Th><Th className="text-right">Actions</Th></tr></thead>
              <tbody>
                {query.data!.content.map((s) => (
                  <Tr key={s.id}>
                    <Td><p className="font-bold text-ink">{s.name}</p></Td>
                    <Td><code>{s.code}</code></Td>
                    <Td>{s.inputType}</Td>
                    <Td className="max-w-[260px] truncate text-xs text-muted">
                      {s.inputType === 'SELECT' ? (s.options ?? []).join(', ') : s.unit || '—'}
                    </Td>
                    <Td><Switch label={`Active: ${s.name}`} checked={s.active} disabled={toggle.isPending} onChange={() => toggle.mutate(s.id)} /></Td>
                    <Td className="text-right">
                      <div className="inline-flex gap-1">
                        <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setEditing(s)}>Edit</Button>
                        <Button size="sm" variant="ghost" icon={Trash2} className="text-danger" onClick={() => setDeleting(s)} aria-label={`Delete ${s.name}`} />
                      </div>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
            <Pagination data={query.data!} onPage={setPage} />
          </>
        )}
      </Card>
      <SpecificationForm target={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh(); }} />
      <ConfirmDialog
        open={!!deleting}
        title={`Disable "${deleting?.name}"?`}
        message="The specification will no longer be offered on new listings. Existing listings stay editable."
        confirmLabel="Disable specification"
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}

function SpecificationForm({ target, onClose, onSaved }: { target: AdminSpecification | 'new' | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const isNew = target === 'new';
  const [form, setForm] = useState<SpecificationInput>(emptySpec);
  const [optionsText, setOptionsText] = useState('');
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!target) return;
    setError(null);
    if (target === 'new') {
      setForm(emptySpec);
      setOptionsText('');
    } else {
      setForm({
        code: target.code, name: target.name, icon: target.icon ?? '', inputType: target.inputType,
        unit: target.unit ?? '', options: target.options ?? [], active: target.active,
      });
      setOptionsText((target.options ?? []).join('\n'));
    }
  }, [target]);
  const save = useMutation({
    mutationFn: () => {
      const options = form.inputType === 'SELECT'
        ? optionsText.split(/\r?\n/).map((o) => o.trim()).filter(Boolean)
        : [];
      const body: SpecificationInput = { ...form, options, code: isNew ? form.code.trim().toLowerCase() : form.code.trim() };
      return isNew ? listingMetadataApi.createSpecification(body) : listingMetadataApi.updateSpecification((target as AdminSpecification).id, body);
    },
    onSuccess: () => { toast.success(isNew ? 'Specification created.' : 'Specification saved.'); onSaved(); },
    onError: (e) => setError(errorMessage(e, 'Could not save the specification.')),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!form.code.trim() || !form.name.trim()) return setError('Code and name are required.');
    if (form.inputType === 'SELECT' && optionsText.trim().length === 0) return setError('Add at least one option for a select field.');
    setError(null);
    save.mutate();
  };
  return (
    <Modal open={!!target} onClose={onClose} title={isNew ? 'New specification' : 'Edit specification'} footer={
      <>
        <Button variant="secondary" onClick={onClose} disabled={save.isPending}>Cancel</Button>
        <Button loading={save.isPending} onClick={() => submit(new Event('submit') as unknown as FormEvent)}>Save specification</Button>
      </>
    }>
      <form onSubmit={submit} className="space-y-4">
        {error && <p className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
        <Field label="Code *" hint={isNew ? 'Lowercase code, e.g. bedrooms' : 'Changing the code of a spec used by listings returns 409.'}>
          <Input value={form.code} onChange={(e) => setForm({ ...form, code: isNew ? e.target.value.toLowerCase() : e.target.value })} required />
        </Field>
        <Field label="Name *">
          <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        </Field>
        <Field label="Icon key">
          <Input value={form.icon ?? ''} onChange={(e) => setForm({ ...form, icon: e.target.value })} />
        </Field>
        <Field label="Input type *">
          <Select value={form.inputType} onChange={(e) => setForm({ ...form, inputType: e.target.value as SpecInputType })}>
            <option value="TEXT">Text</option>
            <option value="NUMBER">Number</option>
            <option value="SELECT">Select</option>
          </Select>
        </Field>
        {form.inputType === 'NUMBER' && (
          <Field label="Unit" hint="Shown next to the number, e.g. sq ft, months">
            <Input value={form.unit ?? ''} onChange={(e) => setForm({ ...form, unit: e.target.value })} />
          </Field>
        )}
        {form.inputType === 'SELECT' && (
          <Field label="Options *" hint="One option per line">
            <Textarea value={optionsText} onChange={(e) => setOptionsText(e.target.value)} rows={5} />
          </Field>
        )}
        <div className="flex items-center gap-3">
          <Switch label="Active" checked={form.active} onChange={(v) => setForm({ ...form, active: v })} />
          <span className="text-sm text-body">Active</span>
        </div>
      </form>
    </Modal>
  );
}

function LinksSection() {
  const toast = useToast();
  const qc = useQueryClient();
  const [typeId, setTypeId] = useState('');
  const types = useQuery({ queryKey: ['listing-metadata', 'types', 'all'], queryFn: () => listingMetadataApi.types({ page: 0, size: 50 }) });
  const specs = useQuery({ queryKey: ['listing-metadata', 'specifications', 'all'], queryFn: () => listingMetadataApi.specifications({ page: 0, size: 50 }) });
  const amenities = useQuery({ queryKey: ['amenities', 'all'], queryFn: () => amenitiesApi.list({}, { page: 0, size: 50 }) });

  useEffect(() => {
    if (!typeId && types.data?.content.length) setTypeId(types.data.content[0].id);
  }, [types.data, typeId]);

  const links = useQuery({
    queryKey: ['listing-metadata', 'links', typeId],
    enabled: !!typeId,
    queryFn: () => listingMetadataApi.typeSpecifications(typeId),
  });
  const amenityLinks = useQuery({
    queryKey: ['listing-metadata', 'amenity-links', typeId],
    enabled: !!typeId,
    queryFn: () => listingMetadataApi.typeAmenities(typeId),
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['listing-metadata', 'links', typeId] });
    qc.invalidateQueries({ queryKey: ['listing-metadata', 'amenity-links', typeId] });
  };
  const fail = (e: Error) => toast.error(e.message);

  const [specForm, setSpecForm] = useState({ specificationId: '', required: false, highlight: false, displayOrder: 0 });
  const [amenityForm, setAmenityForm] = useState({ amenityId: '', displayOrder: 0 });
  const [editSpec, setEditSpec] = useState<TypeSpecificationLink | null>(null);
  const [unlinkSpec, setUnlinkSpec] = useState<TypeSpecificationLink | null>(null);
  const [editAmenity, setEditAmenity] = useState<TypeAmenityLink | null>(null);
  const [unlinkAmenity, setUnlinkAmenity] = useState<TypeAmenityLink | null>(null);

  const availableSpecs = (specs.data?.content ?? []).filter((s) => !(links.data ?? []).some((l) => l.specificationId === s.id));
  const availableAmenities = (amenities.data?.content ?? []).filter((a) => !(amenityLinks.data ?? []).some((l) => l.amenityId === a.id));

  const linkSpec = useMutation({
    mutationFn: () => listingMetadataApi.linkSpecification(typeId, {
      specificationId: specForm.specificationId,
      required: specForm.required,
      highlight: specForm.highlight,
      displayOrder: Number(specForm.displayOrder) || 0,
    }),
    onSuccess: () => { toast.success('Specification linked.'); setSpecForm({ specificationId: '', required: false, highlight: false, displayOrder: 0 }); refresh(); },
    onError: fail,
  });
  const unlinkSpecMutation = useMutation({
    mutationFn: (id: string) => listingMetadataApi.unlinkSpecification(id),
    onSuccess: () => { toast.success('Specification unlinked.'); setUnlinkSpec(null); refresh(); },
    onError: fail,
  });
  const updateSpecLink = useMutation({
    mutationFn: () => editSpec ? listingMetadataApi.updateSpecificationLink(editSpec.id, {
      specificationId: editSpec.specificationId,
      required: editSpec.required,
      highlight: editSpec.highlight,
      displayOrder: Number(editSpec.displayOrder) || 0,
    }) : Promise.reject(new Error('No link selected')),
    onSuccess: () => { toast.success('Specification link updated.'); setEditSpec(null); refresh(); },
    onError: fail,
  });
  const linkAmenity = useMutation({
    mutationFn: () => listingMetadataApi.linkAmenity(typeId, { amenityId: amenityForm.amenityId, displayOrder: Number(amenityForm.displayOrder) || 0 }),
    onSuccess: () => { toast.success('Amenity linked.'); setAmenityForm({ amenityId: '', displayOrder: 0 }); refresh(); },
    onError: fail,
  });
  const unlinkAmenityMutation = useMutation({
    mutationFn: (id: string) => listingMetadataApi.unlinkAmenity(id),
    onSuccess: () => { toast.success('Amenity unlinked.'); setUnlinkAmenity(null); refresh(); },
    onError: fail,
  });
  const updateAmenityLink = useMutation({
    mutationFn: () => editAmenity ? listingMetadataApi.updateAmenityLink(editAmenity.id, { amenityId: editAmenity.amenityId, displayOrder: Number(editAmenity.displayOrder) || 0 }) : Promise.reject(new Error('No link selected')),
    onSuccess: () => { toast.success('Amenity link updated.'); setEditAmenity(null); refresh(); },
    onError: fail,
  });

  return (
    <>
      <Card className="mb-4 p-4">
        <Field label="Listing type" className="max-w-md">
          <Select value={typeId} onChange={(e) => setTypeId(e.target.value)} aria-label="Listing type">
            {(types.data?.content ?? []).map((t) => <option key={t.id} value={t.id}>{t.name} ({t.code})</option>)}
          </Select>
        </Field>
        {types.isError && <ErrorState error={types.error} onRetry={() => types.refetch()} />}
      </Card>

      {!typeId ? (
        <Card><EmptyState icon={Link2} title="No listing types to configure" message="Create a listing type first." /></Card>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          <Card>
            <div className="border-b border-line p-4">
              <p className="text-sm font-bold text-ink">Specifications on this type</p>
              <p className="text-xs text-muted">Required fields block the wizard step until filled.</p>
            </div>
            {links.isLoading ? <div className="p-5"><Skeleton className="h-24" /></div>
              : links.isError ? <ErrorState error={links.error} onRetry={() => links.refetch()} />
              : (
                <>
                  {links.data!.length === 0 ? <EmptyState icon={Link2} title="No specs linked" message="Add a specification below." />
                    : (
                      <Table>
                        <thead><tr><Th>Spec</Th><Th>Required</Th><Th>Highlight</Th><Th>Order</Th><Th className="text-right">Actions</Th></tr></thead>
                        <tbody>
                          {links.data!.map((l) => (
                            <Tr key={l.id}>
                              <Td><p className="font-bold text-ink">{l.specificationName}</p><code className="text-xs">{l.specificationCode}</code></Td>
                              <Td>{l.required ? <Badge tone="warn">Required</Badge> : '—'}</Td>
                              <Td>{l.highlight ? <Badge tone="info">Highlight</Badge> : '—'}</Td>
                              <Td>{l.displayOrder}</Td>
                              <Td className="text-right">
                                <div className="inline-flex gap-1">
                                  <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setEditSpec(l)} aria-label={`Edit ${l.specificationName} link`} />
                                  <Button size="sm" variant="ghost" icon={Unlink} className="text-danger" onClick={() => setUnlinkSpec(l)} aria-label={`Unlink ${l.specificationName}`} />
                                </div>
                              </Td>
                            </Tr>
                          ))}
                        </tbody>
                      </Table>
                    )}
                  <div className="space-y-3 border-t border-line p-4">
                    <p className="text-xs font-bold text-ink">Link another specification</p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field label="Specification *">
                        <Select value={specForm.specificationId} onChange={(e) => setSpecForm({ ...specForm, specificationId: e.target.value })} aria-label="Specification to link">
                          <option value="">Choose specification</option>
                          {availableSpecs.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.code})</option>)}
                        </Select>
                      </Field>
                      <Field label="Display order">
                        <Input type="number" min={0} value={specForm.displayOrder} onChange={(e) => setSpecForm({ ...specForm, displayOrder: Number(e.target.value) })} />
                      </Field>
                    </div>
                    <div className="flex flex-wrap items-center gap-5">
                      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={specForm.required} onChange={(e) => setSpecForm({ ...specForm, required: e.target.checked })} /> Required</label>
                      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={specForm.highlight} onChange={(e) => setSpecForm({ ...specForm, highlight: e.target.checked })} /> Highlight</label>
                      <Button size="sm" icon={Plus} disabled={!specForm.specificationId || linkSpec.isPending} loading={linkSpec.isPending} onClick={() => linkSpec.mutate()}>Link spec</Button>
                    </div>
                  </div>
                </>
              )}
          </Card>

          <Card>
            <div className="border-b border-line p-4">
              <p className="text-sm font-bold text-ink">Amenities on this type</p>
              <p className="text-xs text-muted">Only these amenities are offered in the add-listing wizard for this type.</p>
            </div>
            {amenityLinks.isLoading ? <div className="p-5"><Skeleton className="h-24" /></div>
              : amenityLinks.isError ? <ErrorState error={amenityLinks.error} onRetry={() => amenityLinks.refetch()} />
              : (
                <>
                  {amenityLinks.data!.length === 0 ? <EmptyState icon={Link2} title="No amenities linked" message="Add an amenity below." />
                    : (
                      <Table>
                        <thead><tr><Th>Amenity</Th><Th>Order</Th><Th className="text-right">Actions</Th></tr></thead>
                        <tbody>
                          {amenityLinks.data!.map((l) => (
                            <Tr key={l.id}>
                              <Td><p className="font-bold text-ink">{l.amenityName}</p></Td>
                              <Td>{l.displayOrder}</Td>
                              <Td className="text-right">
                                <div className="inline-flex gap-1">
                                  <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setEditAmenity(l)} aria-label={`Edit ${l.amenityName} link`} />
                                  <Button size="sm" variant="ghost" icon={Unlink} className="text-danger" onClick={() => setUnlinkAmenity(l)} aria-label={`Unlink ${l.amenityName}`} />
                                </div>
                              </Td>
                            </Tr>
                          ))}
                        </tbody>
                      </Table>
                    )}
                  <div className="space-y-3 border-t border-line p-4">
                    <p className="text-xs font-bold text-ink">Link another amenity</p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field label="Amenity *">
                        <Select value={amenityForm.amenityId} onChange={(e) => setAmenityForm({ ...amenityForm, amenityId: e.target.value })} aria-label="Amenity to link">
                          <option value="">Choose amenity</option>
                          {availableAmenities.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                        </Select>
                      </Field>
                      <Field label="Display order">
                        <Input type="number" min={0} value={amenityForm.displayOrder} onChange={(e) => setAmenityForm({ ...amenityForm, displayOrder: Number(e.target.value) })} />
                      </Field>
                    </div>
                    <Button size="sm" icon={Plus} disabled={!amenityForm.amenityId || linkAmenity.isPending} loading={linkAmenity.isPending} onClick={() => linkAmenity.mutate()}>Link amenity</Button>
                  </div>
                </>
              )}
          </Card>
        </div>
      )}

      <Modal open={!!editSpec} onClose={() => setEditSpec(null)} title="Edit specification link" footer={
        <>
          <Button variant="secondary" onClick={() => setEditSpec(null)} disabled={updateSpecLink.isPending}>Cancel</Button>
          <Button loading={updateSpecLink.isPending} onClick={() => updateSpecLink.mutate()}>Save link</Button>
        </>
      }>
        {editSpec && (
          <div className="space-y-4">
            <p className="text-sm font-semibold text-ink">{editSpec.specificationName}</p>
            <Field label="Display order">
              <Input type="number" min={0} value={editSpec.displayOrder} onChange={(e) => setEditSpec({ ...editSpec, displayOrder: Number(e.target.value) })} />
            </Field>
            <div className="flex gap-5">
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={editSpec.required} onChange={(e) => setEditSpec({ ...editSpec, required: e.target.checked })} /> Required</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={editSpec.highlight} onChange={(e) => setEditSpec({ ...editSpec, highlight: e.target.checked })} /> Highlight</label>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={!!editAmenity} onClose={() => setEditAmenity(null)} title="Edit amenity link" footer={
        <>
          <Button variant="secondary" onClick={() => setEditAmenity(null)} disabled={updateAmenityLink.isPending}>Cancel</Button>
          <Button loading={updateAmenityLink.isPending} onClick={() => updateAmenityLink.mutate()}>Save link</Button>
        </>
      }>
        {editAmenity && (
          <div className="space-y-4">
            <p className="text-sm font-semibold text-ink">{editAmenity.amenityName}</p>
            <Field label="Display order">
              <Input type="number" min={0} value={editAmenity.displayOrder} onChange={(e) => setEditAmenity({ ...editAmenity, displayOrder: Number(e.target.value) })} />
            </Field>
          </div>
        )}
      </Modal>

      <ConfirmDialog open={!!unlinkSpec} title={`Unlink "${unlinkSpec?.specificationName}"?`} message="This removes the field from this listing type. Existing listings are not deleted." confirmLabel="Unlink specification" loading={unlinkSpecMutation.isPending} onConfirm={() => unlinkSpec && unlinkSpecMutation.mutate(unlinkSpec.id)} onClose={() => setUnlinkSpec(null)} />
      <ConfirmDialog open={!!unlinkAmenity} title={`Unlink "${unlinkAmenity?.amenityName}"?`} message="This amenity will no longer be offered for this listing type." confirmLabel="Unlink amenity" loading={unlinkAmenityMutation.isPending} onConfirm={() => unlinkAmenity && unlinkAmenityMutation.mutate(unlinkAmenity.id)} onClose={() => setUnlinkAmenity(null)} />
    </>
  );
}
