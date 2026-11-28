"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function SideNav({ links }: { links: [string, string][] }) {
  const path = usePathname();
  // the longest matching prefix wins, so /yard/batches highlights "Batches", not "Weigh-in"
  const active = links
    .map(([href]) => href)
    .filter((href) => path === href || path.startsWith(href + "/"))
    .sort((a, b) => b.length - a.length)[0];
  return (
    <nav className="side-nav" aria-label="Main">
      {links.map(([href, label]) => (
        <Link key={href} href={href} aria-current={href === active ? "page" : undefined}>
          {label}
        </Link>
      ))}
    </nav>
  );
}
