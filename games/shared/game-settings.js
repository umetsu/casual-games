// Secondary controls always open from the common top-right settings panel.
export function bindGameSettings(root = document) {
  const settings = root.getElementById('settings');
  const close = (restoreFocus = false) => {
    if (!settings) return;
    settings.open = false;
    if (restoreFocus) settings.querySelector('summary')?.focus();
  };
  if (settings) {
    root.getElementById('close-settings')?.addEventListener('click', () => close(true));
    root.addEventListener('click', (event) => {
      if (settings.open && !settings.contains(event.target)) close();
    });
    root.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && settings.open) close(true);
    });
  }
  return { close };
}

// A game owns its sound preference; the shared UI only describes and toggles it.
export function bindSoundToggle(element, label, initial, onChange) {
  if (!element) return;
  let enabled = initial;
  // Old cached puzzle pages used native checkboxes.
  if (element.type === 'checkbox') {
    element.checked = enabled;
    element.addEventListener('change', () => onChange(element.checked));
    return;
  }
  function render() {
    element.setAttribute('aria-pressed', String(enabled));
    element.textContent = label + (enabled ? ' ON' : ' OFF');
  }
  render();
  element.addEventListener('click', () => {
    enabled = !enabled;
    render();
    onChange(enabled);
  });
}
