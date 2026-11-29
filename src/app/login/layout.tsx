import type { Metadata } from "next";

// Keep the sign-in screen out of search results so Google shows the home page for "MatXchange".
export const metadata: Metadata = { title: "Sign in", robots: { index: false, follow: true } };

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
