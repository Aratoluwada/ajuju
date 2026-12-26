import type { MatchItem } from "@/lib/content/memory-themes";

export default function MemoryFace({ item }: { item: MatchItem }) {
  return <>
    {item.iconSlug
      // eslint-disable-next-line @next/next/no-img-element
      ? <img className="memory-logo" src={`/brands/${item.iconSlug}.svg`} alt="" />
      : <span className="memory-mark" aria-hidden="true">{item.mark}</span>}
    <small>{item.name}</small>
  </>;
}
