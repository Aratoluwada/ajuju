"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "./icon";

const TABS = [
  { href: "/", icon: "home", label: "Home" },
  { href: "/friends", icon: "friends", label: "Friends" },
  { href: "/stickers", icon: "stickers", label: "Stickers" },
  { href: "/profile", icon: "me", label: "Me" },
] as const;

/** A main screen with the bottom bar. */
export default function TabScreen({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const pathname = usePathname();
  return <>
    <main className={`screen has-tabs ${className}`}>{children}</main>
    <nav className="tabs" aria-label="Main">
      {TABS.map(({ href, icon, label }) => {
        const here = pathname === href;
        return <Link key={href} href={href} aria-current={here ? "page" : undefined}><Icon name={icon} filled={here && icon === "home"} />{label}</Link>;
      })}
    </nav>
  </>;
}
