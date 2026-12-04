import type { Metadata } from "next";
import { AgentTestLab } from "@/components/agent-test-lab";

const title = "AI Agent Testing Tool";
const description = "Test AI agents with sample booking scenarios or your own endpoint. Check replies and actions, compare test runs, and download a CSV report.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/" },
  openGraph: { title, description, url: "/", siteName: "AI Engineering Hub", type: "website" },
  twitter: { title, description, card: "summary_large_image" },
};

export default function Home() {
  return <AgentTestLab />;
}
