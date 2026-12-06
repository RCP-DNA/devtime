import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cliEntry = process.env.DEVTIME_CLI_ENTRY ?? path.join(projectRoot, 'bin', 'devtime.js');

function jsonResult(result) {
  assert.equal(result.isError, undefined);
  return JSON.parse(result.content[0].text);
}

test('CLI serves all six tools and the default time can be verified', async () => {
  const workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'devtime-mcp-'));
  const client = new Client({ name: 'devtime-smoke', version: '1.0.0' });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [cliEntry],
    cwd: workspace,
    env: { ...process.env, DEVTIME_WORKSPACE_ROOT: workspace },
    stderr: 'pipe',
  });

  try {
    await client.connect(transport);
    const listed = await client.listTools();
    assert.deepEqual(
      listed.tools.map((tool) => tool.name).sort(),
      ['get_datetime', 'get_now', 'task_finish', 'task_start', 'timeline_append', 'verify_timestamp_display'].sort()
    );

    const datetime = jsonResult(await client.callTool({ name: 'get_datetime', arguments: {} }));
    assert.equal(datetime.format, 'iso');
    assert.equal(datetime.timezone, 'Asia/Tokyo');
    assert.match(datetime.datetime, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+09:00$/);
    const displayTime = datetime.datetime.slice(0, 19).replace('T', ' ');
    const verified = jsonResult(await client.callTool({
      name: 'verify_timestamp_display',
      arguments: { responseText: `Summary\n[${displayTime}]\nDone` },
    }));
    assert.equal(verified.ok, true);
    assert.equal(verified.matchedLineIndex, 2);

    const unix = jsonResult(await client.callTool({
      name: 'get_datetime', arguments: { timezone: 'Invalid/Zone', format: 'unix' },
    }));
    assert.equal(unix.timezoneApplied, false);
    assert.match(unix.datetime, /^\d+$/);

    const started = jsonResult(await client.callTool({ name: 'task_start', arguments: { prediction_sec: 10 } }));
    const finished = jsonResult(await client.callTool({
      name: 'task_finish', arguments: { task_id: started.task_id },
    }));
    assert.equal(finished.task_id, started.task_id);
    const log = path.join(workspace, '.cursor', 'devtime-task-log.jsonl');
    assert.equal(fs.readFileSync(log, 'utf8').trim().split('\n').length, 1);

    jsonResult(await client.callTool({ name: 'timeline_append', arguments: { entry: 'MCP smoke' } }));
    assert.match(fs.readFileSync(path.join(workspace, 'docs', 'project', 'timeline.md'), 'utf8'), /MCP smoke/);
  } finally {
    await client.close();
    fs.rmSync(workspace, { recursive: true, force: true });
  }
});
