import { LEVELS, levelName, type Level } from "@/lib/games/levels";

type Props = { value: Level; onChange: (level: Level) => void; note?: string };

/** Five bars that fill up as the game gets harder. */
export default function LevelPicker({ value, onChange, note }: Props) {
  return (
    <fieldset className="level-picker">
      <legend>Level</legend>
      <div>
        {LEVELS.map(({ level, name }) => (
          <button key={level} type="button" className={level <= value ? "filled" : ""} aria-pressed={level === value} aria-label={name} onClick={() => onChange(level)}><i /></button>
        ))}
      </div>
      <p role="status"><strong>{levelName(value)}</strong>{note && <span>{note}</span>}</p>
    </fieldset>
  );
}
