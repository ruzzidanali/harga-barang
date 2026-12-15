const rm = new Intl.NumberFormat("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function formatRM(n: number): string {
  return `RM ${rm.format(n)}`;
}

const DAY = 86_400_000;
const utc = (isoDate: string) => Date.parse(`${isoDate.slice(0, 10)}T00:00:00Z`);

export function daysAgo(priceDate: string, today: string): number {
  return Math.round((utc(today) - utc(priceDate)) / DAY);
}

/** A price is "old" (lama) when it was recorded more than 30 days before today. */
export function isOld(priceDate: string, today: string): boolean {
  return daysAgo(priceDate, today) > 30;
}

/** Today's date in Malaysia as yyyy-mm-dd. */
export function todayKL(now: Date = new Date()): string {
  return new Date(now.getTime() + 8 * 3_600_000).toISOString().slice(0, 10);
}
