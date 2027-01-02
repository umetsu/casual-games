import { decode, type Save } from './save.js';

type Dependencies = {
  now: () => number;
  read: () => string | null;
  write: (save: Save) => void;
  exclusive?: <T>(operation: () => T) => Promise<T>;
  onUnavailable: () => void;
};

type Change<T> = (current: Save, now: number) => { save: Save; result: T };

/** 読み込みから保存までを同じ排他区間に置く。排他・保存が使えない時は端末の保存を更新しない。 */
export function createSaveStore(deps: Dependencies) {
  let memory: Save | undefined;
  let persistent = deps.exclusive !== undefined;
  let notified = false;

  function unavailable() {
    persistent = false;
    if (!notified) {
      notified = true;
      deps.onUnavailable();
    }
  }

  function execute<T>(change: Change<T>): T {
    const now = deps.now();
    let current = memory;
    if (persistent || current === undefined) {
      try {
        current = decode(deps.read(), now);
      } catch {
        unavailable();
      }
    }
    const { save, result } = change(current ?? decode(null, now), now);
    memory = save;
    if (persistent) {
      try {
        deps.write(save);
      } catch {
        // 失敗後は古い共有データを読み直さず、このタブの進捗だけを保持する。
        unavailable();
      }
    }
    return result;
  }

  async function transact<T>(change: Change<T>): Promise<T> {
    if (!persistent || !deps.exclusive) {
      unavailable();
      return execute(change);
    }
    let entered = false;
    try {
      return await deps.exclusive(() => {
        entered = true;
        return execute(change);
      });
    } catch (error) {
      // 排他区間に入った処理を再実行すると二重計上になるため、再試行しない。
      if (entered) throw error;
      unavailable();
      return execute(change);
    }
  }

  return { transact };
}
