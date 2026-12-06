(function (root) {
  function progressBackup({invoke, flush, confirm, restart, notify, controls}) {
    let running = false;
    async function run(task) {
      if (running) return;
      running = true;
      controls(true);
      try {
        notify('');
        await task();
      } catch {
        notify('Не удалось выполнить операцию. Проверьте файл и попробуйте снова.');
      } finally {
        running = false;
        controls(false);
      }
    }
    async function requireSave() {
      if (!await flush()) throw Error('Could not save local progress');
    }
    return {
      busy: () => running,
      export: () => run(async () => {
        await requireSave();
        if (await invoke('export_progress_backup')) notify('Копия сохранена.');
      }),
      restore: () => run(async () => {
        const data = await invoke('choose_progress_backup');
        if (data === null || !await confirm('Копия заменит текущий прогресс на этом устройстве. Последнее восстановление можно отменить.', 'Восстановить прогресс')) return;
        await requireSave();
        await invoke('restore_progress_backup', {data});
        restart();
      }),
      undo: () => run(async () => {
        if (!await confirm('Вернуть прогресс, который был до восстановления? Изменения после восстановления будут потеряны.', 'Вернуть прежний прогресс')) return;
        await requireSave();
        if (await invoke('undo_progress_restore')) restart();
        else notify('Предыдущей копии больше нет.');
      })
    };
  }
  if (typeof module !== 'undefined') module.exports = progressBackup;
  else root.progressBackup = progressBackup;
})(globalThis);
