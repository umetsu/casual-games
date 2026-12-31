// Secondary controls always open from the common top-right settings panel.
export function bindGameSettings(root = document) {
  const candidate = root.getElementById('settings');
  const settings = candidate instanceof HTMLDetailsElement ? candidate : null;
  const close = (restoreFocus = false) => {
    if (!settings) return;
    settings.open = false;
    if (restoreFocus) settings.querySelector('summary')?.focus();
  };
  if (settings) {
    root.getElementById('close-settings')?.addEventListener('click', () => close(true));
    root.addEventListener('click', (event) => {
      if (settings.open && event.target instanceof Node && !settings.contains(event.target))
        close();
    });
    root.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && settings.open) close(true);
    });
  }
  return { close };
}

// A game owns its sound preference; the shared UI only describes and toggles it.
export function bindSoundToggle(
  element: Element | null,
  label: string,
  initial: boolean,
  onChange: (enabled: boolean) => void,
) {
  if (!element) return;
  const control = element;
  let enabled = initial;
  // Old cached puzzle pages used native checkboxes.
  if (element instanceof HTMLInputElement && element.type === 'checkbox') {
    element.checked = enabled;
    element.addEventListener('change', () => onChange(element.checked));
    return;
  }
  function render() {
    control.setAttribute('aria-pressed', String(enabled));
    control.textContent = label + (enabled ? ' ON' : ' OFF');
  }
  render();
  element.addEventListener('click', () => {
    enabled = !enabled;
    render();
    onChange(enabled);
  });
}
