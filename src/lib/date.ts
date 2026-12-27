export function formatRelativeTime(isoString: string): string {
  const normalized = isoString.includes('T') ? isoString : `${isoString.replace(' ', 'T')}Z`;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return isoString;

  const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSeconds < 45) return 'Just now';
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;

  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function getDueDateMeta(dueDate: string | null, status: string) {
  if (!dueDate) return null;
  const todayStr = new Date().toISOString().slice(0, 10);
  const parsed = new Date(`${dueDate}T00:00:00`);
  const formatted = Number.isNaN(parsed.getTime())
    ? dueDate
    : parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

  if (status === 'done') {
    return { label: formatted, tone: 'neutral' as const };
  }
  if (dueDate < todayStr) {
    return { label: `${formatted} · Overdue`, tone: 'overdue' as const };
  }
  if (dueDate === todayStr) {
    return { label: 'Due today', tone: 'soon' as const };
  }
  return { label: formatted, tone: 'neutral' as const };
}
