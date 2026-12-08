import { useSearchParams } from 'react-router';
import ThreadsWorkspace from '../components/Threads';
import { PageHeader } from '../components/ui';
import { useI18n } from '../lib/i18n';
import type { ThreadType } from '../types';

const TYPES = ['all', 'internal', 'tenant_log', 'agency_log'] as const;
type TypeTab = (typeof TYPES)[number];

export default function MessagesPage() {
  const { t } = useI18n();
  const [params, setParams] = useSearchParams();
  const selected = Number(params.get('thread')) || null;
  const typeParam = params.get('type') as TypeTab | null;
  const type: TypeTab = typeParam && TYPES.includes(typeParam) ? typeParam : 'all';

  const update = (next: { thread?: number | null; type?: TypeTab }) => {
    const p = new URLSearchParams(params);
    if (next.thread !== undefined) {
      if (next.thread) p.set('thread', String(next.thread));
      else p.delete('thread');
    }
    if (next.type !== undefined) {
      if (next.type === 'all') p.delete('type');
      else p.set('type', next.type as ThreadType);
    }
    setParams(p, { replace: true });
  };

  return (
    <>
      <PageHeader title={t('messages.title')} subtitle={t('messages.subtitle')} />
      <ThreadsWorkspace
        showTypeTabs
        initialType={type}
        selectedId={selected}
        onSelect={(id) => update({ thread: id })}
        onTypeChange={(next) => update({ type: next })}
        heightClass="h-[calc(100vh-14rem)]"
      />
    </>
  );
}
