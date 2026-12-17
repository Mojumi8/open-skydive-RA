/** Keep fresh evidence, with explicit truncation, inside a predictable character budget. */
export function boundedHistory(history: unknown[], budget = 48000) {
  const kept: unknown[] = [];
  let used = 0;
  for (const entry of history.slice(-16).reverse()) {
    const raw = JSON.stringify(entry);
    const available = Math.min(18000, budget - used);
    if (available < 1000) break;
    if (raw.length <= available) {
      kept.unshift(entry);
      used += raw.length;
    } else {
      kept.unshift({
        truncated: true,
        totalCharacters: raw.length,
        evidence: raw.slice(0, available - 150),
        note: 'Inspect a narrower file/page range for omitted details.',
      });
      used += available;
    }
  }
  return kept;
}
