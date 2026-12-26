import Link from "next/link";
import Icon from "./icon";

export default function FormTop({ href, label = "Back" }: { href: string; label?: string }) {
  return <header className="game-top"><Link href={href} className="round-button" aria-label={label}><Icon name="back" /></Link></header>;
}
