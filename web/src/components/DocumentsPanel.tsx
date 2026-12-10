import { Download, Eye, File, FileImage, FileText, Trash2, Upload, UploadCloud, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { api, downloadUrl, qs } from '../lib/api';
import { DOC_CATEGORIES, formatBytes, useFormat } from '../lib/format';
import { useApi, useSubmit } from '../lib/hooks';
import { useI18n } from '../lib/i18n';
import type { DocumentCategory, DocumentRecord, Lease, Property } from '../types';
import { useFeedback } from './feedback';
import {
  Badge,
  Button,
  EmptyState,
  ErrorBlock,
  Field,
  FormError,
  IconButton,
  IconLink,
  LoadingBlock,
  Modal,
  Select,
  Table,
  Td,
  Th,
  cx,
} from './ui';

export function FileIcon({ mime, className }: { mime: string | null; className?: string }) {
  const cls = cx('size-4 shrink-0', className);
  if (mime?.startsWith('image/')) return <FileImage className={cx(cls, 'text-sky-500')} />;
  if (mime === 'application/pdf') return <FileText className={cx(cls, 'text-red-500')} />;
  return <File className={cx(cls, 'text-slate-400')} />;
}

/** Must match INLINE_SAFE_TYPES in src/routes/documents.ts; other types are always downloaded. */
const VIEWABLE_TYPES = new Set(['application/pdf', 'image/png', 'image/jpeg', 'image/gif', 'image/webp', 'text/plain']);
const viewable = (mime: string) => VIEWABLE_TYPES.has(mime);

interface Scope {
  property_id?: number;
  lease_id?: number;
  tenant_id?: number;
}

export async function uploadDocument(
  file: File,
  meta: { property_id: number; category: DocumentCategory; lease_id?: number | null; tenant_id?: number | null },
): Promise<DocumentRecord> {
  const form = new FormData();
  form.set('file', file);
  form.set('property_id', String(meta.property_id));
  form.set('category', meta.category);
  if (meta.lease_id) form.set('lease_id', String(meta.lease_id));
  if (meta.tenant_id) form.set('tenant_id', String(meta.tenant_id));
  return api.post<DocumentRecord>('/documents', form);
}

function UploadModal({ scope, onClose, onUploaded }: { scope: Scope; onClose: () => void; onUploaded: () => void }) {
  const { t } = useI18n();
  const fmt = useFormat();
  const [files, setFiles] = useState<File[]>([]);
  const [category, setCategory] = useState<DocumentCategory>('other');
  const [propertyId, setPropertyId] = useState(scope.property_id ? String(scope.property_id) : '');
  const [leaseId, setLeaseId] = useState(scope.lease_id ? String(scope.lease_id) : '');
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const { saving, error, run, setError } = useSubmit();
  const { toast } = useFeedback();

  const properties = useApi<Property[]>(scope.property_id ? null : '/properties');
  const leases = useApi<Lease[]>(propertyId ? `/leases${qs({ property_id: propertyId })}` : null);
  const selectedLease = leases.data?.find((l) => String(l.id) === leaseId);

  const addFiles = (list: FileList | null) => list && setFiles((f) => [...f, ...Array.from(list)]);

  const submit = () => {
    if (!files.length) return setError(t('documents.errorChooseFile'));
    if (!propertyId) return setError(t('documents.errorChooseProperty'));
    void run(async () => {
      for (const [i, file] of files.entries()) {
        setProgress(t('documents.uploadingProgress', { current: i + 1, total: files.length }));
        await uploadDocument(file, {
          property_id: Number(propertyId),
          category,
          lease_id: leaseId ? Number(leaseId) : null,
          tenant_id: scope.tenant_id ?? selectedLease?.tenant_id ?? null,
        });
      }
      toast(files.length === 1 ? t('documents.uploadedOne') : t('documents.uploadedMany', { count: files.length }));
      onUploaded();
    });
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={t('documents.uploadTitle')}
      footer={
        <>
          <span className="mr-auto self-center text-xs text-slate-500">{saving && progress}</span>
          <Button variant="secondary" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button onClick={submit} loading={saving} icon={<Upload className="size-4" />}>
            {t('documents.upload')}
          </Button>
        </>
      }
    >
      <FormError message={error} />
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          addFiles(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        className={cx(
          'flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed px-6 py-8 text-center transition-colors',
          dragging ? 'border-indigo-500 bg-indigo-50' : 'border-slate-300 hover:border-slate-400',
        )}
      >
        <UploadCloud className="mb-2 size-8 text-slate-400" />
        <p className="text-sm font-medium text-slate-700">{t('documents.dropPrompt')}</p>
        <p className="mt-1 text-xs text-slate-500">{t('documents.dropHint')}</p>
        <input ref={inputRef} type="file" multiple hidden onChange={(e) => addFiles(e.target.files)} />
      </div>

      {files.length > 0 && (
        <ul className="mt-3 divide-y divide-slate-100 rounded-md border border-slate-200">
          {files.map((f, i) => (
            <li key={i} className="flex items-center gap-2 px-3 py-2 text-sm">
              <FileIcon mime={f.type} />
              <span className="flex-1 truncate">{f.name}</span>
              <span className="text-xs text-slate-500">{formatBytes(f.size)}</span>
              <IconButton label={t('common.remove')} onClick={() => setFiles((x) => x.filter((_, j) => j !== i))}>
                <X className="size-3.5" />
              </IconButton>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field label={t('documents.col.category')}>
          <Select value={category} onChange={(e) => setCategory(e.target.value as DocumentCategory)}>
            {DOC_CATEGORIES.map((k) => (
              <option key={k} value={k}>
                {fmt.docCategory(k)}
              </option>
            ))}
          </Select>
        </Field>
        {!scope.property_id && (
          <Field label={t('documents.col.property')} required>
            <Select
              value={propertyId}
              onChange={(e) => {
                setPropertyId(e.target.value);
                setLeaseId('');
              }}
            >
              <option value="">{t('common.select')}</option>
              {properties.data?.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nickname}
                </option>
              ))}
            </Select>
          </Field>
        )}
        {!scope.lease_id && (
          <Field label={t('documents.linkedLease')} hint={t('common.optional')}>
            <Select value={leaseId} onChange={(e) => setLeaseId(e.target.value)} disabled={!propertyId}>
              <option value="">{t('common.none')}</option>
              {leases.data
                ?.filter((l) => !scope.tenant_id || l.tenant_id === scope.tenant_id)
                .map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.tenant_name} · {fmt.formatDate(l.start_date)} ({fmt.leaseStatus(l.status).label})
                  </option>
                ))}
            </Select>
          </Field>
        )}
      </div>
    </Modal>
  );
}

export default function DocumentsPanel({ scope, showProperty = false }: { scope: Scope; showProperty?: boolean }) {
  const { t } = useI18n();
  const fmt = useFormat();
  const [category, setCategory] = useState('');
  const [uploading, setUploading] = useState(false);
  const { data, error, loading, reload } = useApi<DocumentRecord[]>(`/documents${qs({ ...scope, category })}`);
  const { toast, confirm } = useFeedback();

  const remove = async (doc: DocumentRecord) => {
    const ok = await confirm({
      title: t('documents.deleteTitle'),
      message: (
        <>
          <strong>{doc.file_name}</strong>
          {t('documents.deleteMessageSuffix')}
        </>
      ),
      confirmLabel: t('common.delete'),
      danger: true,
    });
    if (!ok) return;
    try {
      await api.del(`/documents/${doc.id}`);
      toast(t('documents.deleted'));
      void reload();
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Select value={category} onChange={(e) => setCategory(e.target.value)} className="w-auto min-w-44">
          <option value="">{t('documents.allCategories')}</option>
          {DOC_CATEGORIES.map((k) => (
            <option key={k} value={k}>
              {fmt.docCategory(k)}
            </option>
          ))}
        </Select>
        <Button icon={<Upload className="size-4" />} onClick={() => setUploading(true)}>
          {t('documents.upload')}
        </Button>
      </div>

      {error && <ErrorBlock message={error} onRetry={reload} />}
      {loading && !data ? (
        <LoadingBlock />
      ) : data && data.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300">
          <EmptyState
            icon={<FileText className="size-5" />}
            title={t('documents.emptyTitle')}
            description={t('documents.emptyDescription')}
          />
        </div>
      ) : (
        data && (
          <div className="overflow-hidden rounded-lg border border-slate-200">
            <Table>
              <thead className="bg-slate-50">
                <tr>
                  <Th>{t('documents.col.file')}</Th>
                  <Th>{t('documents.col.category')}</Th>
                  {showProperty && <Th>{t('documents.col.property')}</Th>}
                  <Th>{t('documents.col.size')}</Th>
                  <Th>{t('documents.col.uploaded')}</Th>
                  <Th />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {data.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50">
                    <Td>
                      <div className="flex min-w-0 items-center gap-2">
                        <FileIcon mime={d.mime_type} />
                        <a
                          href={downloadUrl(d.id, viewable(d.mime_type))}
                          target={viewable(d.mime_type) ? '_blank' : undefined}
                          rel="noreferrer"
                          className="max-w-xs truncate font-medium text-slate-900 hover:text-indigo-600"
                          title={d.file_name}
                        >
                          {d.file_name}
                        </a>
                      </div>
                      {d.tenant_name && (
                        <div className="ml-6 text-xs text-slate-500">{t('documents.tenantPrefix', { name: d.tenant_name })}</div>
                      )}
                    </Td>
                    <Td>
                      <Badge>{fmt.docCategory(d.category)}</Badge>
                    </Td>
                    {showProperty && <Td>{d.property_nickname}</Td>}
                    <Td className="whitespace-nowrap tabular-nums">{formatBytes(d.size_bytes)}</Td>
                    <Td className="whitespace-nowrap">
                      <div>{fmt.formatDate(d.created_at)}</div>
                      <div className="text-xs text-slate-500">{d.uploaded_by_name ?? d.uploaded_by_email ?? ''}</div>
                    </Td>
                    <Td className="whitespace-nowrap text-right">
                      {viewable(d.mime_type) && (
                        <IconLink label={t('documents.view')} href={downloadUrl(d.id, true)} target="_blank" rel="noreferrer">
                          <Eye className="size-4" />
                        </IconLink>
                      )}
                      <IconLink label={t('documents.download')} href={downloadUrl(d.id)} download>
                        <Download className="size-4" />
                      </IconLink>
                      <IconButton label={t('common.delete')} tone="danger" onClick={() => void remove(d)}>
                        <Trash2 className="size-4" />
                      </IconButton>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        )
      )}

      {uploading && (
        <UploadModal
          scope={scope}
          onClose={() => setUploading(false)}
          onUploaded={() => {
            setUploading(false);
            void reload();
          }}
        />
      )}
    </div>
  );
}
