import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const SCRIPT = path.resolve('scripts/generate-session-summary.sh');

function withTempWorkspace(entries, fn) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'devtime-summary-'));
  try {
    const timelineDir = path.join(root, 'docs', 'project');
    fs.mkdirSync(timelineDir, { recursive: true });
    fs.writeFileSync(path.join(timelineDir, 'timeline.md'), entries, 'utf8');
    fn(root);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

test('generate-session-summary --manual writes summary file and watermark', () => {
  withTempWorkspace(
    `- [2026-06-26 10:00:00] summary entry\n  - 対象: docs/project/timeline.md\n`,
    (root) => {
      const stdout = execFileSync(SCRIPT, ['--manual'], {
        cwd: root,
        encoding: 'utf8',
      });

      assert.match(stdout, /# セッションサマリー/);
      assert.match(stdout, /summary entry/);

      const summaryPath = path.join(root, '.project-state', 'last-session-summary.md');
      const watermarkPath = path.join(root, '.project-state', 'last-summary-at.txt');
      assert.match(fs.readFileSync(summaryPath, 'utf8'), /summary entry/);
      assert.match(fs.readFileSync(watermarkPath, 'utf8'), /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/);
    }
  );
});

test('generate-session-summary --refresh updates summary without moving watermark', () => {
  withTempWorkspace(
    `- [2026-06-26 10:00:00] refresh entry\n  - 対象: docs/project/timeline.md\n`,
    (root) => {
      const stateDir = path.join(root, '.project-state');
      fs.mkdirSync(stateDir, { recursive: true });
      const watermarkPath = path.join(stateDir, 'last-summary-at.txt');
      fs.writeFileSync(watermarkPath, '2026-06-25 09:00:00\n', 'utf8');

      const stdout = execFileSync(SCRIPT, ['--refresh'], {
        cwd: root,
        encoding: 'utf8',
      });

      assert.equal(stdout, '');
      const summaryPath = path.join(stateDir, 'last-session-summary.md');
      assert.match(fs.readFileSync(summaryPath, 'utf8'), /refresh entry/);
      assert.equal(fs.readFileSync(watermarkPath, 'utf8'), '2026-06-25 09:00:00\n');
    }
  );
});

test('generate-session-summary sessionStart mode emits additional_context json and updates watermark', () => {
  withTempWorkspace(
    `- [2026-06-26 10:00:00] hook entry\n  - 対象: docs/project/timeline.md\n`,
    (root) => {
      const stdout = execFileSync(SCRIPT, {
        cwd: root,
        input: '{}',
        encoding: 'utf8',
      });

      const payload = JSON.parse(stdout);
      assert.match(payload.additional_context, /【前回セッション以降の作業サマリー】/);
      assert.match(payload.additional_context, /hook entry/);

      const watermarkPath = path.join(root, '.project-state', 'last-summary-at.txt');
      assert.match(fs.readFileSync(watermarkPath, 'utf8'), /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/);
    }
  );
});
