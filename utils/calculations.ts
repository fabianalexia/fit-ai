export function todayISO(): string {
  return new Date().toISOString().split('T')[0];
}

export function formatDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-');
  return `${month}/${day}`;
}

export function pct(current: number, target: number): number {
  if (target <= 0) return 0;
  return Math.min(current / target, 1);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function sumField<T>(items: T[], key: keyof T): number {
  return items.reduce((acc, item) => acc + ((item[key] as unknown as number) || 0), 0);
}

export function estimateTDEE(
  weightLbs: number,
  heightInches: number,
  age: number,
  activityMultiplier: number
): number {
  const weightKg = weightLbs * 0.453592;
  const heightCm = heightInches * 2.54;
  const bmr = 10 * weightKg + 6.25 * heightCm - 5 * age + 5;
  return Math.round(bmr * activityMultiplier);
}
