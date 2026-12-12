const kshNumberFormat = new Intl.NumberFormat("en-KE", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatKsh(value: number | string) {
  return `KSh ${kshNumberFormat.format(Number(value))}`;
}
