type Props<T extends string | number> = {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};

/** A row of buttons where one is chosen. */
export default function Choice<T extends string | number>({ label, options, value, onChange }: Props<T>) {
  return (
    <fieldset className="choice">
      <legend>{label}</legend>
      <div>{options.map((option) => <button key={option.value} type="button" aria-pressed={option.value === value} onClick={() => onChange(option.value)}>{option.label}</button>)}</div>
    </fieldset>
  );
}

export const ROUND_CHOICES = [{ value: 3, label: "3" }, { value: 5, label: "5" }, { value: 10, label: "10" }, { value: 0, label: "Endless" }];
