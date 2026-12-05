import { useState } from 'react';
import { useI18n } from '../i18n';

const OTHER = '__other__';

/**
 * A dropdown with the choices of the document, plus "Other": the user can then type a value.
 * An empty list still gives a usable field (only "Other" is offered).
 */
export default function ChoiceField({ options, value, onChange, placeholder, label, labels }: {
  options: string[]; value: string; onChange: (v: string) => void; placeholder?: string; label: string; labels?: Record<string, string>;
}) {
  const { t } = useI18n();
  const isOther = value !== '' && !options.includes(value);
  const [custom, setCustom] = useState(isOther);
  const showText = custom || isOther;
  return (
    <div className="space-y-2">
      <select
        className="input"
        aria-label={label}
        value={showText ? OTHER : value}
        onChange={(e) => {
          if (e.target.value === OTHER) { setCustom(true); onChange(''); }
          else { setCustom(false); onChange(e.target.value); }
        }}
      >
        <option value="">{placeholder ?? t('c.select')}</option>
        {options.map((o) => <option key={o} value={o}>{labels?.[o] ?? o}</option>)}
        <option value={OTHER}>{t('c.other')}</option>
      </select>
      {showText && (
        <input className="input" aria-label={`${label} — ${t('c.specify')}`} placeholder={t('c.specify')} value={value} onChange={(e) => onChange(e.target.value)} />
      )}
    </div>
  );
}
