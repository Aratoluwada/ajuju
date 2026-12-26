import { AVATARS, Avatar } from "./art";

export default function AvatarPicker({ value, onChange }: { value: number; onChange: (avatar: number) => void }) {
  return (
    <div className="avatar-picker" role="radiogroup" aria-label="Pick your player">
      {AVATARS.map((label, id) => (
        <button key={label} type="button" role="radio" aria-checked={value === id} aria-label={`Player with ${label}`} onClick={() => onChange(id)}><Avatar id={id} size={96} /></button>
      ))}
    </div>
  );
}
