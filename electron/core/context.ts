/** Keep fresh evidence inside a character budget, preserving action/result identity. */
function excerpt(text: string, budget: number) {
  let low = 0,
    high = Math.min(text.length, Math.max(0, budget));
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (JSON.stringify(text.slice(0, middle)).length <= budget) low = middle;
    else high = middle - 1;
  }
  return text.slice(0, low);
}
function actionSummary(action: any) {
  if (!action || typeof action !== 'object') return action;
  const raw = JSON.stringify(action.args);
  if (!raw || raw.length <= 2500) return action;
  const args: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(action.args || {}).slice(0, 25)) {
    if (typeof value === 'string' && value.length > 600)
      args[key] =
        `[Payload omitted: ${value.length} characters. Read the actual source/output file if needed.]`;
    else if (value === null || ['string', 'number', 'boolean'].includes(typeof value)) args[key] = value;
    else args[key] = { truncated: true, excerpt: excerpt(JSON.stringify(value), 500) };
  }
  return { tool: action.tool, reason: String(action.reason || '').slice(0, 500), args };
}
export function boundedEvidence(value: unknown, budget = 32000): unknown {
  const raw = JSON.stringify(value);
  if (!raw || raw.length <= budget) return value;
  const note =
    'Large output omitted from the session record. Read the source/artifact again or request a narrower tool result.';
  const header = { truncated: true, totalCharacters: raw.length, note };
  return { ...header, evidence: excerpt(raw, budget - JSON.stringify(header).length - 30) };
}
export function boundedEvents<T>(events: T[], budget = 8_000_000, maxEvents = 600) {
  let used = 0,
    start = events.length;
  while (start > Math.max(0, events.length - maxEvents)) {
    const size = JSON.stringify(events[start - 1]).length;
    if (used + size > budget) break;
    used += size;
    start--;
  }
  return events.slice(start);
}
export function boundedHistory(history: unknown[], budget = 48000) {
  const kept: unknown[] = [];
  let used = 0;
  for (const entry of history.slice(-16).reverse()) {
    const available = Math.min(18000, budget - used);
    if (available < 1000) break;
    const original = JSON.stringify(entry);
    const structured =
      entry && typeof entry === 'object'
        ? { ...entry, ...('action' in entry ? { action: actionSummary(entry.action) } : {}) }
        : entry;
    const raw = JSON.stringify(structured);
    let value: unknown = structured;
    if (raw.length > available) {
      const data = structured as any;
      let header: Record<string, unknown> = {
        truncated: true,
        totalCharacters: original.length,
        ...(data?.action ? { action: data.action } : {}),
        ...(data?.message ? { message: String(data.message).slice(0, 1000) } : {}),
        note: 'Inspect a narrower file/page range for omitted details.',
      };
      if (JSON.stringify(header).length > available - 300)
        header = {
          truncated: true,
          action: { tool: data?.action?.tool },
          note: 'Inspect a narrower file/page range for omitted details.',
        };
      const evidence = JSON.stringify(data?.result ?? data?.error ?? structured);
      value = { ...header, evidence: excerpt(evidence, available - JSON.stringify(header).length - 30) };
    }
    const size = JSON.stringify(value).length;
    if (size > available) throw new Error('Context budget could not be respected.');
    kept.unshift(value);
    used += size;
  }
  return kept;
}
