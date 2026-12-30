"use client";

export default function Toggle({
  checked,
  onChange,
  label
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label?: string;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-3 select-none">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="sr-only"
      />
      <span className="tgl" data-on={checked} aria-hidden="true"><span /></span>
      {label && <span className="text-sm font-medium text-[var(--text-secondary)]">{label}</span>}
    </label>
  );
}
