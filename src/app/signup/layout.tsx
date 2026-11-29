import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Create your account",
  description: "Join MatXchange as a collector, recycling yard, recycler, producer, waste collection company or regulator. Free to start, built for Kenya.",
  alternates: { canonical: "/signup" },
};

export default function SignupLayout({ children }: { children: React.ReactNode }) {
  return children;
}
