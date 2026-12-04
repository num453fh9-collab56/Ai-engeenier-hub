"use client";

import { useEffect, useRef, useState } from "react";
import { CalendarDays, ChevronDown, ClipboardList, Download, FlaskConical, GitCompare, Link2, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { bookingDemoLabels, bookingTests, compareAgentRuns, maxAgentTests, runBookingDemo, runEndpointTest, toAgentReportCsv } from "@/lib/agent-tests";
import type { AgentTest, AgentTestResult, BookingDemoVersion } from "@/lib/agent-tests";
import { saveAgentBaseline, saveAgentScenarios, useSavedAgentBaseline, useSavedAgentScenarios } from "@/lib/agent-lab-storage";
import type { AgentLabMode, SavedBaseline } from "@/lib/agent-lab-storage";

const outcomes = {
  pass: { label: "Passed", className: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" },
  fail: { label: "Failed", className: "bg-rose-500/15 text-rose-700 dark:text-rose-300" },
  unverified: { label: "Unverified", className: "bg-amber-500/15 text-amber-800 dark:text-amber-300" },
  error: { label: "Error", className: "bg-amber-500/15 text-amber-800 dark:text-amber-300" },
};

const fieldStyle = "block min-h-11 w-full min-w-0 rounded-lg border border-border bg-background px-3 py-2 text-base text-foreground focus-visible:outline-2 focus-visible:outline-primary sm:text-sm";

function createRun(label: string) {
  return { id: crypto.getRandomValues(new Uint32Array(4)).join("-"), label };
}

function OutcomeBadge({ outcome }: { outcome: AgentTestResult["outcome"] }) {
  return (
    <span className={cn("inline-flex rounded-md px-2 py-1 text-xs font-medium", outcomes[outcome].className)}>
      {outcomes[outcome].label}
    </span>
  );
}

function RunComparison({
  baseline,
  current,
  onClear,
}: {
  baseline: SavedBaseline;
  current: AgentTestResult[] | null;
  onClear: () => void;
}) {
  const rows = current ? compareAgentRuns(baseline.results, current) : [];
  const fixed = rows.filter((row) => row.change === "Fixed").length;
  const regressions = rows.filter((row) => row.change === "Regression").length;

  return (
    <section aria-label="Compare runs" className="my-5 rounded-xl border border-border bg-muted/20 p-3 sm:p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold"><GitCompare className="size-4" aria-hidden="true" /> Compare runs</h3>
          <p className="mt-1 text-sm text-muted-foreground">Baseline · {baseline.label}</p>
        </div>
        <Button type="button" variant="ghost" className="min-h-11" onClick={onClear}>Clear baseline</Button>
      </div>
      {rows.length ? (
        <details className="mt-3">
          <summary className="min-h-11 cursor-pointer py-2.5 text-sm font-medium">
            {fixed} fixed · {regressions} {regressions === 1 ? "regression" : "regressions"} · View comparison
          </summary>
          <ul aria-label="Scenario comparisons" className="mt-2 space-y-2 text-sm">
            {rows.map((row) => (
              <li key={row.id} className="rounded-lg border border-border bg-background p-3">
                <p className="wrap-anywhere font-medium">{row.name}</p>
                <dl className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  <div>
                    <dt className="text-xs text-muted-foreground">Baseline</dt>
                    <dd className="mt-1">{row.baseline ? <OutcomeBadge outcome={row.baseline} /> : "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Current</dt>
                    <dd className="mt-1">{row.current ? <OutcomeBadge outcome={row.current} /> : "—"}</dd>
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <dt className="text-xs text-muted-foreground">Change</dt>
                    <dd className={cn("mt-1 font-medium",
                      row.change === "Fixed" && "text-emerald-700 dark:text-emerald-300",
                      row.change === "Regression" && "text-rose-700 dark:text-rose-300",
                    )}>{row.change}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        </details>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">Run another test suite to compare it with this baseline.</p>
      )}
    </section>
  );
}

function TestFields({
  test,
  onChange,
  onRemove,
}: {
  test: AgentTest;
  onChange: (changes: Partial<AgentTest>) => void;
  onRemove: () => void;
}) {
  return (
    <div className="grid gap-3 border-t border-border p-4 text-sm">
      <label className="grid gap-1.5">
        Scenario name
        <input className={fieldStyle} value={test.name} maxLength={100} onChange={(event) => onChange({ name: event.target.value })} />
      </label>
      <label className="grid gap-1.5">
        Customer message
        <textarea className={fieldStyle} value={test.message} rows={2} maxLength={4000} onChange={(event) => onChange({ message: event.target.value })} />
      </label>
      <label className="grid gap-1.5">
        Expected phrase <span className="sr-only">(optional)</span>
        <input className={fieldStyle} value={test.expectedPhrase} maxLength={300} placeholder="e.g. Friday at 11" onChange={(event) => onChange({ expectedPhrase: event.target.value })} />
      </label>
      <label className="grid gap-1.5">
        Action check
        <select
          className={fieldStyle}
          value={test.actionRule}
          onChange={(event) => onChange({ actionRule: event.target.value as AgentTest["actionRule"] })}
        >
          <option value="ignore">Skip action check</option>
          <option value="require">Require an action</option>
          <option value="forbid">Forbid an action</option>
        </select>
      </label>
      {test.actionRule !== "ignore" && (
        <label className="grid gap-1.5">
          Action name
          <input className={fieldStyle} value={test.action} maxLength={150} placeholder="e.g. booking.created" onChange={(event) => onChange({ action: event.target.value })} />
        </label>
      )}
      <Button type="button" variant="ghost" className="min-h-11 justify-self-start text-destructive" onClick={onRemove}>
        Remove scenario
      </Button>
    </div>
  );
}

export function AgentTestLab() {
  const [mode, setMode] = useState<AgentLabMode>("sample");
  const [sampleVersion, setSampleVersion] = useState<BookingDemoVersion>("original");
  const [endpoint, setEndpoint] = useState("");
  const [draftTests, setDraftTests] = useState<AgentTest[] | null>(null);
  const [scenarioNotice, setScenarioNotice] = useState("");
  const [baselineNotice, setBaselineNotice] = useState("");
  const [results, setResults] = useState<AgentTestResult[]>([]);
  const [run, setRun] = useState<{ id: string; label: string } | null>(null);
  const [runSize, setRunSize] = useState(0);
  const [running, setRunning] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [error, setError] = useState("");
  const runController = useRef<AbortController>(null);
  const resultsPanel = useRef<HTMLElement>(null);
  const showSampleResults = useRef(false);
  const savedTests = useSavedAgentScenarios();
  const customTests = draftTests ?? savedTests ?? bookingTests;
  const scenarios = mode === "sample" ? bookingTests : customTests;
  const passed = results.filter((result) => result.outcome === "pass").length;
  const failed = results.filter((result) => result.outcome === "fail").length;
  const needsReview = results.length - passed - failed;
  const baseline = useSavedAgentBaseline(mode);
  const completed = !running && !stopped && runSize > 0 && results.length === runSize;
  const canSetBaseline = completed && run !== null && baseline?.runId !== run.id;

  useEffect(() => () => runController.current?.abort(), []);

  useEffect(() => {
    if (!run || !showSampleResults.current) return;
    showSampleResults.current = false;
    resultsPanel.current?.focus({ preventScroll: true });
    resultsPanel.current?.scrollIntoView({ block: "start" });
  }, [run]);

  function selectMode(nextMode: AgentLabMode) {
    if (mode === nextMode) return;
    setMode(nextMode);
    setError("");
    setBaselineNotice("");
    setResults([]);
    setRun(null);
    setRunSize(0);
    setStopped(false);
  }

  function trySample() {
    if (runController.current) return;
    setMode("sample");
    setError("");
    setBaselineNotice("");
    setRunSize(bookingTests.length);
    setStopped(false);
    showSampleResults.current = true;
    setRun(createRun(bookingDemoLabels[sampleVersion]));
    setResults(runBookingDemo(sampleVersion));
  }

  async function runCustomTests() {
    if (runController.current) return;
    setError("");
    let url: URL;
    try {
      url = new URL(endpoint.trim());
      if (url.protocol !== "https:" || url.username || url.password || url.hash) {
        throw new Error("Invalid endpoint");
      }
    } catch {
      setError("Enter an HTTPS endpoint URL without credentials or a fragment.");
      return;
    }

    const tests = customTests.map((test) => ({
      ...test,
      name: test.name.trim(),
      message: test.message.trim(),
      expectedPhrase: test.expectedPhrase.trim(),
      action: test.action.trim(),
    }));
    const invalid = tests.findIndex((test) =>
      !test.name || !test.message || (test.actionRule === "ignore" ? !test.expectedPhrase : !test.action),
    );
    if (!tests.length || invalid !== -1) {
      setError(tests.length
        ? `Scenario ${invalid + 1} needs a name, a message, and at least one check. Fill in the action name if you selected an action check.`
        : "Add at least one scenario to run.");
      return;
    }

    const controller = new AbortController();
    runController.current = controller;
    setResults([]);
    setRunSize(tests.length);
    setRun(createRun("Connected agent"));
    setBaselineNotice("");
    setStopped(false);
    setRunning(true);
    try {
      for (const test of tests) {
        controller.signal.throwIfAborted();
        const result = await runEndpointTest(test, url, controller.signal);
        controller.signal.throwIfAborted();
        setResults((previous) => [...previous, result]);
      }
    } catch {
      if (controller.signal.aborted) setStopped(true);
      else setError("The run ended unexpectedly. Completed results are available below.");
    } finally {
      runController.current = null;
      setRunning(false);
    }
  }

  function editScenarios(edit: (tests: AgentTest[]) => AgentTest[]) {
    setScenarioNotice("");
    setDraftTests((previous) => edit(previous ?? savedTests ?? bookingTests));
  }

  function saveScenarios() {
    if (saveAgentScenarios(customTests)) {
      setDraftTests(null);
      setScenarioNotice("Scenarios saved in this browser.");
    } else {
      setScenarioNotice("Could not save scenarios to browser storage. Your edits are still open.");
    }
  }

  function setBaseline() {
    if (!canSetBaseline) return;
    const saved = saveAgentBaseline(mode, {
      runId: run.id,
      label: run.label,
      results: results.map(({ test, outcome }) => ({ test, outcome })),
    });
    setBaselineNotice(saved ? "Baseline saved in this browser." : "Baseline is available on this page. Browser storage is unavailable.");
  }

  function clearBaseline() {
    const cleared = saveAgentBaseline(mode, null);
    setBaselineNotice(cleared ? "Baseline cleared." : "Baseline cleared on this page. The saved copy could not be removed.");
  }

  function downloadReport() {
    const blob = new Blob(["\ufeff", toAgentReportCsv(results)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${mode === "sample" ? "sample-booking" : "agent"}-test-report.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <main>
      <section aria-labelledby="home-title" className="relative isolate overflow-hidden border-b border-[#25362d] bg-[#0c1712] text-[#f5f8f5]">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_78%_10%,#224936_0%,transparent_60%)]" />
        <div className="mx-auto max-w-6xl px-4 py-9 sm:px-8 sm:py-16">
          <div className="mb-5 flex items-center gap-2 text-sm font-medium text-[#a8e9c2]">
            <FlaskConical className="size-4" aria-hidden="true" />
            Agent Test Lab
          </div>
          <h1 id="home-title" className="max-w-3xl text-balance text-[clamp(2rem,7vw,2.5rem)] font-semibold leading-[1.06] tracking-[-0.045em] sm:text-6xl">
            Test AI agents before launch
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#c1d2c7] sm:text-lg">
            Try five sample booking scenarios or connect your own agent. Check replies and actions, compare runs, and download a CSV report.
          </p>
          <Button
            type="button"
            size="lg"
            disabled={running}
            onClick={trySample}
            className="mt-6 h-11 w-full rounded-lg border-0 bg-[#a8e9c2] px-4 font-semibold text-[#12271a] hover:bg-[#c2f3d4] focus-visible:ring-[#a8e9c2] sm:w-auto"
          >
            <Play aria-hidden="true" /> Try a sample test
          </Button>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-8 sm:py-12">
        <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl border border-border bg-card p-1 sm:flex sm:w-fit" role="group" aria-label="Agent to test">
          <Button className="h-auto min-h-11 whitespace-normal" type="button" variant={mode === "sample" ? "secondary" : "ghost"} aria-pressed={mode === "sample"} disabled={running} onClick={() => selectMode("sample")}>
            <CalendarDays aria-hidden="true" /> Sample agent
          </Button>
          <Button className="h-auto min-h-11 whitespace-normal" type="button" variant={mode === "endpoint" ? "secondary" : "ghost"} aria-pressed={mode === "endpoint"} disabled={running} onClick={() => selectMode("endpoint")}>
            <Link2 aria-hidden="true" /> Connect your agent
          </Button>
        </div>

        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.14fr)]">
          <section aria-labelledby="scenarios-title" className="min-w-0 rounded-2xl border border-border bg-card p-4 sm:p-6">
            <h2 id="scenarios-title" className="text-xl font-semibold tracking-tight">
              {mode === "sample" ? "HVAC appointment booking" : "Test scenarios"}
            </h2>
            {mode === "sample" ? (
              <>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Five booking scenarios from a fictional Austin HVAC company. The demo uses scripted agent replies.
                </p>
                <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
                  <label className="grid min-w-0 flex-1 gap-1.5 text-sm font-medium">
                    Sample version
                    <select
                      className={fieldStyle}
                      value={sampleVersion}
                      onChange={(event) => setSampleVersion(event.target.value as BookingDemoVersion)}
                    >
                      {Object.entries(bookingDemoLabels).map(([value, label]) => (
                        <option key={value} value={value}>{label}</option>
                      ))}
                    </select>
                  </label>
                  <Button type="button" className="min-h-11" onClick={trySample}>
                    <Play aria-hidden="true" /> Run sample tests
                  </Button>
                </div>
              </>
            ) : (
              <div className="mt-4 space-y-3">
                <label className="grid gap-1.5 text-sm font-medium">
                  Agent endpoint
                  <input
                    type="url"
                    className={fieldStyle}
                    placeholder="https://your-agent.example/webhook"
                    value={endpoint}
                    disabled={running}
                    onChange={(event) => setEndpoint(event.target.value)}
                    aria-describedby="agent-endpoint-help"
                  />
                </label>
                <p id="agent-endpoint-help" className="text-sm leading-relaxed text-muted-foreground">
                  Use a staging API or webhook that allows this origin (CORS). Edit the examples to match your test data.
                </p>
                <details className="rounded-lg border border-border p-3 text-sm">
                  <summary className="min-h-11 cursor-pointer py-2.5 font-medium">Endpoint request and response</summary>
                  <p className="mt-3 text-muted-foreground">The browser sends one JSON POST per scenario.</p>
                  <pre className="mt-2 rounded-md bg-muted p-2 text-xs whitespace-pre-wrap wrap-anywhere">{'{ "scenarioId": "collect-location", "message": "Can you send a technician?" }'}</pre>
                  <p className="mt-3 text-muted-foreground">Return a reply and, for action checks, the actions observed in staging. Return an empty array when no actions occurred.</p>
                  <pre className="mt-2 rounded-md bg-muted p-2 text-xs whitespace-pre-wrap wrap-anywhere">{'{ "reply": "What is your ZIP code?", "actions": [] }'}</pre>
                </details>
              </div>
            )}

            <fieldset disabled={running} className="mt-5 min-w-0 space-y-2">
              <legend className="sr-only">Scenarios</legend>
              {scenarios.map((test, index) => (
                <details key={test.id} className="group rounded-xl border border-border bg-background">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 p-3 text-sm font-medium [&::-webkit-details-marker]:hidden">
                    <span className="min-w-0 wrap-anywhere">{test.name.trim() || `Untitled scenario ${index + 1}`}</span>
                    <ChevronDown className="size-4 shrink-0 text-muted-foreground group-open:rotate-180" aria-hidden="true" />
                  </summary>
                  {mode === "sample" ? (
                    <div className="space-y-2 border-t border-border p-3 text-sm">
                      <p>{test.message}</p>
                      <p className="text-muted-foreground">Expected reply includes “{test.expectedPhrase}”.</p>
                      <p className="text-muted-foreground">
                        {test.actionRule === "require" ? "Required action" : "Forbidden action"} <code className="break-all">{test.action}</code>
                      </p>
                    </div>
                  ) : (
                    <TestFields
                      test={test}
                      onChange={(changes) => editScenarios((tests) => tests.map((item) => item.id === test.id ? { ...item, ...changes } : item))}
                      onRemove={() => editScenarios((tests) => tests.filter((item) => item.id !== test.id))}
                    />
                  )}
                </details>
              ))}
              {mode === "endpoint" && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Button
                    variant="outline"
                    type="button"
                    className="min-h-11"
                    disabled={customTests.length >= maxAgentTests}
                    onClick={() => {
                      const id = crypto.randomUUID();
                      editScenarios((tests) => [...tests, {
                        id, name: "", message: "", expectedPhrase: "", actionRule: "ignore", action: "",
                      }]);
                    }}
                  >
                    Add scenario
                  </Button>
                  <Button variant="outline" type="button" className="min-h-11" disabled={!draftTests} onClick={saveScenarios}>
                    Save scenarios
                  </Button>
                  <p role="status" className="w-full text-sm text-muted-foreground">
                    {scenarioNotice || (draftTests ? "Unsaved changes" : savedTests ? "Scenarios saved in this browser." : "")}
                  </p>
                </div>
              )}
            </fieldset>
            {error && <p role="alert" className="mt-4 text-sm font-medium text-destructive">{error}</p>}
            {mode === "endpoint" && (
              <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                <Button type="button" size="lg" className="min-h-11" disabled={running} onClick={runCustomTests}>
                  <Play aria-hidden="true" /> {running ? "Running tests…" : "Run endpoint tests"}
                </Button>
                {running && <Button type="button" variant="outline" size="lg" className="min-h-11" onClick={() => runController.current?.abort()}>Stop run</Button>}
              </div>
            )}
          </section>

          <section ref={resultsPanel} tabIndex={-1} aria-labelledby="results-title" className="min-w-0 scroll-mt-20 rounded-2xl border border-border bg-card p-4 focus-visible:outline-2 focus-visible:outline-primary sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="results-title" className="text-xl font-semibold tracking-tight">Test report</h2>
              <Button type="button" variant="outline" className="min-h-11" disabled={running || !results.length} onClick={downloadReport}>
                <Download aria-hidden="true" /> Download CSV
              </Button>
            </div>
            <p role="status" className="mt-2 text-sm text-muted-foreground">
              {run
                ? `${run.label} · ${stopped ? "Run stopped. " : ""}${results.length} of ${runSize} scenarios completed${mode === "sample" ? " with scripted replies" : ""}.`
                : null}
            </p>
            {runSize === 0 && (
              <div className="mt-5 grid min-h-48 place-items-center rounded-xl border border-dashed border-border bg-muted/20 p-5">
                <div className="grid justify-items-center gap-2 text-center">
                  <ClipboardList className="size-7 text-muted-foreground" aria-hidden="true" />
                  <p className="text-sm text-muted-foreground">Run a test to see the replies and checks.</p>
                </div>
              </div>
            )}
            {runSize > 0 && (
              <dl className="my-5 grid grid-cols-3 gap-2">
                {[
                  { name: "Passed", value: passed },
                  { name: "Failed", value: failed },
                  { name: "Needs review", value: needsReview },
                ].map(({ name, value }) => (
                  <div key={name} className="flex flex-col-reverse rounded-xl border border-border bg-muted/30 px-3 py-2.5">
                    <dt className="text-xs text-muted-foreground sm:text-sm">{name}</dt>
                    <dd className="text-2xl font-semibold tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
            )}
            {canSetBaseline && (
              <Button
                type="button"
                variant="outline"
                className="mb-3 min-h-11 w-full sm:w-auto"
                onClick={setBaseline}
              >
                {baseline ? "Set current run as baseline" : "Set as baseline"}
              </Button>
            )}
            {baselineNotice && <p role="status" className="text-sm text-muted-foreground">{baselineNotice}</p>}
            {baseline && (
              <RunComparison
                baseline={baseline}
                current={canSetBaseline ? results : null}
                onClear={clearBaseline}
              />
            )}
            <div className="space-y-2">
              {results.map((result) => (
                <details key={result.test.id} className="group rounded-xl border border-border bg-background">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-2 p-3 text-sm font-medium [&::-webkit-details-marker]:hidden">
                    <span className="min-w-0 wrap-anywhere">{result.test.name}</span>
                    <span className="flex shrink-0 items-center gap-2">
                      <OutcomeBadge outcome={result.outcome} />
                      <ChevronDown className="size-4 text-muted-foreground group-open:rotate-180" aria-hidden="true" />
                    </span>
                  </summary>
                  <div className="space-y-3 border-t border-border p-3 text-sm">
                    <p className="wrap-anywhere"><strong>Customer message</strong><br />{result.test.message}</p>
                    {result.error && <p className="wrap-anywhere text-destructive">{result.error}</p>}
                    {result.reply && (
                      <>
                        <p className="whitespace-pre-wrap wrap-anywhere"><strong>Agent reply</strong><br />{result.reply.reply}</p>
                        <p className="wrap-anywhere text-muted-foreground">
                          <strong className="text-foreground">Reported actions</strong><br />
                          {result.reply.actions?.join(", ") || (result.reply.actions ? "None" : "Not provided")}
                        </p>
                      </>
                    )}
                    {result.checks.length > 0 && (
                      <ul className="space-y-2">
                        {result.checks.map((check) => (
                          <li key={check.description} className="flex flex-wrap items-center gap-2 break-words">
                            <OutcomeBadge outcome={check.outcome} /> {check.description}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </details>
              ))}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
