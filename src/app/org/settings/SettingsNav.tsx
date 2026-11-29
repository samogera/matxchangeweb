"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS: [string, string, string][] = [
  ["/org/settings", "Organization", "Name, contacts and how you appear"],
  ["/org/settings/documents", "Documents", "Certificates and licences"],
  ["/org/settings/locations", "Locations", "Yards, hubs and plants on the map"],
  ["/org/settings/team", "Team and access", "Who can do what"],
  ["/org/settings/payments", "Payments", "Paying collectors"],
  ["/org/settings/scales", "Scales", "Reading weights automatically"],
  ["/org/settings/fleet", "Fleet", "Trucks, drivers and tracking"],
];

export default function SettingsNav() {
  const path = usePathname();
  return (
    <nav className="st-nav" aria-label="Settings">
      {ITEMS.map(([href, label]) => (
        <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>{label}</Link>
      ))}
    </nav>
  );
}
