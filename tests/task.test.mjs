import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {
  appendTimelineEntry,
  finishTask,
  formatDurationDisplay,
  getActiveTaskForTest,
  resetActiveTaskForTest,
  resolveWorkspaceRoot,
  startTask,
} from '../dist/task.js';

function withTempWorkspace(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'devtime-test-'));
  try {
    fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
    resetActiveTaskForTest();
  }
}

test('resolveWorkspaceRoot prefers explicit parameter', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'devtime-root-'));
  try {
    assert.equal(resolveWorkspaceRoot(dir), path.resolve(dir));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('formatDurationDisplay renders minutes and seconds', () => {
  assert.equal(formatDurationDisplay(150), '2分30秒');
  assert.equal(formatDurationDisplay(45), '0分45秒');
});

test('task_start and task_finish write one log record', () => {
  withTempWorkspace((root) => {
    const start = startTask(120, 'begin', new Date('2026-06-26T02:00:00.000Z'));
    assert.ok(start.task_id);
    assert.equal(start.prediction_sec, 120);
    assert.match(start.started_at, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);

    const finish = finishTask(start.task_id, 'done', root, new Date('2026-06-26T02:02:30.000Z'));
    assert.equal(finish.elapsed_sec, 150);
    assert.equal(finish.duration_display, '2分30秒');
    assert.equal(finish.delta_sec, 30);
    assert.equal(finish.delta_display, '+0分30秒');

    const logPath = path.join(root, '.cursor', 'devtime-task-log.jsonl');
    const lines = fs.readFileSync(logPath, 'utf8').trim().split('\n');
    assert.equal(lines.length, 1);
    const record = JSON.parse(lines[0]);
    assert.equal(record.task_id, start.task_id);
    assert.equal(record.elapsed_sec, 150);
  });
});

test('task_start treats missing prediction as unknown', () => {
  withTempWorkspace((root) => {
    const start = startTask(undefined, undefined, new Date('2026-06-26T02:00:00.000Z'));
    assert.equal(start.prediction_sec, null);
    const finish = finishTask(undefined, undefined, root, new Date('2026-06-26T02:01:00.000Z'));
    assert.equal(finish.prediction_sec, null);
    assert.equal(finish.delta_sec, null);
  });
});

test('task_finish preserves a malformed existing log for repair', () => {
  withTempWorkspace((root) => {
    const logPath = path.join(root, '.cursor', 'devtime-task-log.jsonl');
    fs.mkdirSync(path.dirname(logPath), { recursive: true });
    fs.writeFileSync(logPath, 'malformed\n', 'utf8');
    const start = startTask(30, 'repair case', new Date('2026-06-26T02:00:00.000Z'));
    assert.throws(() => finishTask(start.task_id, undefined, root, new Date('2026-06-26T02:00:30.000Z')));
    assert.equal(fs.readFileSync(logPath, 'utf8'), 'malformed\n');
    assert.equal(getActiveTaskForTest()?.taskId, start.task_id);
  });
});

test('timeline_append adds timestamp when missing', () => {
  withTempWorkspace((root) => {
    const result = appendTimelineEntry(
      'timeline entry body',
      root,
      new Date('2026-06-26T02:00:00.000Z')
    );
    assert.equal(result.appended, true);
    const content = fs.readFileSync(result.path, 'utf8').trim();
    assert.match(content, /^- \[2026-06-26 \d{2}:\d{2}:\d{2}\] timeline entry body$/);
  });
});

test('timeline_append keeps provided timestamp line', () => {
  withTempWorkspace((root) => {
    const line = '- [2026-06-26 11:00:00] already stamped';
    const result = appendTimelineEntry(line, root, new Date('2026-06-26T02:00:00.000Z'));
    const content = fs.readFileSync(result.path, 'utf8').trim();
    assert.equal(content, line);
  });
});

test('timeline_append timestamps a bracketed line without a valid timestamp', () => {
  withTempWorkspace((root) => {
    const result = appendTimelineEntry('- [任意文字] 本文', root, new Date('2026-06-26T02:00:00.000Z'));
    assert.equal(result.line, '- [2026-06-26 11:00:00] - [任意文字] 本文');
  });
});
