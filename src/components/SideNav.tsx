"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "./Icon";

/** [href, label, icon] for a link; ["#", "Section title"] for a section heading. */
export type NavItem = [string, string, string?];

export default function SideNav({ links }: { links: NavItem[] }) {
  const path = usePathname();
  // the longest matching prefix wins, so /yard/batches highlights "Batches", not "Weigh-in"
  const active = links
    .map(([href]) => href)
    .filter((href) => href !== "#" && (path === href || path.startsWith(href + "/")))
    .sort((a, b) => b.length - a.length)[0];
  return (
    <nav className="side-nav" aria-label="Main">
      {links.map(([href, label, icon], i) =>
        href === "#" ? (
          <div key={`s${i}`} className="nav-section">{label}</div>
        ) : (
          <Link key={href} href={href} aria-current={href === active ? "page" : undefined}>
            <Icon name={icon ?? "overview"} />
            {label}
          </Link>
        ),
      )}
    </nav>
  );
}
