import { DEFAULTS, MAX_LEVEL, MIN_LEVEL, SETTING_INFO, Settings, saveSettings } from './settings';

/** Builds the settings dialog; edits apply to `settings` immediately and are saved as they change. */
export function createSettingsPanel(settings: Settings, onClose: () => void): { open: () => void; isOpen: () => boolean } {
  const dialog = document.createElement('dialog');
  dialog.id = 'settings';
  dialog.innerHTML = `
    <form method="dialog">
      <h2>SETTINGS</h2>
      <p class="note">1 is the slowest. 20 is the original 1978 arcade speed.</p>
      <div class="rows"></div>
      <div class="actions">
        <button type="button" class="reset">DEFAULTS</button>
        <button type="submit" class="done">DONE</button>
      </div>
    </form>`;
  const rows = dialog.querySelector('.rows')!;
  const inputs = new Map<keyof Settings, { input: HTMLInputElement; value: HTMLElement }>();

  for (const { key, label, help } of SETTING_INFO) {
    const row = document.createElement('div');
    row.className = 'row';
    const id = `setting-${key}`;
    row.innerHTML = `
      <label for="${id}"><span class="name"></span><output class="value"></output></label>
      <input id="${id}" type="range" min="${MIN_LEVEL}" max="${MAX_LEVEL}" step="1">
      <small></small>`;
    row.querySelector('.name')!.textContent = label;
    row.querySelector('small')!.textContent = `${help} (default ${DEFAULTS[key]})`;
    const input = row.querySelector('input')!;
    const value = row.querySelector('.value') as HTMLElement;
    input.addEventListener('input', () => {
      settings[key] = Number(input.value);
      value.textContent = input.value;
      saveSettings(settings);
    });
    inputs.set(key, { input, value });
    rows.appendChild(row);
  }

  const sync = () => {
    for (const [key, { input, value }] of inputs) {
      input.value = String(settings[key]);
      value.textContent = String(settings[key]);
    }
  };

  dialog.querySelector('.reset')!.addEventListener('click', () => {
    Object.assign(settings, DEFAULTS);
    saveSettings(settings);
    sync();
  });
  dialog.addEventListener('close', onClose);
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });
  document.body.appendChild(dialog);

  return {
    open: () => {
      sync();
      dialog.showModal();
    },
    isOpen: () => dialog.open,
  };
}
