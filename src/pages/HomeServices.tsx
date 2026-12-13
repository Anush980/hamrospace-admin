import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Pencil, Plus, Search, Trash2, Wrench, XCircle } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import {
  homeServicesApi,
  type HomeServiceInput,
  type HomeServiceItem,
  type ServiceCategoryItem,
  type ServiceTemplateItem,
} from '@/api/homeServices';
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
import { formatRs } from '@/lib/format';
import { useDebounced } from '@/lib/hooks';

type TabKey = 'providers' | 'categories' | 'templates';

export default function HomeServices() {
  const [tab, setTab] = useState<TabKey>('providers');

  return (
    <>
      <PageHeader
        title="Home Services"
        subtitle="Approve service providers, manage categories, and configure predefined service templates."
        actions={
          <Segmented
            label="Home services section"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'providers', label: 'Providers' },
              { value: 'categories', label: 'Categories' },
              { value: 'templates', label: 'Templates' },
            ]}
          />
        }
      />

      {tab === 'providers' && <ProvidersTab />}
      {tab === 'categories' && <CategoriesTab />}
      {tab === 'templates' && <TemplatesTab />}
    </>
  );
}

function ProvidersTab() {
  const toast = useToast();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'' | 'PENDING' | 'APPROVED' | 'REJECTED'>('');
  const [page, setPage] = useState(0);
  const [approvalTarget, setApprovalTarget] = useState<{ item: HomeServiceItem; status: 'APPROVED' | 'REJECTED' } | null>(null);
  const [reason, setReason] = useState('');
  const [editing, setEditing] = useState<HomeServiceItem | 'new' | null>(null);
  const [deleting, setDeleting] = useState<HomeServiceItem | null>(null);
  const q = useDebounced(search.trim());

  useEffect(() => setPage(0), [q, status]);

  const categories = useQuery({ queryKey: ['home-services', 'categories'], queryFn: homeServicesApi.categories });
  const list = useQuery({
    queryKey: ['home-services', 'providers', q, status, page],
    queryFn: () => homeServicesApi.list({ q: q || undefined, status: status || undefined }, { page, size: 12 }),
    placeholderData: (prev) => prev,
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['home-services'] });
    qc.invalidateQueries({ queryKey: ['count', 'home-services'] });
  };
  const fail = (e: Error) => toast.error(e.message);

  const approve = useMutation({
    mutationFn: ({ id, st, r }: { id: string; st: 'APPROVED' | 'REJECTED'; r?: string }) =>
      homeServicesApi.approval(id, st, r),
    onSuccess: (_, vars) => {
      toast.success(`Provider ${vars.st.toLowerCase()}.`);
      setApprovalTarget(null);
      setReason('');
      refresh();
    },
    onError: fail,
  });

  const remove = useMutation({
    mutationFn: (id: string) => homeServicesApi.remove(id),
    onSuccess: () => {
      toast.success('Provider deleted.');
      setDeleting(null);
      refresh();
    },
    onError: fail,
  });

  return (
    <>
      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search providers by name, city, phone" className="pl-10" />
          </div>
          <Select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className="w-auto">
            <option value="">All statuses</option>
            <option value="PENDING">Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </Select>
          <Button icon={Plus} onClick={() => setEditing('new')}>Add provider</Button>
        </div>

        {list.isLoading ? (
          <div className="space-y-3 p-4">
            {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
          </div>
        ) : list.isError ? (
          <ErrorState error={list.error} onRetry={() => list.refetch()} />
        ) : !list.data || list.data.content.length === 0 ? (
          <EmptyState icon={Wrench} title="No providers found" message="Try adjusting filters or add a provider." />
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  <Th>Provider</Th>
                  <Th>Category</Th>
                  <Th>Charge</Th>
                  <Th>Location</Th>
                  <Th>Status</Th>
                  <Th className="text-right">Actions</Th>
                </tr>
              </thead>
              <tbody>
                {list.data.content.map((p) => {
                  const st = (p.approvalStatus ?? 'APPROVED').toUpperCase();
                  const tone = st === 'APPROVED' ? 'success' : st === 'PENDING' ? 'warn' : 'danger';
                  return (
                    <Tr key={p.id}>
                      <Td>
                        <div className="font-semibold text-ink">{p.name}</div>
                        <div className="text-xs text-muted">{p.phoneNumber}</div>
                        {p.rejectionReason && (
                          <div className="mt-1 text-xs text-danger">Reason: {p.rejectionReason}</div>
                        )}
                      </Td>
                      <Td>{p.categoryName}</Td>
                      <Td>{p.serviceCharge != null ? formatRs(p.serviceCharge) : '—'}</Td>
                      <Td>{[p.address, p.city].filter(Boolean).join(', ') || '—'}</Td>
                      <Td><Badge tone={tone}>{st}</Badge></Td>
                      <Td className="text-right">
                        <div className="inline-flex items-center gap-1">
                          {st !== 'APPROVED' && (
                            <Button
                              size="sm"
                              variant="ghost"
                              icon={CheckCircle2}
                              onClick={() => {
                                setReason('');
                                setApprovalTarget({ item: p, status: 'APPROVED' });
                              }}
                            >
                              Approve
                            </Button>
                          )}
                          {st !== 'REJECTED' && (
                            <Button
                              size="sm"
                              variant="ghost"
                              icon={XCircle}
                              onClick={() => {
                                setReason('');
                                setApprovalTarget({ item: p, status: 'REJECTED' });
                              }}
                            >
                              Reject
                            </Button>
                          )}
                          <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setEditing(p)} aria-label="Edit provider" />
                          <Button size="sm" variant="ghost" icon={Trash2} onClick={() => setDeleting(p)} aria-label="Delete provider" />
                        </div>
                      </Td>
                    </Tr>
                  );
                })}
              </tbody>
            </Table>
            <Pagination data={list.data} onPage={setPage} />
          </>
        )}
      </Card>

      <Modal
        open={!!approvalTarget}
        onClose={() => setApprovalTarget(null)}
        title={approvalTarget?.status === 'REJECTED' ? `Reject ${approvalTarget.item.name}` : `Approve ${approvalTarget?.item.name}`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setApprovalTarget(null)}>Cancel</Button>
            <Button
              variant={approvalTarget?.status === 'REJECTED' ? 'danger' : 'primary'}
              loading={approve.isPending}
              onClick={() =>
                approvalTarget &&
                approve.mutate({
                  id: approvalTarget.item.id,
                  st: approvalTarget.status,
                  r: reason.trim() || undefined,
                })
              }
            >
              {approvalTarget?.status === 'REJECTED' ? 'Reject' : 'Approve'}
            </Button>
          </>
        }
      >
        <Field label={approvalTarget?.status === 'REJECTED' ? 'Rejection reason / message' : 'Optional note for provider'}>
          <Textarea
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={
              approvalTarget?.status === 'REJECTED'
                ? 'e.g. Incomplete contact details or invalid service description'
                : 'e.g. Welcome to HamroSpace Home Services!'
            }
          />
        </Field>
      </Modal>

      {editing && (
        <ProviderModal
          item={editing === 'new' ? null : editing}
          categories={categories.data ?? []}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            refresh();
          }}
        />
      )}

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
        loading={remove.isPending}
        title="Delete provider"
        message={`Delete "${deleting?.name}"?`}
        confirmLabel="Delete"
        tone="danger"
      />
    </>
  );
}

function ProviderModal({
  item,
  categories,
  onClose,
  onSaved,
}: {
  item: HomeServiceItem | null;
  categories: ServiceCategoryItem[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [form, setForm] = useState<HomeServiceInput>({
    categoryId: item?.categoryId ?? categories[0]?.id ?? '',
    name: item?.name ?? '',
    phoneNumber: item?.phoneNumber ?? '',
    whatsappNumber: item?.whatsappNumber ?? '',
    serviceCharge: item?.serviceCharge ?? undefined,
    servicesOffered: item?.servicesOffered ?? '',
    description: item?.description ?? '',
    city: item?.city ?? '',
    address: item?.address ?? '',
    latitude: item?.latitude ?? undefined,
    longitude: item?.longitude ?? undefined,
    active: item?.active ?? true,
  });

  const save = useMutation({
    mutationFn: () => (item ? homeServicesApi.update(item.id, form) : homeServicesApi.create(form)),
    onSuccess: () => {
      toast.success(item ? 'Provider updated.' : 'Provider created.');
      onSaved();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };

  return (
    <Modal open onClose={onClose} title={item ? 'Edit provider' : 'Add provider'} wide>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Category">
            <Select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} required>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
          <Field label="Provider name">
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </Field>
          <Field label="Phone number">
            <Input value={form.phoneNumber} onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })} required />
          </Field>
          <Field label="WhatsApp (optional)">
            <Input value={form.whatsappNumber ?? ''} onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })} />
          </Field>
          <Field label="Starting charge (Rs)">
            <Input
              type="number"
              value={form.serviceCharge ?? ''}
              onChange={(e) => setForm({ ...form, serviceCharge: e.target.value ? Number(e.target.value) : null })}
            />
          </Field>
          <Field label="City / Area">
            <Input value={form.city ?? ''} onChange={(e) => setForm({ ...form, city: e.target.value })} />
          </Field>
        </div>
        <Field label="Address">
          <Input value={form.address ?? ''} onChange={(e) => setForm({ ...form, address: e.target.value })} />
        </Field>
        <Field label="Services offered (comma-separated)">
          <Input value={form.servicesOffered ?? ''} onChange={(e) => setForm({ ...form, servicesOffered: e.target.value })} />
        </Field>
        <Field label="Description">
          <Textarea rows={3} value={form.description ?? ''} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>
        <Switch checked={form.active} onChange={(v) => setForm({ ...form, active: v })} label="Active" />
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={save.isPending}>Save</Button>
        </div>
      </form>
    </Modal>
  );
}

function CategoriesTab() {
  const toast = useToast();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<ServiceCategoryItem | 'new' | null>(null);
  const [deleting, setDeleting] = useState<ServiceCategoryItem | null>(null);
  const [name, setName] = useState('');
  const [iconKey, setIconKey] = useState('');
  const [description, setDescription] = useState('');
  const [active, setActive] = useState(true);

  const q = useQuery({ queryKey: ['home-services', 'categories'], queryFn: homeServicesApi.categories });
  const refresh = () => qc.invalidateQueries({ queryKey: ['home-services'] });

  const openEdit = (cat: ServiceCategoryItem | 'new') => {
    setEditing(cat);
    if (cat === 'new') {
      setName('');
      setIconKey('');
      setDescription('');
      setActive(true);
    } else {
      setName(cat.name);
      setIconKey(cat.iconKey ?? '');
      setDescription(cat.description ?? '');
      setActive(cat.active);
    }
  };

  const save = useMutation({
    mutationFn: () => {
      const body = { name: name.trim(), iconKey: iconKey.trim() || null, description: description.trim() || null, active };
      return editing && editing !== 'new'
        ? homeServicesApi.updateCategory(editing.id, body)
        : homeServicesApi.createCategory(body);
    },
    onSuccess: () => {
      toast.success('Category saved.');
      setEditing(null);
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: (id: string) => homeServicesApi.deleteCategory(id),
    onSuccess: () => {
      toast.success('Category deleted.');
      setDeleting(null);
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <>
      <Card>
        <div className="flex items-center justify-between border-b border-line p-4">
          <p className="text-sm text-muted">Service categories shown to users and providers.</p>
          <Button icon={Plus} onClick={() => openEdit('new')}>New category</Button>
        </div>
        {q.isLoading ? (
          <div className="space-y-3 p-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
        ) : q.isError ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : !q.data || q.data.length === 0 ? (
          <EmptyState icon={Wrench} title="No categories" message="Create a service category." />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Name</Th>
                <Th>Description</Th>
                <Th>Status</Th>
                <Th className="text-right">Actions</Th>
              </tr>
            </thead>
            <tbody>
              {q.data.map((c) => (
                <Tr key={c.id}>
                  <Td className="font-semibold text-ink">{c.name}</Td>
                  <Td>{c.description || '—'}</Td>
                  <Td><Badge tone={c.active ? 'success' : 'neutral'}>{c.active ? 'Active' : 'Hidden'}</Badge></Td>
                  <Td className="text-right">
                    <div className="inline-flex gap-1">
                      <Button size="sm" variant="ghost" icon={Pencil} onClick={() => openEdit(c)} aria-label="Edit category" />
                      <Button size="sm" variant="ghost" icon={Trash2} onClick={() => setDeleting(c)} aria-label="Delete category" />
                    </div>
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'New category' : 'Edit category'}
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
            <Button loading={save.isPending} onClick={() => save.mutate()}>Save</Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Icon key (optional)"><Input value={iconKey} onChange={(e) => setIconKey(e.target.value)} /></Field>
          <Field label="Description"><Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
          <Switch checked={active} onChange={setActive} label="Active" />
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
        loading={remove.isPending}
        title="Delete category"
        message={`Delete "${deleting?.name}"?`}
        confirmLabel="Delete"
        tone="danger"
      />
    </>
  );
}

function TemplatesTab() {
  const toast = useToast();
  const qc = useQueryClient();
  const [catFilter, setCatFilter] = useState('');
  const [editing, setEditing] = useState<ServiceTemplateItem | 'new' | null>(null);
  const [deleting, setDeleting] = useState<ServiceTemplateItem | null>(null);
  const [categoryId, setCategoryId] = useState('');
  const [name, setName] = useState('');
  const [active, setActive] = useState(true);

  const cats = useQuery({ queryKey: ['home-services', 'categories'], queryFn: homeServicesApi.categories });
  const list = useQuery({
    queryKey: ['home-services', 'templates', catFilter],
    queryFn: () => homeServicesApi.templates(catFilter || undefined),
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ['home-services', 'templates'] });

  const openEdit = (tpl: ServiceTemplateItem | 'new') => {
    setEditing(tpl);
    if (tpl === 'new') {
      setCategoryId(catFilter || cats.data?.[0]?.id || '');
      setName('');
      setActive(true);
    } else {
      setCategoryId(tpl.categoryId);
      setName(tpl.name);
      setActive(tpl.active);
    }
  };

  const save = useMutation({
    mutationFn: () => {
      const body = { categoryId, name: name.trim(), active };
      return editing && editing !== 'new'
        ? homeServicesApi.updateTemplate(editing.id, body)
        : homeServicesApi.createTemplate(body);
    },
    onSuccess: () => {
      toast.success('Template saved.');
      setEditing(null);
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: (id: string) => homeServicesApi.deleteTemplate(id),
    onSuccess: () => {
      toast.success('Template deleted.');
      setDeleting(null);
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <>
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
          <Select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="w-auto">
            <option value="">All categories</option>
            {(cats.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
          <Button icon={Plus} onClick={() => openEdit('new')}>New template</Button>
        </div>

        {list.isLoading ? (
          <div className="space-y-3 p-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
        ) : list.isError ? (
          <ErrorState error={list.error} onRetry={() => list.refetch()} />
        ) : !list.data || list.data.length === 0 ? (
          <EmptyState icon={Wrench} title="No templates" message="Add predefined service chips for providers." />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Service name</Th>
                <Th>Category</Th>
                <Th>Status</Th>
                <Th className="text-right">Actions</Th>
              </tr>
            </thead>
            <tbody>
              {list.data.map((t) => (
                <Tr key={t.id}>
                  <Td className="font-semibold text-ink">{t.name}</Td>
                  <Td>{t.categoryName}</Td>
                  <Td><Badge tone={t.active ? 'success' : 'neutral'}>{t.active ? 'Active' : 'Hidden'}</Badge></Td>
                  <Td className="text-right">
                    <div className="inline-flex gap-1">
                      <Button size="sm" variant="ghost" icon={Pencil} onClick={() => openEdit(t)} aria-label="Edit template" />
                      <Button size="sm" variant="ghost" icon={Trash2} onClick={() => setDeleting(t)} aria-label="Delete template" />
                    </div>
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'New service template' : 'Edit service template'}
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
            <Button loading={save.isPending} onClick={() => save.mutate()}>Save</Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Category">
            <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              {(cats.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
          <Field label="Service name">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Pipe leak repair" />
          </Field>
          <Switch checked={active} onChange={setActive} label="Active" />
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
        loading={remove.isPending}
        title="Delete template"
        message={`Delete "${deleting?.name}"?`}
        confirmLabel="Delete"
        tone="danger"
      />
    </>
  );
}
