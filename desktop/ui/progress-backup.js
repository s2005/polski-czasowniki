(function (root) {
  function progressBackup({invoke, flush, confirm, restart, notify, controls}) {
    let running = false;
    async function run(task, onError = () => notify('Не удалось выполнить операцию. Проверьте файл и попробуйте снова.')) {
      if (running) return;
      running = true;
      controls(true);
      try {
        notify('');
        await task();
      } catch (error) {
        onError(error);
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
      chooseFolder: (folderNotify) => run(async () => {
        await requireSave();
        const folder = await invoke('choose_progress_folder');
        if (folder === null) return;
        const message = folder.document
          ? 'Подключить общий файл? Его данные заменят прогресс на телефоне. Текущий прогресс останется в копии для восстановления.'
          : folder.exists
          ? 'В этой папке уже есть прогресс. Открыть его вместо текущего? Текущий прогресс останется в копии для восстановления.'
          : 'Сохранять текущий прогресс в выбранной папке?';
        if (!await confirm(message, folder.document ? 'Подключить файл' : folder.exists ? 'Открыть прогресс из папки' : 'Использовать папку')) return;
        await invoke('use_progress_folder', {existing: folder.exists});
        restart();
      }, e => folderNotify(typeof e === 'string' ? e : 'Не удалось выбрать папку прогресса.')),
      refreshDocument: (folderNotify) => run(async () => {
        await requireSave();
        await invoke('refresh_progress_document');
        restart();
      }, e => folderNotify(typeof e === 'string' ? e : 'Не удалось обновить общий файл.')),
      useLocal: (folderNotify) => run(async () => {
        await requireSave();
        await invoke('clear_progress_folder');
        restart();
      }, () => folderNotify('Не удалось перейти на хранение на этом устройстве.')),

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
