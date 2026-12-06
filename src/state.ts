/**
 * get_datetime で返した直後の時刻を、同一プロセス内メモリに保持し、
 * 検証用ツールで「回答先頭行の時刻」と照合するための状態管理。
 *
 * NOTE:
 * - 以前は一時ファイルに保存していたが、readOnlyHint を正しく主張するために
 *   ファイル I/O を避ける（MCP ツール呼び出しが “読むだけ” だと扱われやすくする）。
 * - MCP サーバープロセスが再起動すると状態は失われる。
 */

export type LastDatetimeState = {
  /** 回答表示との照合用時刻（常に "YYYY-MM-DD HH:MM:SS"） */
  datetime: string;
  timezone: string;
  format: string;
  /** 保存した時刻（ISO8601） */
  savedAt: string;
};

// In-memory only: avoid filesystem side effects.
let lastState: LastDatetimeState | null = null;

/**
 * get_datetime が返した内容をメモリに保存する
 */
export function writeLastDatetime(payload: Omit<LastDatetimeState, 'savedAt'>): void {
  lastState = {
    ...payload,
    savedAt: new Date().toISOString(),
  };
}

/**
 * 最後に get_datetime で返した状態を返す
 */
export function readLastDatetime(): LastDatetimeState | null {
  return lastState;
}
