(function (root) {
  async function nativeProgress(invoke, notify) {
    notify('loading');
    const data = Object.assign(Object.create(null), await invoke('load_progress'));
    notify('saved');
    let revision = 0, persisted = 0, active, isFailed = false;
    const clone = (x) => JSON.parse(JSON.stringify(x));
    function pump() {
      if (active || isFailed || revision === persisted) return active;
      active = Promise.resolve().then(async () => {
        while (revision !== persisted) {
          const writing = revision;
          notify('saving');
          await invoke('save_progress', {data: clone(data)});
          persisted = writing;
        }
        notify('saved');
      }).catch(() => { isFailed = true; notify('failed'); }).finally(() => { active = undefined; if (!isFailed && revision !== persisted) pump(); });
      return active;
    }
    return {
      get(key, fallback) { return Object.hasOwn(data, key) ? clone(data[key]) : fallback; },
      set(key, value) { data[key] = clone(value); revision++; isFailed = false; pump(); },
      failed() { return isFailed; },
      retry() { isFailed = false; return pump(); },
      async flush() {
        if (isFailed) this.retry();
        while (!isFailed && persisted !== revision) await pump();
        return !isFailed;
      }
    };
  }
  if (typeof module !== 'undefined') module.exports = nativeProgress;
  else root.nativeProgress = nativeProgress;
})(globalThis);
