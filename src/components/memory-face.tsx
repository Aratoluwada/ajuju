import type { MatchItem } from "@/lib/content/memory-themes";

export default function MemoryFace({ item }: { item: MatchItem }) {
  return <>
    {item.iconSlug
      // eslint-disable-next-line @next/next/no-img-element
      ? <span className="memory-tech-mark developer"><img className="memory-brand-icon" src={`/brands/${item.iconSlug}.svg`} alt="" /></span>
      : <span className={`memory-tech-mark ${item.tone}`}>{item.mark}</span>}
    <span className="memory-tech-name">{item.name}</span>
  </>;
}
