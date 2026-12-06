/**
 * MCP DateTime Server
 * 日時を取得するためのMCPサーバー（stdio トランスポート）
 *
 * デフォルトタイムゾーン: JST (Asia/Tokyo)
 * get_datetime は timezone パラメータで各国タイムゾーン指定が可能
 * 将来: get_now への timezone オプション追加を検討
 */
import { z } from 'zod';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { readLastDatetime, writeLastDatetime } from './state.js';
import {
  appendTimelineEntry,
  finishTask,
  startTask,
} from './task.js';
import {
  DEFAULT_TIMEZONE,
  formatISO8601WithTimezone,
  formatYmdHms,
  isValidTimeZone,
  resolveTimeZone,
} from './timezone.js';

const server = new McpServer({
  name: 'devtime',
  version: '0.2.0',
  description: '現在の日時を取得するMCPサーバー',
});

// 現在の日時を返すツール
server.registerTool(
  'get_datetime',
  {
    title: 'Get Date/Time',
    description: '現在の日時を取得します。タイムゾーンとフォーマットを指定できます。',
    inputSchema: {
      timezone: z
        .string()
        .optional()
        .describe(
          `IANAタイムゾーン（例: Asia/Tokyo, America/New_York）。省略時は ${DEFAULT_TIMEZONE} (JST)`
        ),
      format: z
        .enum(['iso', 'locale', 'unix', 'timestamp'])
        .optional()
        .describe(
          'iso: ISO8601+TZ, locale: ロケール表示, unix: Unix時刻（秒）, timestamp: YYYY-MM-DD HH:MM:SS'
        ),
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  async ({ timezone, format = 'iso' }) => {
    const now = new Date();
    const tz = resolveTimeZone(timezone);
    const timezoneApplied = format !== 'unix';

    if (timezoneApplied && !isValidTimeZone(tz)) {
      return {
        isError: true,
        content: [
          {
            type: 'text' as const,
            text: `Invalid IANA time zone: ${tz}`,
          },
        ],
      };
    }

    let text: string;
    switch (format) {
      case 'iso':
        text = formatISO8601WithTimezone(now, tz);
        break;
      case 'locale':
        text = now.toLocaleString('ja-JP', {
          timeZone: tz,
          dateStyle: 'full',
          timeStyle: 'medium',
        });
        break;
      case 'unix':
        text = String(Math.floor(now.getTime() / 1000));
        break;
      case 'timestamp':
        text = formatYmdHms(now, tz);
        break;
      default:
        text = formatISO8601WithTimezone(now, tz);
    }

    const payload = { datetime: text, timezone: tz, timezoneApplied, format };
    // The display verifier compares a [YYYY-MM-DD HH:MM:SS] line, regardless
    // of the output format requested from get_datetime.
    const verificationTimezone = timezoneApplied ? tz : DEFAULT_TIMEZONE;
    writeLastDatetime({
      datetime: formatYmdHms(now, verificationTimezone),
      timezone: verificationTimezone,
      format,
    });

    return {
      content: [
        {
          type: 'text' as const,
          text: JSON.stringify(payload, null, 2),
        },
      ],
    };
  }
);

// ルール「回答の序盤にタイムスタンプ」の検証用ツール（先頭行に限定しない）
const TIMESTAMP_LINE_REGEX = /^\[(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})\]\s*$/;
/** タイムスタンプ行を探す範囲（先頭から何行までを「序盤」とするか） */
const VERIFY_HEAD_LINE_COUNT = 10;

server.registerTool(
  'verify_timestamp_display',
  {
    title: 'Verify Timestamp Display',
    description:
      'get_datetime で返した時刻が、エージェント回答の序盤（先頭10行以内）に [YYYY-MM-DD HH:MM:SS] で表示されているか検証します。先頭行に限定せず、最初にマッチした行で判定します。',
    inputSchema: {
      responseText: z
        .string()
        .describe(
          '検証対象のテキスト（エージェントの回答全文）。先頭から10行以内でタイムスタンプ行を探します。'
        ),
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  async ({ responseText }) => {
    const state = readLastDatetime();
    if (!state) {
      return {
        content: [
          {
            type: 'text' as const,
            text: JSON.stringify(
              {
                ok: false,
                hasTimestampLine: false,
                matchesReturnedTime: false,
                message: 'get_datetime がまだ一度も呼ばれていないか、状態ファイルが読めません。',
                expectedDatetime: null,
                matchedLine: null,
                matchedLineIndex: null,
              },
              null,
              2
            ),
          },
        ],
      };
    }

    const lines = responseText.split('\n');
    const headLines = lines.slice(0, VERIFY_HEAD_LINE_COUNT);
    let matchedLine: string | null = null;
    let matchedLineIndex: number | null = null;
    let actualTimestamp: string | null = null;

    for (let i = 0; i < headLines.length; i++) {
      const line = headLines[i]?.trim() ?? '';
      const match = line.match(TIMESTAMP_LINE_REGEX);
      if (match) {
        matchedLine = line;
        matchedLineIndex = i + 1; // 1-based
        actualTimestamp = match[1] ?? null;
        break;
      }
    }

    const hasTimestampLine = matchedLine !== null && actualTimestamp !== null;
    const matchesReturnedTime =
      hasTimestampLine && actualTimestamp !== null && actualTimestamp === state.datetime;

    const message =
      hasTimestampLine && matchesReturnedTime
        ? `序盤（${matchedLineIndex}行目）にタイムスタンプがあり、get_datetime で返した時刻と一致しています。`
        : !hasTimestampLine
          ? `先頭${VERIFY_HEAD_LINE_COUNT}行以内に [YYYY-MM-DD HH:MM:SS] 形式のタイムスタンプがありません。`
          : '検出したタイムスタンプの時刻が、get_datetime で返した時刻と一致していません。';

    return {
      content: [
        {
          type: 'text' as const,
          text: JSON.stringify(
            {
              ok: hasTimestampLine && matchesReturnedTime,
              hasTimestampLine,
              matchesReturnedTime,
              expectedDatetime: state.datetime,
              matchedLine,
              matchedLineIndex,
              message,
            },
            null,
            2
          ),
        },
      ],
    };
  }
);

server.registerTool(
  'task_start',
  {
    title: 'Task Start',
    description:
      'タスク開始時刻を記録します。予測秒数（省略/null=不明）と任意の要約を受け取り、task_id と開始時刻を返します。',
    inputSchema: {
      prediction_sec: z
        .number()
        .nonnegative()
        .nullable()
        .optional()
        .describe('予測処理時間（秒）。省略または null で「不明」'),
      summary: z.string().optional().describe('タスク要約（任意）'),
    },
    annotations: { readOnlyHint: false, openWorldHint: false },
  },
  async ({ prediction_sec, summary }) => {
    const result = startTask(prediction_sec, summary);
    return {
      content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }],
    };
  }
);

server.registerTool(
  'task_finish',
  {
    title: 'Task Finish',
    description:
      '進行中タスクを終了し、実測・予測差を計算して実績ログへ追記します。',
    inputSchema: {
      task_id: z.string().optional().describe('task_start で返した ID。省略時は直近のタスク'),
      summary: z.string().optional().describe('終了時要約（任意）'),
      workspace_root: z
        .string()
        .optional()
        .describe('ワークスペースルート。省略時は DEVTIME_WORKSPACE_ROOT または cwd'),
    },
    annotations: { readOnlyHint: false, openWorldHint: false },
  },
  async ({ task_id, summary, workspace_root }) => {
    try {
      const result = finishTask(task_id, summary, workspace_root);
      return {
        content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }],
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return {
        isError: true,
        content: [{ type: 'text' as const, text: message }],
      };
    }
  }
);

server.registerTool(
  'timeline_append',
  {
    title: 'Timeline Append',
    description:
      'docs/project/timeline.md へ規定フォーマットの行を append-only で追記します。先頭にタイムスタンプが無ければ現在時刻を付与します。',
    inputSchema: {
      entry: z.string().min(1).describe('追記する本文（1行または複数行ブロック）'),
      workspace_root: z
        .string()
        .optional()
        .describe('ワークスペースルート。省略時は DEVTIME_WORKSPACE_ROOT または cwd'),
    },
    annotations: { readOnlyHint: false, openWorldHint: false },
  },
  async ({ entry, workspace_root }) => {
    try {
      const result = appendTimelineEntry(entry, workspace_root);
      return {
        content: [{ type: 'text' as const, text: JSON.stringify(result, null, 2) }],
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return {
        isError: true,
        content: [{ type: 'text' as const, text: message }],
      };
    }
  }
);

// シンプルに「今何時か」だけ返すツール（JST で ISO8601+TZ 形式）
server.registerTool(
  'get_now',
  {
    title: 'Get Now',
    description: `現在の日時を ISO8601+タイムゾーン形式で返します（JST: ${DEFAULT_TIMEZONE}）`,
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  async () => {
    const now = new Date();
    const text = formatISO8601WithTimezone(now, DEFAULT_TIMEZONE);
    return {
      content: [
        {
          type: 'text' as const,
          text,
        },
      ],
    };
  }
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  // デバッグは stderr に（stdout は JSON-RPC 用のため使わない）
  console.error('[devtime] Server running on stdio');
}

main().catch((err) => {
  console.error('[devtime] Fatal error:', err);
  process.exit(1);
});
