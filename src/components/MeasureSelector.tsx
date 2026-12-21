"use client";

export function MeasureSelector({
  measures,
  current,
  onJump,
}: {
  measures: number[];
  current: number;
  onJump: (measure: number) => void;
}) {
  return (
    <label className="grid gap-1 text-sm font-semibold">
      Measure
      <select
        value={current}
        onChange={(event) => onJump(Number(event.target.value))}
        className="h-11 rounded-xl border border-line bg-card px-3 font-normal"
      >
        {measures.map((measure, index) => (
          <option key={`${measure}-${index}`} value={measure}>
            Measure {measure}
          </option>
        ))}
      </select>
    </label>
  );
}
