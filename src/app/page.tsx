import type { Metadata } from "next";
import { AgentTestLab } from "@/components/agent-test-lab";

const title = "AI Agent Testing";
const description = "Run customer scenarios against your AI agent, check its replies and actions, and download a client-ready test report.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/" },
  openGraph: { title, description },
  twitter: { title, description },
};

export default function Home() {
  return <AgentTestLab />;
}
