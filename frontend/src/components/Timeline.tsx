import { useI18n } from '../i18n';
import type { WfEvent } from '../lib/types';
import { Empty } from './ui';

export default function Timeline({ events }: { events: WfEvent[] }) {
  const { t, fmtDate } = useI18n();
  if (!events.length) return <Empty text={t('inc.noEvents')} />;
  return (
    <ol className="relative ml-3 border-l border-slate-200">
      {[...events].reverse().map((e) => (
        <li key={e.id} className="mb-5 ml-5">
          <span className="absolute -left-[7px] mt-1 h-3.5 w-3.5 rounded-full border-2 border-white bg-socadel-blue" />
          <div className="flex flex-wrap items-baseline gap-x-3">
            <span className="text-sm font-semibold text-slate-800">{t(`s.${e.step_key}`)}</span>
            <span className="text-xs text-slate-500">{fmtDate(e.created_at)}{e.user_name ? ` · ${e.user_name}` : ''}</span>
          </div>
          {e.work_order_id && <span className="text-xs text-slate-400">OT #{e.work_order_id}</span>}
        </li>
      ))}
    </ol>
  );
}
