import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_TIMEZONE, formatYmdHms } from './timezone.js';

const ONE_YEAR_MS = 365 * 24 * 60 * 60 * 1000;
const TASK_LOG_RELATIVE = path.join('.cursor', 'devtime-task-log.jsonl');
const TIMELINE_RELATIVE = path.join('docs', 'project', 'timeline.md');

export type ActiveTask = {
  taskId: string;
  startedAt: Date;
  startedAtTimestamp: string;
  predictionSec: number | null;
  summary?: string;
};

export type TaskLogRecord = {
  task_id: string;
  started_at: string;
  finished_at: string;
  prediction_sec: number | null;
  elapsed_sec: number;
  prediction_diff_sec: number | null;
  summary_start?: string;
  summary_finish?: string;
};

export type TaskStartResult = {
  task_id: string;
  started_at: string;
  started_at_unix: number;
  prediction_sec: number | null;
};

export type TaskFinishResult = {
  task_id: string;
  finished_at: string;
  finished_at_unix: number;
  elapsed_sec: number;
  duration_display: string;
  prediction_sec: number | null;
  delta_sec: number | null;
  delta_display: string | null;
};

let activeTask: ActiveTask | null = null;

export function resolveWorkspaceRoot(explicitRoot?: string): string {
  const fromParam = explicitRoot?.trim();
  if (fromParam) return path.resolve(fromParam);

  const fromEnv = process.env.DEVTIME_WORKSPACE_ROOT?.trim();
  if (fromEnv) return path.resolve(fromEnv);

  return process.cwd();
}

export function formatDurationDisplay(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes}分${seconds}秒`;
}

export function formatDeltaDisplay(deltaSec: number | null): string | null {
  if (deltaSec === null) return null;
  const sign = deltaSec > 0 ? '+' : deltaSec < 0 ? '-' : '';
  const abs = Math.abs(Math.floor(deltaSec));
  const minutes = Math.floor(abs / 60);
  const seconds = abs % 60;
  return `${sign}${minutes}分${seconds}秒`;
}

function taskLogPath(workspaceRoot: string): string {
  return path.join(workspaceRoot, TASK_LOG_RELATIVE);
}

function timelinePath(workspaceRoot: string): string {
  return path.join(workspaceRoot, TIMELINE_RELATIVE);
}

function ensureParentDir(filePath: string): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
}

function readJsonLines(filePath: string): TaskLogRecord[] {
  if (!fs.existsSync(filePath)) return [];
  const raw = fs.readFileSync(filePath, 'utf8');
  return raw
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => JSON.parse(line) as TaskLogRecord);
}

function pruneTaskLog(records: TaskLogRecord[], now = new Date()): TaskLogRecord[] {
  const cutoff = now.getTime() - ONE_YEAR_MS;
  return records.filter((record) => {
    const stamp = record.finished_at || record.started_at;
    const parsed = Date.parse(stamp.replace(' ', 'T') + '+09:00');
    if (Number.isNaN(parsed)) return true;
    return parsed >= cutoff;
  });
}

function writeTaskLog(workspaceRoot: string, records: TaskLogRecord[]): void {
  const filePath = taskLogPath(workspaceRoot);
  ensureParentDir(filePath);
  const body = records.map((record) => JSON.stringify(record)).join('\n');
  const tempPath = `${filePath}.${randomUUID()}.tmp`;
  try {
    fs.writeFileSync(tempPath, body ? `${body}\n` : '', 'utf8');
    fs.renameSync(tempPath, filePath);
  } finally {
    if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
  }
}

export function startTask(
  predictionSec?: number | null,
  summary?: string,
  now = new Date()
): TaskStartResult {
  const normalizedPrediction =
    predictionSec === undefined || predictionSec === null ? null : Math.max(0, predictionSec);

  const task: ActiveTask = {
    taskId: randomUUID(),
    startedAt: now,
    startedAtTimestamp: formatYmdHms(now, DEFAULT_TIMEZONE),
    predictionSec: normalizedPrediction,
    summary,
  };
  activeTask = task;

  return {
    task_id: task.taskId,
    started_at: task.startedAtTimestamp,
    started_at_unix: Math.floor(now.getTime() / 1000),
    prediction_sec: normalizedPrediction,
  };
}

export function finishTask(
  taskId?: string,
  summary?: string,
  workspaceRoot?: string,
  now = new Date()
): TaskFinishResult {
  if (!activeTask) {
    throw new Error('No active task. Call task_start first.');
  }
  if (taskId && taskId !== activeTask.taskId) {
    throw new Error(`Unknown task_id: ${taskId}`);
  }

  const finishedAtTimestamp = formatYmdHms(now, DEFAULT_TIMEZONE);
  const elapsedSec = Math.max(0, Math.floor((now.getTime() - activeTask.startedAt.getTime()) / 1000));
  const deltaSec =
    activeTask.predictionSec === null ? null : elapsedSec - activeTask.predictionSec;

  const record: TaskLogRecord = {
    task_id: activeTask.taskId,
    started_at: activeTask.startedAtTimestamp,
    finished_at: finishedAtTimestamp,
    prediction_sec: activeTask.predictionSec,
    elapsed_sec: elapsedSec,
    prediction_diff_sec: deltaSec,
    summary_start: activeTask.summary,
    summary_finish: summary,
  };

  const root = resolveWorkspaceRoot(workspaceRoot);
  const records = pruneTaskLog([...readJsonLines(taskLogPath(root)), record], now);
  writeTaskLog(root, records);

  const result: TaskFinishResult = {
    task_id: activeTask.taskId,
    finished_at: finishedAtTimestamp,
    finished_at_unix: Math.floor(now.getTime() / 1000),
    elapsed_sec: elapsedSec,
    duration_display: formatDurationDisplay(elapsedSec),
    prediction_sec: activeTask.predictionSec,
    delta_sec: deltaSec,
    delta_display: formatDeltaDisplay(deltaSec),
  };

  activeTask = null;
  return result;
}

export function appendTimelineEntry(
  entry: string,
  workspaceRoot?: string,
  now = new Date()
): { appended: true; path: string; line: string } {
  const root = resolveWorkspaceRoot(workspaceRoot);
  const filePath = timelinePath(root);
  ensureParentDir(filePath);

  const timestamp = formatYmdHms(now, DEFAULT_TIMEZONE);
  const trimmed = entry.trim();
  const hasTimestamp = /^- \[\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}\](?:\s|$)/.test(trimmed);
  const line = hasTimestamp ? trimmed : `- [${timestamp}] ${trimmed}`;

  fs.appendFileSync(filePath, `${line}\n`, 'utf8');
  return { appended: true, path: filePath, line };
}

export function getActiveTaskForTest(): ActiveTask | null {
  return activeTask;
}

export function resetActiveTaskForTest(): void {
  activeTask = null;
}
