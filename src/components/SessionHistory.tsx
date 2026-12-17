import { History, Loader2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { SessionSummary } from '../../shared/types';
import { translator } from '../lib/i18n';

export function SessionHistory({
  locale,
  workspace,
  onClose,
  onError,
}: {
  locale: string;
  workspace: string;
  onClose: () => void;
  onError: (message: string) => void;
}) {
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [restoring, setRestoring] = useState(false);
  const [query, setQuery] = useState('');
  const t = translator(locale);
  const zh = locale === 'zh-CN';
  useEffect(() => {
    let alive = true;
    window.ra
      .sessions()
      .then((v) => {
        if (alive) setSessions(v);
      })
      .catch((e) => onError(e.message))
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [onError]);
  const matching = sessions.filter((s) =>
    (s.title + ' ' + s.workspace).toLocaleLowerCase().includes(query.toLocaleLowerCase()),
  );
  return (
    <div className="modal-backdrop">
      <section
        className="modal session-history"
        role="dialog"
        aria-modal="true"
        aria-label={t('sessionHistory')}
      >
        <button className="modal-close icon-button" aria-label="Close session history" onClick={onClose}>
          <X size={20} />
        </button>
        <span className="eyebrow">PERSONAL RESEARCH</span>
        <h2>
          <History size={21} /> {t('sessionHistory')}
        </h2>
        <p>
          {zh
            ? '开始新会话或切换目录前自动归档。恢复只加载讨论，不会重新执行操作；请先打开对应研究目录。'
            : 'Sessions are archived before a new session or folder change. Restoring loads the conversation without replaying actions. Open the matching research folder first.'}
        </p>
        <input
          aria-label="Filter session history"
          placeholder={zh ? '搜索会话或目录' : 'Search a session or folder'}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {loading ? (
          <p>
            <Loader2 className="spin" size={16} />
          </p>
        ) : !matching.length ? (
          <p>{t('empty')}</p>
        ) : (
          <div className="session-list">
            {matching.slice(0, 100).map((s) => (
              <article key={s.id} className="session-row">
                <div>
                  <strong>{s.title}</strong>
                  <span>
                    {new Date(s.updatedAt).toLocaleString(locale)} · {s.eventCount}{' '}
                    {zh ? '条记录' : 'events'}
                  </span>
                  <code title={s.workspace}>{s.workspace}</code>
                </div>
                <button
                  className="secondary"
                  disabled={restoring || s.workspace !== workspace}
                  title={
                    s.workspace !== workspace
                      ? zh
                        ? '请先打开对应研究目录'
                        : 'Open this research folder first'
                      : undefined
                  }
                  onClick={async () => {
                    setRestoring(true);
                    try {
                      await window.ra.restoreSession(s.id);
                      onClose();
                    } catch (e) {
                      onError((e as Error).message);
                    } finally {
                      setRestoring(false);
                    }
                  }}
                >
                  {zh ? '恢复' : 'Restore'}
                </button>
              </article>
            ))}
          </div>
        )}
        {matching.length > 100 && (
          <p>
            {zh
              ? '显示最近的 100 个匹配会话，请搜索以缩小范围。'
              : 'Showing the most recent100 matches. Search to narrow the list.'}
          </p>
        )}
      </section>
    </div>
  );
}
