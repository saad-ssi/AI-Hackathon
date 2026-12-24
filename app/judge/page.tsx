import JudgePage from "@/components/JudgePage";

export const dynamic = "force-dynamic";
export const metadata = { title: "Judging | Agent-A-Thon 2026", robots: { index: false } };

// Stages 2 and 3 together: every judge scores Creativity & uniqueness, Business value and Presentation & live product
// for each finalist, in presentation order.
export default function Judging() {
  return <JudgePage />;
}
