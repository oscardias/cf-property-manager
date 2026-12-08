import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Building2,
  Check,
  CheckCircle2,
  Handshake,
  Mail,
  MessageCircle,
  MessageSquare,
  MessagesSquare,
  Paperclip,
  Pencil,
  Phone,
  Plus,
  RotateCcw,
  Send,
  StickyNote,
  Trash2,
  UserRound,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { Fragment, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { api, downloadUrl, qs } from '../lib/api';
import { formatBytes, nowLocalInput, useFormat } from '../lib/format';
import { useApi, useDebounced, useSubmit } from '../lib/hooks';
import { useI18n } from '../lib/i18n';
import type { Agency, Channel, Direction, Lease, Message, Property, Tenant, Thread, ThreadType } from '../types';
import { FileIcon, uploadDocument } from './DocumentsPanel';
import { useFeedback } from './feedback';
import {
  Badge,
  Button,
  EmptyState,
  ErrorBlock,
  Field,
  FormError,
  IconButton,
  Input,
  LoadingBlock,
  Modal,
  Segmented,
  Select,
  Spinner,
  Tabs,
  Textarea,
  cx,
} from './ui';

export const CHANNEL_ICON: Record<Channel, LucideIcon> = {
  platform: MessageSquare,
  whatsapp: MessageCircle,
  email: Mail,
  phone: Phone,
  in_person: Users,
};

export function ThreadTypeBadge({ type }: { type: ThreadType }) {
  const fmt = useFormat();
  const info = fmt.threadType(type);
  return <Badge tone={info.tone}>{info.label}</Badge>;
}

function ChannelBadge({ channel }: { channel: Channel }) {
  const fmt = useFormat();
  const Icon = CHANNEL_ICON[channel];
  return (
    <Badge tone={channel === 'whatsapp' ? 'green' : channel === 'email' ? 'blue' : channel === 'phone' ? 'violet' : 'gray'} icon={<Icon className="size-3" />}>
      {fmt.channel(channel)}
    </Badge>
  );
}

function threadContext(t: Thread): string {
  return [t.property_nickname, t.tenant_name, t.agency_name].filter(Boolean).join(' · ');
}

// ---------------------------------------------------------------------------
// Thread list item (also used on the dashboard)
// ---------------------------------------------------------------------------

export function ThreadListItem({ thread, active, onClick }: { thread: Thread; active?: boolean; onClick?: () => void }) {
  const { t } = useI18n();
  const fmt = useFormat();
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        'block w-full px-4 py-3 text-left transition-colors',
        active ? 'bg-indigo-50' : 'hover:bg-slate-50',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className={cx('line-clamp-1 text-sm font-medium', active ? 'text-indigo-900' : 'text-slate-900')}>
          {thread.title}
        </span>
        <span className="shrink-0 text-xs text-slate-400">{fmt.formatRelative(thread.updated_at)}</span>
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-1.5">
        <ThreadTypeBadge type={thread.type} />
        {thread.status === 'resolved' && (
          <Badge tone="gray" icon={<CheckCircle2 className="size-3" />}>
            {t('threads.status.resolved')}
          </Badge>
        )}
        <span className="truncate text-xs text-slate-500">{threadContext(thread)}</span>
      </div>
      {thread.last_message_body && (
        <p className="mt-1 line-clamp-1 text-xs text-slate-500">{thread.last_message_body}</p>
      )}
    </button>
  );
}

// ---------------------------------------------------------------------------
// New thread modal
// ---------------------------------------------------------------------------

function NewThreadModal({
  defaults,
  onClose,
  onCreated,
}: {
  defaults: { type?: ThreadType; property_id?: number; tenant_id?: number; agency_id?: number };
  onClose: () => void;
  onCreated: (t: Thread) => void;
}) {
  const { t } = useI18n();
  const fmt = useFormat();
  const [title, setTitle] = useState('');
  const [type, setType] = useState<ThreadType>(defaults.type ?? 'internal');
  const [propertyId, setPropertyId] = useState(defaults.property_id ? String(defaults.property_id) : '');
  const [leaseId, setLeaseId] = useState('');
  const [tenantId, setTenantId] = useState(defaults.tenant_id ? String(defaults.tenant_id) : '');
  const [agencyId, setAgencyId] = useState(defaults.agency_id ? String(defaults.agency_id) : '');
  const properties = useApi<Property[]>('/properties');
  const tenants = useApi<Tenant[]>('/tenants');
  const agencies = useApi<Agency[]>('/agencies');
  const leases = useApi<Lease[]>(propertyId ? `/leases${qs({ property_id: propertyId })}` : null);
  const { saving, error, fieldErrors, run } = useSubmit();

  const pickLease = (id: string) => {
    setLeaseId(id);
    const l = leases.data?.find((x) => String(x.id) === id);
    if (l) {
      if (!tenantId) setTenantId(String(l.tenant_id));
      if (!agencyId && l.agency_id) setAgencyId(String(l.agency_id));
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const toId = (v: string) => (v ? Number(v) : null);
      const t = await api.post<Thread>('/threads', {
        title,
        type,
        property_id: toId(propertyId),
        lease_id: toId(leaseId),
        tenant_id: toId(tenantId),
        agency_id: toId(agencyId),
      });
      onCreated(t);
    });
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={t('threads.newModal.title')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="thread-form" loading={saving}>
            {t('common.create')}
          </Button>
        </>
      }
    >
      <form id="thread-form" onSubmit={submit} className="space-y-4">
        <FormError message={error} />
        <div>
          <span className="mb-1.5 block text-sm font-medium text-slate-700">{t('threads.newModal.type')}</span>
          <Segmented
            value={type}
            onChange={setType}
            options={[
              { id: 'internal', label: t('threads.newModal.internalLabel') },
              { id: 'tenant_log', label: t('threads.newModal.tenantLogLabel') },
              { id: 'agency_log', label: t('threads.newModal.agencyLogLabel') },
            ]}
          />
          <p className="mt-1.5 text-xs text-slate-500">
            {type === 'internal'
              ? t('threads.newModal.internalHint')
              : type === 'tenant_log'
                ? t('threads.newModal.tenantLogHint')
                : t('threads.newModal.agencyLogHint')}
          </p>
        </div>
        <Field label={t('threads.newModal.fieldTitle')} required error={fieldErrors.title}>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            autoFocus
            placeholder={t('threads.newModal.titlePlaceholder')}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('leases.col.property')}>
            <Select
              value={propertyId}
              onChange={(e) => {
                setPropertyId(e.target.value);
                setLeaseId('');
              }}
            >
              <option value="">{t('common.none')}</option>
              {properties.data?.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nickname}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t('threads.newModal.lease')}>
            <Select value={leaseId} onChange={(e) => pickLease(e.target.value)} disabled={!propertyId}>
              <option value="">{t('common.none')}</option>
              {leases.data?.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.tenant_name} · {fmt.formatDate(l.start_date)} ({fmt.leaseStatus(l.status).label})
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t('leases.col.tenant')}>
            <Select value={tenantId} onChange={(e) => setTenantId(e.target.value)}>
              <option value="">{t('common.none')}</option>
              {tenants.data?.map((tn) => (
                <option key={tn.id} value={tn.id}>
                  {tn.full_name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t('leases.col.agency')}>
            <Select value={agencyId} onChange={(e) => setAgencyId(e.target.value)}>
              <option value="">{t('common.none')}</option>
              {agencies.data?.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </form>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Timeline
// ---------------------------------------------------------------------------

function MessageItem({ m }: { m: Message }) {
  const { t } = useI18n();
  const fmt = useFormat();
  const author = m.author_name ?? m.author_email ?? t('common.unknown');
  const loggedLater = Math.abs(new Date(m.created_at).getTime() - new Date(m.occurred_at).getTime()) > 10 * 60 * 1000;

  const attachment = m.attachment_document_id && (
    <a
      href={downloadUrl(m.attachment_document_id)}
      className="mt-2 inline-flex max-w-full items-center gap-2 rounded-md bg-white/70 px-2.5 py-1.5 text-xs ring-1 ring-slate-200 hover:ring-indigo-300"
    >
      <FileIcon mime={m.attachment_mime_type} />
      <span className="truncate font-medium text-slate-700">{m.attachment_file_name}</span>
      <span className="text-slate-400">{formatBytes(m.attachment_size_bytes)}</span>
    </a>
  );

  const meta = (
    <div className="mt-1.5 text-[11px] text-slate-400">
      {fmt.formatTime(m.occurred_at)}
      {m.direction === 'internal'
        ? ` · ${author}`
        : loggedLater
          ? ` · ${t('threads.message.loggedByOn', { author, date: fmt.formatDateTime(m.created_at) })}`
          : ` · ${t('threads.message.loggedBy', { author })}`}
    </div>
  );

  if (m.direction === 'internal') {
    return (
      <div className="flex gap-3">
        <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700">
          <StickyNote className="size-4" />
        </div>
        <div className="min-w-0 max-w-2xl flex-1">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold text-slate-800">{author}</span>
            <span className="text-amber-700">{fmt.direction('internal')}</span>
          </div>
          <div className="mt-1 rounded-lg rounded-tl-none border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-slate-800">
            <p className="whitespace-pre-wrap break-words">{m.body}</p>
            {attachment}
          </div>
          {meta}
        </div>
      </div>
    );
  }

  const outbound = m.direction === 'outbound';
  const DirIcon = outbound ? ArrowUpRight : ArrowDownLeft;
  return (
    <div className={cx('flex', outbound ? 'justify-end' : 'justify-start')}>
      <div className={cx('min-w-0 max-w-[85%] sm:max-w-xl', outbound && 'text-right')}>
        <div className={cx('flex flex-wrap items-center gap-1.5 text-xs', outbound && 'justify-end')}>
          <span className={cx('inline-flex items-center gap-0.5 font-semibold', outbound ? 'text-indigo-700' : 'text-emerald-700')}>
            <DirIcon className="size-3.5" />
            {fmt.direction(m.direction)}
          </span>
          <ChannelBadge channel={m.channel} />
          {m.external_contact_name && (
            <span className="text-slate-500">
              {outbound ? t('threads.message.to') : t('threads.message.from')}{' '}
              <span className="font-medium text-slate-700">{m.external_contact_name}</span>
            </span>
          )}
        </div>
        <div
          className={cx(
            'mt-1 inline-block rounded-2xl px-3.5 py-2.5 text-left text-sm',
            outbound
              ? 'rounded-tr-sm bg-indigo-600 text-white'
              : 'rounded-tl-sm border border-emerald-200 bg-white text-slate-800 shadow-sm',
          )}
        >
          <p className="whitespace-pre-wrap break-words">{m.body}</p>
          {attachment}
        </div>
        {meta}
      </div>
    </div>
  );
}

function Timeline({ messages }: { messages: Message[] }) {
  const fmt = useFormat();
  let lastDay = '';
  return (
    <div className="space-y-4">
      {messages.map((m) => {
        const day = new Date(m.occurred_at).toDateString();
        const showDay = day !== lastDay;
        lastDay = day;
        return (
          <Fragment key={m.id}>
            {showDay && (
              <div className="flex items-center gap-3 py-1">
                <div className="h-px flex-1 bg-slate-200" />
                <span className="text-xs font-medium text-slate-500">{fmt.formatDayHeading(m.occurred_at)}</span>
                <div className="h-px flex-1 bg-slate-200" />
              </div>
            )}
            <MessageItem m={m} />
          </Fragment>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Composer
// ---------------------------------------------------------------------------

function Composer({ thread, onPosted }: { thread: Thread; onPosted: () => void }) {
  const { t } = useI18n();
  const fmt = useFormat();
  const [mode, setMode] = useState<'note' | 'log'>(thread.type === 'internal' ? 'note' : 'log');
  const [direction, setDirection] = useState<Exclude<Direction, 'internal'>>('inbound');
  const [channel, setChannel] = useState<Channel>('whatsapp');
  const [contact, setContact] = useState(thread.tenant_name ?? thread.agency_name ?? '');
  const [occurredAt, setOccurredAt] = useState(nowLocalInput());
  const [body, setBody] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const { saving, error, run, setError } = useSubmit();

  const submit = () => {
    if (!body.trim() && !file) return setError(t('threads.composer.errorEmpty'));
    void run(async () => {
      let attachmentId: number | null = null;
      if (file) {
        const doc = await uploadDocument(file, {
          property_id: thread.property_id!,
          category: 'correspondence',
          lease_id: thread.lease_id,
          tenant_id: thread.tenant_id,
        });
        attachmentId = doc.id;
      }
      await api.post(`/threads/${thread.id}/messages`, {
        body,
        attachment_document_id: attachmentId,
        ...(mode === 'note'
          ? { direction: 'internal', channel: 'platform' }
          : {
              direction,
              channel,
              external_contact_name: contact,
              occurred_at: new Date(occurredAt).toISOString(),
            }),
      });
      setBody('');
      setFile(null);
      setOccurredAt(nowLocalInput());
      onPosted();
    });
  };

  return (
    <div className="border-t border-slate-200 bg-white p-3 sm:p-4">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Segmented
          value={mode}
          onChange={setMode}
          options={[
            { id: 'note', label: t('threads.composer.modeNote') },
            { id: 'log', label: t('threads.composer.modeLog') },
          ]}
        />
      </div>
      {mode === 'log' && (
        <div className="mb-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          <Segmented
            value={direction}
            onChange={setDirection}
            options={[
              { id: 'inbound', label: t('threads.composer.inbound') },
              { id: 'outbound', label: t('threads.composer.outbound') },
            ]}
          />
          <Select value={channel} onChange={(e) => setChannel(e.target.value as Channel)} aria-label={t('threads.composer.channelAria')}>
            {(['whatsapp', 'email', 'phone', 'in_person', 'platform'] as Channel[]).map((c) => (
              <option key={c} value={c}>
                {fmt.channel(c)}
              </option>
            ))}
          </Select>
          <Input
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            placeholder={t('threads.composer.contactPlaceholder')}
            aria-label={t('threads.composer.contactPlaceholder')}
          />
          <Input
            type="datetime-local"
            value={occurredAt}
            max={nowLocalInput()}
            onChange={(e) => setOccurredAt(e.target.value)}
            aria-label={t('threads.composer.whenAria')}
            title={t('threads.composer.whenTitle')}
          />
        </div>
      )}
      {error && <p className="mb-2 text-xs text-red-600">{error}</p>}
      <Textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        rows={3}
        placeholder={mode === 'note' ? t('threads.composer.notePlaceholder') : t('threads.composer.logPlaceholder')}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            submit();
          }
        }}
      />
      <div className="mt-2 flex items-center gap-2">
        {thread.property_id ? (
          <>
            <input ref={fileRef} type="file" hidden onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            <Button variant="ghost" size="sm" icon={<Paperclip className="size-4" />} onClick={() => fileRef.current?.click()}>
              {t('threads.composer.attach')}
            </Button>
            {file && (
              <span className="flex min-w-0 items-center gap-1 rounded bg-slate-100 px-2 py-1 text-xs text-slate-700">
                <span className="truncate">{file.name}</span>
                <button
                  type="button"
                  onClick={() => {
                    setFile(null);
                    if (fileRef.current) fileRef.current.value = '';
                  }}
                  aria-label={t('threads.composer.removeAttachment')}
                >
                  <X className="size-3" />
                </button>
              </span>
            )}
          </>
        ) : (
          <span className="text-xs text-slate-400">{t('threads.composer.linkPropertyHint')}</span>
        )}
        <span className="ml-auto hidden text-xs text-slate-400 sm:inline">{t('threads.composer.shortcutHint')}</span>
        <Button size="sm" onClick={submit} loading={saving} icon={<Send className="size-4" />}>
          {mode === 'note' ? t('threads.composer.post') : t('threads.composer.log')}
        </Button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Thread view (header + timeline + composer)
// ---------------------------------------------------------------------------

export function ThreadView({
  threadId,
  onChanged,
  onDeleted,
  onBack,
}: {
  threadId: number;
  onChanged: () => void;
  onDeleted: () => void;
  onBack?: () => void;
}) {
  const { t: tr } = useI18n();
  const thread = useApi<Thread>(`/threads/${threadId}`);
  const messages = useApi<Message[]>(`/threads/${threadId}/messages`);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);
  const { toast, confirm } = useFeedback();

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.data]);

  const t = thread.data;
  if (thread.error) return <div className="p-4"><ErrorBlock message={thread.error} onRetry={thread.reload} /></div>;
  if (!t) return <LoadingBlock />;

  const patch = async (body: Partial<Pick<Thread, 'title' | 'status'>>) => {
    try {
      const updated = await api.patch<Thread>(`/threads/${t.id}`, body);
      thread.setData(updated);
      onChanged();
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };

  const remove = async () => {
    const ok = await confirm({
      title: tr('threads.deleteTitle'),
      message: tr('threads.deleteMessage'),
      confirmLabel: tr('common.delete'),
      danger: true,
    });
    if (!ok) return;
    try {
      await api.del(`/threads/${t.id}`);
      toast(tr('threads.deleted'));
      onDeleted();
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b border-slate-200 bg-white px-4 py-3">
        <div className="flex items-start gap-2">
          {onBack && (
            <IconButton label={tr('common.back')} onClick={onBack} className="-ml-2 lg:hidden">
              <ArrowLeft className="size-4" />
            </IconButton>
          )}
          <div className="min-w-0 flex-1">
            {editing ? (
              <form
                className="flex items-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (title.trim()) void patch({ title }).then(() => setEditing(false));
                }}
              >
                <Input value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
                <IconButton label={tr('common.save')} type="submit">
                  <Check className="size-4" />
                </IconButton>
                <IconButton label={tr('common.cancel')} onClick={() => setEditing(false)}>
                  <X className="size-4" />
                </IconButton>
              </form>
            ) : (
              <h2 className="truncate text-base font-semibold text-slate-900">{t.title}</h2>
            )}
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
              <ThreadTypeBadge type={t.type} />
              {t.status === 'resolved' && <Badge icon={<CheckCircle2 className="size-3" />}>{tr('threads.status.resolved')}</Badge>}
              {t.property_nickname && (
                <Link to={`/properties/${t.property_id}`} className="inline-flex items-center gap-1 hover:text-indigo-600">
                  <Building2 className="size-3.5" />
                  {t.property_nickname}
                </Link>
              )}
              {t.tenant_name && (
                <Link to={`/tenants?open=${t.tenant_id}`} className="inline-flex items-center gap-1 hover:text-indigo-600">
                  <UserRound className="size-3.5" />
                  {t.tenant_name}
                </Link>
              )}
              {t.agency_name && (
                <Link to="/agencies" className="inline-flex items-center gap-1 hover:text-indigo-600">
                  <Handshake className="size-3.5" />
                  {t.agency_name}
                </Link>
              )}
            </div>
          </div>
          {!editing && (
            <div className="flex shrink-0 items-center gap-1">
              <Button
                variant="secondary"
                size="sm"
                icon={t.status === 'open' ? <CheckCircle2 className="size-3.5" /> : <RotateCcw className="size-3.5" />}
                onClick={() => void patch({ status: t.status === 'open' ? 'resolved' : 'open' })}
              >
                <span className="hidden sm:inline">{t.status === 'open' ? tr('threads.resolve') : tr('threads.reopen')}</span>
              </Button>
              <IconButton
                label={tr('threads.rename')}
                onClick={() => {
                  setTitle(t.title);
                  setEditing(true);
                }}
              >
                <Pencil className="size-4" />
              </IconButton>
              <IconButton label={tr('threads.deleteAction')} tone="danger" onClick={() => void remove()}>
                <Trash2 className="size-4" />
              </IconButton>
            </div>
          )}
        </div>
      </div>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto bg-slate-50/70 px-4 py-5">
        {messages.error && <ErrorBlock message={messages.error} onRetry={messages.reload} />}
        {!messages.data ? (
          <LoadingBlock />
        ) : messages.data.length === 0 ? (
          <EmptyState
            icon={<MessagesSquare className="size-5" />}
            title={tr('threads.emptyMessagesTitle')}
            description={t.type === 'internal' ? tr('threads.emptyMessagesInternal') : tr('threads.emptyMessagesLog')}
          />
        ) : (
          <Timeline messages={messages.data} />
        )}
      </div>

      <Composer
        key={t.id}
        thread={t}
        onPosted={() => {
          void messages.reload();
          onChanged();
        }}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Workspace: filters + list + selected thread
// ---------------------------------------------------------------------------

type TypeTab = 'all' | ThreadType;

export default function ThreadsWorkspace({
  baseFilter = {},
  showTypeTabs = false,
  initialType = 'all',
  selectedId,
  onSelect,
  onTypeChange,
  heightClass = 'h-[calc(100vh-11rem)]',
}: {
  baseFilter?: { property_id?: number; tenant_id?: number; agency_id?: number };
  showTypeTabs?: boolean;
  initialType?: TypeTab;
  selectedId: number | null;
  onSelect: (id: number | null) => void;
  onTypeChange?: (t: TypeTab) => void;
  heightClass?: string;
}) {
  const { t: tr } = useI18n();
  const [type, setType] = useState<TypeTab>(initialType);
  const [status, setStatus] = useState<'open' | 'resolved' | 'all'>('all');
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const [creating, setCreating] = useState(false);
  const list = useApi<Thread[]>(
    `/threads${qs({ ...baseFilter, type: type === 'all' ? '' : type, status: status === 'all' ? '' : status, q })}`,
  );

  const changeType = (t: TypeTab) => {
    setType(t);
    onTypeChange?.(t);
  };

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      {showTypeTabs && (
        <div className="px-4 pt-1">
          <Tabs<TypeTab>
            active={type}
            onChange={changeType}
            tabs={[
              { id: 'all', label: tr('threads.tab.all') },
              { id: 'internal', label: tr('threads.tab.internal') },
              { id: 'tenant_log', label: tr('threads.tab.tenantLog') },
              { id: 'agency_log', label: tr('threads.tab.agencyLog') },
            ]}
          />
        </div>
      )}
      <div className={cx('grid min-h-[30rem] lg:grid-cols-[22rem_1fr]', heightClass)}>
        <div className={cx('flex min-h-0 flex-col border-slate-200 lg:border-r', selectedId != null && 'hidden lg:flex')}>
          <div className="space-y-2 border-b border-slate-200 p-3">
            <div className="flex gap-2">
              <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={tr('threads.searchPlaceholder')} />
              <Button icon={<Plus className="size-4" />} onClick={() => setCreating(true)} aria-label={tr('threads.new')} title={tr('threads.new')}>
                <span className="hidden sm:inline">{tr('common.new')}</span>
              </Button>
            </div>
            <Segmented
              value={status}
              onChange={setStatus}
              options={[
                { id: 'all', label: tr('threads.tab.all') },
                { id: 'open', label: tr('threads.status.open') },
                { id: 'resolved', label: tr('threads.status.resolved') },
              ]}
            />
          </div>
          <div className="min-h-0 flex-1 divide-y divide-slate-100 overflow-y-auto">
            {list.error && <div className="p-3"><ErrorBlock message={list.error} onRetry={list.reload} /></div>}
            {!list.data ? (
              <LoadingBlock />
            ) : list.data.length === 0 ? (
              <EmptyState icon={<MessagesSquare className="size-5" />} title={tr('threads.emptyListTitle')} description={tr('threads.emptyListDescription')} />
            ) : (
              list.data.map((t) => (
                <ThreadListItem key={t.id} thread={t} active={t.id === selectedId} onClick={() => onSelect(t.id)} />
              ))
            )}
            {list.loading && list.data && (
              <div className="flex justify-center py-2">
                <Spinner className="size-4" />
              </div>
            )}
          </div>
        </div>
        <div className={cx('min-h-0', selectedId == null && 'hidden lg:block')}>
          {selectedId ? (
            <ThreadView
              key={selectedId}
              threadId={selectedId}
              onChanged={() => void list.reload()}
              onDeleted={() => {
                onSelect(null);
                void list.reload();
              }}
              onBack={() => onSelect(null)}
            />
          ) : (
            <div className="flex h-full items-center justify-center bg-slate-50/70">
              <EmptyState icon={<MessagesSquare className="size-5" />} title={tr('threads.selectTitle')} description={tr('threads.selectDescription')} />
            </div>
          )}
        </div>
      </div>
      {creating && (
        <NewThreadModal
          defaults={{ ...baseFilter, type: type === 'all' ? undefined : type }}
          onClose={() => setCreating(false)}
          onCreated={(t) => {
            setCreating(false);
            void list.reload();
            onSelect(t.id);
          }}
        />
      )}
    </div>
  );
}
