import type { Metadata } from "next";

export const metadata: Metadata = { title: "Reset your password", description: "Get a link to reset your MatXchange password.", robots: { index: false, follow: true } };

export default function ForgotLayout({ children }: { children: React.ReactNode }) {
  return children;
}
