import "server-only";
import { spawn } from "node:child_process";
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, statSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

/**
 * Starts the News Desk worker (scripts/desk-worker.mts) as a background process on this computer,
 * so editors don't need a terminal. Only possible when the admin panel itself runs on the computer
 * where Claude Code is signed in — never on a hosted server.
 */

const DIR = path.join(os.tmpdir(), "khabar-news-desk");
const PID_FILE = path.join(DIR, "worker.pid");
const LOG_FILE = path.join(DIR, "worker.log");
const SCRIPT = path.join(process.cwd(), "scripts", "desk-worker.mts");

/** On this PC (not Vercel / other hosting), with the worker script present, unless switched off. */
export function localRunnerAvailable() {
  return !process.env.VERCEL && process.env.DESK_AUTORUN !== "0" && existsSync(SCRIPT);
}

function alive(pid: number) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === "EPERM";
  }
}

function readPid() {
  try {
    const [pid, started] = readFileSync(PID_FILE, "utf8").trim().split(" ");
    return { pid: Number(pid), started: Number(started) };
  } catch {
    return null;
  }
}

export type WorkerStatus = { available: boolean; running: boolean; startedAt: number | null; lastRunAt: number | null; log: string[] };

export function workerStatus(): WorkerStatus {
  const available = localRunnerAvailable();
  const p = readPid();
  const running = Boolean(available && p && alive(p.pid));
  let log: string[] = [];
  let lastRunAt: number | null = null;
  try {
    log = readFileSync(LOG_FILE, "utf8").split(/\r?\n/).filter((l) => l.trim() && !l.startsWith(">")).slice(-14);
    lastRunAt = statSync(LOG_FILE).mtimeMs;
  } catch {
    // no runs yet
  }
  return { available, running, startedAt: running ? p!.started : null, lastRunAt, log };
}

/** Start the worker unless it is already running. Returns false when it can't run here. */
export function startWorker(): boolean {
  if (!localRunnerAvailable()) return false;
  const p = readPid();
  if (p && alive(p.pid)) return true;

  mkdirSync(DIR, { recursive: true });
  const out = openSync(LOG_FILE, "w");
  try {
    const child = spawn(process.execPath, ["--disable-warning=ExperimentalWarning", SCRIPT], {
      cwd: process.cwd(),
      detached: true,
      windowsHide: true,
      stdio: ["ignore", out, out],
    });
    if (!child.pid) return false;
    writeFileSync(PID_FILE, `${child.pid} ${Date.now()}`);
    child.unref();
    return true;
  } finally {
    closeSync(out);
  }
}
