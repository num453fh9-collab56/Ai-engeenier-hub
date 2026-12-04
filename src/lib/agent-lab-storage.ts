"use client";

import { useSyncExternalStore } from "react";
import { maxAgentTests, type AgentTest, type AgentTestOutcome } from "@/lib/agent-tests";

export type AgentLabMode = "sample" | "endpoint";

export type SavedBaseline = {
  runId: string;
  label: string;
  results: AgentTestOutcome[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isAgentTest(value: unknown): value is AgentTest {
  return isRecord(value) && typeof value.id === "string" && value.id.length > 0
    && typeof value.name === "string" && typeof value.message === "string"
    && typeof value.expectedPhrase === "string" && typeof value.action === "string"
    && (value.actionRule === "ignore" || value.actionRule === "require" || value.actionRule === "forbid");
}

function parseScenarios(value: unknown): AgentTest[] | null {
  if (!Array.isArray(value) || value.length > maxAgentTests || !value.every(isAgentTest)) return null;
  return new Set(value.map((test) => test.id)).size === value.length ? value : null;
}

function isAgentTestOutcome(value: unknown): value is AgentTestOutcome {
  return isRecord(value) && isAgentTest(value.test)
    && (value.outcome === "pass" || value.outcome === "fail" || value.outcome === "error" || value.outcome === "unverified");
}

function parseBaseline(value: unknown): SavedBaseline | null {
  if (!isRecord(value) || typeof value.runId !== "string" || typeof value.label !== "string"
    || !Array.isArray(value.results) || !value.results.length || value.results.length > maxAgentTests
    || !value.results.every(isAgentTestOutcome)) return null;
  return {
    runId: value.runId,
    label: value.label,
    results: value.results.map(({ test, outcome }) => ({ test, outcome })),
  };
}

function createStorage<T>(key: string, parse: (value: unknown) => T | null) {
  let cachedRaw: string | null = null;
  let value: T | null = null;
  let memoryOnly = false;
  const listeners = new Set<() => void>();

  function read() {
    if (memoryOnly) return value;
    try {
      const raw = localStorage.getItem(key);
      if (raw !== cachedRaw) {
        cachedRaw = raw;
        value = null;
        if (raw !== null) value = parse(JSON.parse(raw));
      }
    } catch {}
    return value;
  }

  function write(next: T | null) {
    value = next;
    try {
      const raw = next === null ? null : JSON.stringify(next);
      if (raw === null) localStorage.removeItem(key);
      else localStorage.setItem(key, raw);
      cachedRaw = raw;
      memoryOnly = false;
    } catch {
      memoryOnly = true;
    }
    listeners.forEach((listener) => listener());
    return !memoryOnly;
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    function onStorage(event: StorageEvent) {
      if (event.key === key || event.key === null) listener();
    }
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("storage", onStorage);
      listeners.delete(listener);
    };
  }

  return { read, write, subscribe };
}

const scenarios = createStorage("aeh:agent-lab:scenarios:v1", parseScenarios);
const baselines = {
  sample: createStorage("aeh:agent-lab:baseline:sample:v1", parseBaseline),
  endpoint: createStorage("aeh:agent-lab:baseline:endpoint:v1", parseBaseline),
};

export function useSavedAgentScenarios() {
  return useSyncExternalStore(scenarios.subscribe, scenarios.read, () => null);
}

export const saveAgentScenarios = scenarios.write;

export function useSavedAgentBaseline(mode: AgentLabMode) {
  const baseline = baselines[mode];
  return useSyncExternalStore(baseline.subscribe, baseline.read, () => null);
}

export function saveAgentBaseline(mode: AgentLabMode, baseline: SavedBaseline | null) {
  return baselines[mode].write(baseline);
}
