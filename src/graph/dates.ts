import type { GraphNode } from './types';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const format = (d: string) => { const [y, m] = d.split('-'); return m ? `${MONTHS[Number(m) - 1]} ${y}` : y; };

/** 'Jun 2023 to Dec 2026', or nothing when the website gives no date. */
export function formatPeriod(n: GraphNode) {
  const { start, end } = n.meta ?? {};
  if (!start) return undefined;
  return end ? `${format(start)} to ${format(end)}` : format(start);
}
