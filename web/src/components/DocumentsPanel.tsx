import { Download, Eye, File, FileImage, FileText, Trash2, Upload, UploadCloud, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { api, downloadUrl, qs } from '../lib/api';
import { DOC_CATEGORY, formatBytes, formatDate } from '../lib/format';
import { useApi, useSubmit } from '../lib/hooks';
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

const viewable = (mime: string) => mime === 'application/pdf' || mime.startsWith('image/') || mime.startsWith('text/');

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
    if (!files.length) return setError('Choose at least one file');
    if (!propertyId) return setError('Choose a property');
    void run(async () => {
      for (const [i, file] of files.entries()) {
        setProgress(`Uploading ${i + 1} of ${files.length}…`);
        await uploadDocument(file, {
          property_id: Number(propertyId),
          category,
          lease_id: leaseId ? Number(leaseId) : null,
          tenant_id: scope.tenant_id ?? selectedLease?.tenant_id ?? null,
        });
      }
      toast(files.length === 1 ? 'Document uploaded' : `${files.length} documents uploaded`);
      onUploaded();
    });
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Upload documents"
      footer={
        <>
          <span className="mr-auto self-center text-xs text-slate-500">{saving && progress}</span>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} loading={saving} icon={<Upload className="size-4" />}>
            Upload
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
        <p className="text-sm font-medium text-slate-700">Drop files here or click to browse</p>
        <p className="mt-1 text-xs text-slate-500">PDF, images, Office documents — up to 50 MB each</p>
        <input ref={inputRef} type="file" multiple hidden onChange={(e) => addFiles(e.target.files)} />
      </div>

      {files.length > 0 && (
        <ul className="mt-3 divide-y divide-slate-100 rounded-md border border-slate-200">
          {files.map((f, i) => (
            <li key={i} className="flex items-center gap-2 px-3 py-2 text-sm">
              <FileIcon mime={f.type} />
              <span className="flex-1 truncate">{f.name}</span>
              <span className="text-xs text-slate-500">{formatBytes(f.size)}</span>
              <IconButton label="Remove" onClick={() => setFiles((x) => x.filter((_, j) => j !== i))}>
                <X className="size-3.5" />
              </IconButton>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field label="Category">
          <Select value={category} onChange={(e) => setCategory(e.target.value as DocumentCategory)}>
            {Object.entries(DOC_CATEGORY).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
        </Field>
        {!scope.property_id && (
          <Field label="Property" required>
            <Select
              value={propertyId}
              onChange={(e) => {
                setPropertyId(e.target.value);
                setLeaseId('');
              }}
            >
              <option value="">Select…</option>
              {properties.data?.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nickname}
                </option>
              ))}
            </Select>
          </Field>
        )}
        {!scope.lease_id && (
          <Field label="Linked lease" hint="Optional">
            <Select value={leaseId} onChange={(e) => setLeaseId(e.target.value)} disabled={!propertyId}>
              <option value="">None</option>
              {leases.data
                ?.filter((l) => !scope.tenant_id || l.tenant_id === scope.tenant_id)
                .map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.tenant_name} · {formatDate(l.start_date)} ({l.status})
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
  const [category, setCategory] = useState('');
  const [uploading, setUploading] = useState(false);
  const { data, error, loading, reload } = useApi<DocumentRecord[]>(`/documents${qs({ ...scope, category })}`);
  const { toast, confirm } = useFeedback();

  const remove = async (doc: DocumentRecord) => {
    const ok = await confirm({
      title: 'Delete document?',
      message: (
        <>
          <strong>{doc.file_name}</strong> will be permanently removed from storage.
        </>
      ),
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    try {
      await api.del(`/documents/${doc.id}`);
      toast('Document deleted');
      void reload();
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Select value={category} onChange={(e) => setCategory(e.target.value)} className="w-auto min-w-44">
          <option value="">All categories</option>
          {Object.entries(DOC_CATEGORY).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </Select>
        <Button icon={<Upload className="size-4" />} onClick={() => setUploading(true)}>
          Upload
        </Button>
      </div>

      {error && <ErrorBlock message={error} onRetry={reload} />}
      {loading && !data ? (
        <LoadingBlock />
      ) : data && data.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300">
          <EmptyState
            icon={<FileText className="size-5" />}
            title="No documents yet"
            description="Upload contracts, deeds, inspection reports and other files."
          />
        </div>
      ) : (
        data && (
          <div className="overflow-hidden rounded-lg border border-slate-200">
            <Table>
              <thead className="bg-slate-50">
                <tr>
                  <Th>File</Th>
                  <Th>Category</Th>
                  {showProperty && <Th>Property</Th>}
                  <Th>Size</Th>
                  <Th>Uploaded</Th>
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
                      {d.tenant_name && <div className="ml-6 text-xs text-slate-500">Tenant: {d.tenant_name}</div>}
                    </Td>
                    <Td>
                      <Badge>{DOC_CATEGORY[d.category]}</Badge>
                    </Td>
                    {showProperty && <Td>{d.property_nickname}</Td>}
                    <Td className="whitespace-nowrap tabular-nums">{formatBytes(d.size_bytes)}</Td>
                    <Td className="whitespace-nowrap">
                      <div>{formatDate(d.created_at)}</div>
                      <div className="text-xs text-slate-500">{d.uploaded_by_name ?? d.uploaded_by_email ?? ''}</div>
                    </Td>
                    <Td className="whitespace-nowrap text-right">
                      {viewable(d.mime_type) && (
                        <IconLink label="View" href={downloadUrl(d.id, true)} target="_blank" rel="noreferrer">
                          <Eye className="size-4" />
                        </IconLink>
                      )}
                      <IconLink label="Download" href={downloadUrl(d.id)} download>
                        <Download className="size-4" />
                      </IconLink>
                      <IconButton label="Delete" tone="danger" onClick={() => void remove(d)}>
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
