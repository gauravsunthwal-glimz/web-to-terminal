import { NextRequest } from "next/server";
import { exec } from "child_process";
import { promisify } from "util";

const execAsync = promisify(exec);

async function findExecutable(name: string): Promise<string | null> {
  const searchPaths = [
    `/usr/local/bin/${name}`,
    `/usr/bin/${name}`,
    `/opt/homebrew/bin/${name}`,
    `${process.env.HOME}/.local/bin/${name}`,
    `${process.env.HOME}/.npm-global/bin/${name}`,
  ];

  for (const p of searchPaths) {
    try {
      await execAsync(`test -f "${p}" && test -x "${p}"`);
      return p;
    } catch {
      // not found here
    }
  }

  try {
    const { stdout } = await execAsync(`which ${name} 2>/dev/null`);
    const result = stdout.trim();
    if (result) return result;
  } catch {
    // ignore
  }

  return null;
}

async function isKiroRunning(): Promise<boolean> {
  try {
    await execAsync("pgrep -f kiro-cli 2>/dev/null");
    return true;
  } catch {
    return false;
  }
}

// Searches common shell paths for an executable
async function runKiroTask(caseId: string): Promise<string> {
  // Check the known MacOS path first
  let kiroPath = "/Applications/Kiro CLI.app/Contents/MacOS/kiro-cli";
  try {
    await execAsync(`test -f "${kiroPath}" && test -x "${kiroPath}"`);
  } catch {
    // If it's not at the Absolute path, check general system executables or PATH
    kiroPath = (await findExecutable("kiro-cli")) || "kiro-cli";
  }

  console.log(`[Kiro Agent] Using Kiro executable: ${kiroPath}`);

  const taskPrompt = `fetch timeline for case ID ${caseId}. Please provide the response strictly in JSON format.`;
  
  // Use direct argument [INPUT] with --no-interactive instead of piping echo.
  // This causes the CLI to process our prompt one-shot and exit cleanly.
  const { stdout, stderr } = await execAsync(
    `"${kiroPath}" chat "${taskPrompt}" --trust-all-tools --no-interactive`,
    { timeout: 60000 }
  );

  return stdout || stderr;
}

function parseKiroOutput(raw: string): unknown {
  // Strip ANSI escape codes (e.g., color and position formatting)
  const cleanRaw = raw.replace(/\x1B\[[0-9;]*[mG]/g, "")
                      .replace(/\x1B\?/g, "")
                      .replace(/Thinking\.\.\./g, "");

  // Try to parse as JSON first
  try {
    return JSON.parse(cleanRaw);
  } catch {
    // Not JSON — check if there's a JSON block embedded in the response
    const jsonMatch = cleanRaw.match(/```json\n?([\s\S]*?)```/) ||
                      cleanRaw.match(/\{[\s\S]*\}/) ||
                      cleanRaw.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      try {
        return JSON.parse(jsonMatch[1] || jsonMatch[0]);
      } catch {
        // Not parseable JSON
      }
    }

    // Return as structured text fallback
    return parseTextTimeline(cleanRaw);
  }
}

function parseTextTimeline(text: string): unknown {
  // Try to extract timeline-like structure from plain text
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  const events: Array<{ event: string; description?: string; timestamp?: string }> = [];

  for (const line of lines) {
    // Match lines that look like "2024-01-01 10:00 - Some event"
    const dateMatch = line.match(
      /^(\d{4}-\d{2}-\d{2}[T ][\d:]+(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)\s*[-–:]\s*(.+)$/
    );
    if (dateMatch) {
      events.push({ timestamp: dateMatch[1], event: dateMatch[2] });
      continue;
    }

    // Match bullet-style lines "- Event description"
    const bulletMatch = line.match(/^[-*•]\s+(.+)$/);
    if (bulletMatch) {
      events.push({ event: bulletMatch[1] });
      continue;
    }

    // Match numbered lines "1. Event description"
    const numMatch = line.match(/^\d+\.\s+(.+)$/);
    if (numMatch) {
      events.push({ event: numMatch[1] });
      continue;
    }
  }

  // If we extracted events, return them; otherwise return raw text
  if (events.length > 0) return events;
  return text; // plain string fallback
}

export async function POST(request: NextRequest) {
  let caseId: string;

  try {
    const body = await request.json();
    caseId = body?.caseId;

    if (!caseId || typeof caseId !== "string" || !caseId.trim()) {
      return Response.json({ error: "Missing or invalid caseId." }, { status: 400 });
    }

    caseId = caseId.trim();
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  try {
    console.log(`[Kiro Agent] Fetching timeline for case: ${caseId}`);

    // Check if kiro is already running (informational)
    const kiroRunning = await isKiroRunning();
    console.log(`[Kiro Agent] kiro-cli process running: ${kiroRunning}`);

    // Run the task
    const raw = await runKiroTask(caseId);
    console.log(`[Kiro Agent] Raw output length: ${raw.length}`);

    // Parse the output intelligently
    const timeline = parseKiroOutput(raw);

    return Response.json({
      success: true,
      caseId,
      timeline,
      raw,
      meta: {
        fetchedAt: new Date().toISOString(),
        kiroWasRunning: kiroRunning,
      },
    });
  } catch (err: unknown) {
    console.error("[Kiro Agent] Error:", err);
    const message =
      err instanceof Error ? err.message : "Unknown error occurred.";

    return Response.json(
      { error: message },
      { status: 500 }
    );
  }
}
