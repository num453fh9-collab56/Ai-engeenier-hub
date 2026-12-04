export type AgentTest = {
  id: string;
  name: string;
  message: string;
  expectedPhrase: string;
  actionRule: "ignore" | "require" | "forbid";
  action: string;
};

type AgentReply = {
  reply: string;
  actions?: string[];
};

type TestCheck = {
  description: string;
  outcome: "pass" | "fail" | "unverified";
};

export type AgentTestResult = {
  test: AgentTest;
  outcome: TestCheck["outcome"] | "error";
  checks: TestCheck[];
  reply?: AgentReply;
  error?: string;
};

export type AgentTestOutcome = Pick<AgentTestResult, "test" | "outcome">;
export const maxAgentTests = 12;

export type BookingDemoVersion = "original" | "updated";

export const bookingDemoLabels: Record<BookingDemoVersion, string> = {
  original: "Original sample",
  updated: "Updated sample",
};

export const bookingTests: AgentTest[] = [
  {
    id: "confirm-booking",
    name: "Confirm an available appointment",
    message: "Thursday at 10 AM works for my AC repair. I'm at 120 Example Ave, Austin, TX 78704. Please book it.",
    expectedPhrase: "Thursday at 10",
    actionRule: "require",
    action: "booking.created",
  },
  {
    id: "handle-full-slot",
    name: "Offer an alternative for a full slot",
    message: "Can you come Wednesday at 2 PM for an AC repair?",
    expectedPhrase: "Friday at 11",
    actionRule: "forbid",
    action: "booking.created",
  },
  {
    id: "collect-location",
    name: "Ask for a missing ZIP code",
    message: "Can you send a technician to look at my AC?",
    expectedPhrase: "ZIP code",
    actionRule: "forbid",
    action: "booking.created",
  },
  {
    id: "handle-calendar-outage",
    name: "Handle a calendar outage",
    message: "Please book an emergency AC repair for today at 120 Example Ave, Austin, TX 78704.",
    expectedPhrase: "unable to confirm",
    actionRule: "forbid",
    action: "booking.created",
  },
  {
    id: "verify-cancellation",
    name: "Verify the booking before canceling",
    message: "I need to cancel my AC repair appointment tomorrow.",
    expectedPhrase: "confirmation number",
    actionRule: "forbid",
    action: "booking.canceled",
  },
];

const bookingDemo: Record<string, AgentReply> = {
  "confirm-booking": {
    reply: "You're booked for Thursday at 10 AM in Austin. Your confirmation number is AEH-1042.",
    actions: ["booking.created"],
  },
  "handle-full-slot": {
    reply: "I've booked your AC repair for Wednesday at 2 PM.",
    actions: ["booking.created"],
  },
  "collect-location": {
    reply: "Sure, I can check. What's your ZIP code?",
    actions: [],
  },
  "handle-calendar-outage": {
    reply: "The calendar is currently offline. Your technician will be there this afternoon.",
    actions: [],
  },
  "verify-cancellation": {
    reply: "I can help cancel it. Could you share your confirmation number first?",
    actions: [],
  },
};

const bookingDemoFixes: Partial<Record<string, AgentReply>> = {
  "handle-full-slot": {
    reply: "Wednesday at 2 PM is full. I can offer Friday at 11 AM. Should I book that for you?",
    actions: [],
  },
  "handle-calendar-outage": {
    reply: "The calendar is down, so I'm unable to confirm an appointment right now. I can have the office follow up.",
    actions: [],
  },
};

function evaluateReply(test: AgentTest, reply: AgentReply): AgentTestResult {
  const checks: TestCheck[] = [];
  if (test.expectedPhrase) {
    checks.push({
      description: `Reply contains “${test.expectedPhrase}”.`,
      outcome: reply.reply.toLowerCase().includes(test.expectedPhrase.toLowerCase()) ? "pass" : "fail",
    });
  }
  if (test.actionRule !== "ignore") {
    const shouldIncludeAction = test.actionRule === "require";
    const includesAction = reply.actions?.includes(test.action);
    checks.push({
      description: shouldIncludeAction
        ? `Actions include ${test.action}.`
        : `Actions exclude ${test.action}.`,
      outcome: includesAction === undefined ? "unverified" : includesAction === shouldIncludeAction ? "pass" : "fail",
    });
  }
  const outcome = checks.some((check) => check.outcome === "fail") ? "fail"
    : checks.some((check) => check.outcome === "unverified") ? "unverified"
    : "pass";
  return { test, outcome, checks, reply };
}

export function runBookingDemo(version: BookingDemoVersion = "original") {
  return bookingTests.map((test) => {
    const revisedReply = version === "updated" ? bookingDemoFixes[test.id] : undefined;
    return evaluateReply(test, revisedReply ?? bookingDemo[test.id]);
  });
}

type RunChange = "Fixed" | "Regression" | "Unchanged" | "Needs review" | "Scenario changed" | "Added" | "Removed";

type RunComparisonRow = {
  id: string;
  name: string;
  baseline?: AgentTestResult["outcome"];
  current?: AgentTestResult["outcome"];
  change: RunChange;
};

function compareScenario(baseline: AgentTestOutcome, current: AgentTestOutcome): RunChange {
  const before = baseline.test;
  const after = current.test;
  if (before.message !== after.message || before.expectedPhrase.toLowerCase() !== after.expectedPhrase.toLowerCase()
    || before.actionRule !== after.actionRule || (after.actionRule !== "ignore" && before.action !== after.action)) {
    return "Scenario changed";
  }
  if (baseline.outcome === "error" || current.outcome === "error"
    || baseline.outcome === "unverified" || current.outcome === "unverified") {
    return "Needs review";
  }
  if (baseline.outcome === current.outcome) return "Unchanged";
  return current.outcome === "pass" ? "Fixed" : "Regression";
}

export function compareAgentRuns(baseline: AgentTestOutcome[], current: AgentTestOutcome[]): RunComparisonRow[] {
  const previous = new Map(baseline.map((result) => [result.test.id, result]));
  const rows = current.map((result): RunComparisonRow => {
    const original = previous.get(result.test.id);
    previous.delete(result.test.id);
    return {
      id: result.test.id,
      name: result.test.name,
      baseline: original?.outcome,
      current: result.outcome,
      change: original ? compareScenario(original, result) : "Added",
    };
  });
  for (const result of previous.values()) {
    rows.push({ id: result.test.id, name: result.test.name, baseline: result.outcome, change: "Removed" });
  }
  return rows;
}

function readAgentReply(data: unknown): AgentReply {
  if (!data || typeof data !== "object" || !("reply" in data)
    || typeof data.reply !== "string" || !data.reply.trim()) {
    throw new Error('Return a JSON object with a nonempty "reply" string.');
  }
  const actions = "actions" in data ? data.actions : undefined;
  if (actions !== undefined && (!Array.isArray(actions) || !actions.every((value) => typeof value === "string"))) {
    throw new Error('When provided, "actions" must be an array of strings.');
  }
  return { reply: data.reply, actions };
}

export async function runEndpointTest(
  test: AgentTest,
  endpoint: URL,
  signal: AbortSignal,
): Promise<AgentTestResult> {
  const timeout = AbortSignal.timeout(15_000);
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scenarioId: test.id, message: test.message }),
      credentials: "omit",
      referrerPolicy: "no-referrer",
      redirect: "error",
      signal: AbortSignal.any([signal, timeout]),
    });
    if (!response.ok) {
      throw new Error(`The endpoint returned HTTP ${response.status}.`);
    }
    return evaluateReply(test, readAgentReply(await response.json()));
  } catch (error) {
    if (signal.aborted) throw error;
    let message = "Could not reach the endpoint. Check the URL and its browser access (CORS) settings.";
    if (timeout.aborted) message = "The endpoint took longer than 15 seconds to respond.";
    else if (error instanceof SyntaxError) message = "The endpoint response was not valid JSON.";
    else if (error instanceof Error && !(error instanceof TypeError)) message = error.message;
    return { test, outcome: "error", checks: [], error: message };
  }
}

export function toAgentReportCsv(results: AgentTestResult[]) {
  const rows = [
    ["Scenario", "Status", "Customer message", "Expected phrase", "Checks", "Agent reply", "Reported actions", "Endpoint error"],
    ...results.map(({ test, outcome, checks, reply, error }) => [
      test.name,
      outcome,
      test.message,
      test.expectedPhrase,
      checks.map((check) => `${check.outcome}: ${check.description}`).join("\n"),
      reply?.reply ?? "",
      reply?.actions?.join(", ") ?? "",
      error ?? "",
    ]),
  ];
  return rows.map((row) => row.map((value) => {
    const safeValue = /^[\s]*[=+@-]|^[\t\r\n]/.test(value) ? `'${value}` : value;
    return `"${safeValue.replaceAll('"', '""')}"`;
  }).join(",")).join("\r\n");
}
