import { useState } from 'react';
import type { RunState } from '../../shared/types';
import { translator } from '../lib/i18n';
export function ApprovalCard({
  pending,
  locale,
  onError,
}: {
  pending: NonNullable<RunState['pending']>;
  locale: string;
  onError: (m: string) => void;
}) {
  const t = translator(locale);
  const [values, setValues] = useState<Record<string, unknown>>(() =>
    Object.fromEntries(
      Object.entries(pending.form?.schema.properties || {}).map(([key, p]) => [
        key,
        p.default ??
          (p.type === 'boolean' ? false : p.type === 'number' || p.type === 'integer' ? '' : ''),
      ]),
    ),
  );
  const [waiting, setWaiting] = useState(false);
  const required = pending.form?.schema.required || [];
  const valid = required.every((key) => values[key] !== '' && values[key] !== undefined);
  const decide = async (allow: boolean) => {
    setWaiting(true);
    try {
      await window.ra.approve(pending.id, allow, allow ? values : undefined);
    } catch (e) {
      onError((e as Error).message);
      setWaiting(false);
    }
  };
  return (
    <div className="approval-card">
      <span className="eyebrow">{t('review')}</span>
      <h3>{pending.action.tool.replaceAll('_', ' ')}</h3>
      <p>{pending.action.reason}</p>
      {pending.form ? (
        <div className="approval-fields">
          {Object.entries(pending.form.schema.properties).map(([key, p]) => (
            <label className="field" key={key}>
              <span>
                {p.title || key}
                {required.includes(key) ? ' *' : ''}
              </span>
              {p.type === 'boolean' ? (
                <input
                  type="checkbox"
                  checked={values[key] === true}
                  onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.checked }))}
                />
              ) : p.enum ? (
                <select
                  value={String(values[key] ?? '')}
                  onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))}
                >
                  <option value="">Choose…</option>
                  {p.enum.map((x) => (
                    <option key={String(x)} value={String(x)}>
                      {String(x)}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type={p.type === 'number' || p.type === 'integer' ? 'number' : 'text'}
                  value={String(values[key] ?? '')}
                  onChange={(e) =>
                    setValues((v) => ({
                      ...v,
                      [key]:
                        p.type === 'number' || p.type === 'integer'
                          ? e.target.value === ''
                            ? ''
                            : Number(e.target.value)
                          : e.target.value,
                    }))
                  }
                />
              )}
              <small>{p.description}</small>
            </label>
          ))}
        </div>
      ) : (
        <pre>{JSON.stringify(pending.action.args, null, 2)}</pre>
      )}
      <div className="approval-buttons">
        <button className="secondary" disabled={waiting} onClick={() => void decide(false)}>
          {t('decline')}
        </button>
        <button className="primary" disabled={waiting || !valid} onClick={() => void decide(true)}>
          {t('approve')}
        </button>
      </div>
    </div>
  );
}
