const storageKey = 'sboy-ritma-settings-1';
const defaults = { master: 78, music: 24, effects: 67, engine: 48 };
const levelNames = { master: 'Общая громкость', music: 'Музыка', effects: 'Звуковые эффекты', engine: 'Двигатель и окружение' };
const quality = ['Низкое', 'Среднее', 'Высокое', 'Ультра'];
const qualityWithOff = ['Выкл.', ...quality];
const onOff = ['Выкл.', 'Вкл.'];
const options = [
  ['Экран', [
    ['Режим экрана', ['Полноэкранный без рамок', 'Полноэкранный', 'Оконный']],
    ['Разрешение', ['По размеру экрана', '1920 × 1080', '2560 × 1440', '3840 × 2160'], 1],
    ['Лимит FPS', ['Без ограничений', '60', '120', '144', '240']],
    ['Вертикальная синхронизация', onOff, 1],
    ['Масштаб рендера', ['100%', '75%', '85%', '125%', '150%', '200%']],
    ['HDR', onOff],
  ]],
  ['Масштабирование и сглаживание', [
    ['NVIDIA DLSS', ['Выкл.', 'Качество', 'Баланс', 'Производительность', 'Ультрапроизводительность']],
    ['Генерация кадров DLSS', ['Выкл.', '×2', '×3', '×4']],
    ['AMD FSR', ['Выкл.', 'Качество', 'Баланс', 'Производительность']],
    ['Intel XeSS', ['Выкл.', 'Качество', 'Баланс', 'Производительность']],
    ['Сглаживание', ['TAA', 'FXAA', 'SMAA', 'MSAA ×4', 'Выкл.']],
    ['Резкость', ['50%', '0%', '25%', '75%', '100%']],
  ]],
  ['Освещение и тени', [
    ['Трассировка лучей', qualityWithOff],
    ['Path Tracing', onOff],
    ['Глобальное освещение', qualityWithOff, 3],
    ['Качество теней', quality, 2],
    ['Дальность теней', quality, 2],
    ['Контактные тени', onOff, 1],
    ['Фоновое затенение', ['SSAO', 'HBAO+', 'GTAO', 'Выкл.']],
    ['Объёмный свет', qualityWithOff, 3],
    ['Объёмный туман', qualityWithOff, 3],
  ]],
  ['Мир и материалы', [
    ['Качество текстур', quality, 3],
    ['Анизотропная фильтрация', ['×16', '×8', '×4', '×2', 'Выкл.']],
    ['Дальность прорисовки', quality, 2],
    ['Детализация геометрии', quality, 2],
    ['Плотность растительности', quality, 2],
    ['Детализация поверхности', quality, 3],
    ['Качество частиц', quality, 3],
    ['Качество отражений', qualityWithOff, 3],
    ['Отражения в экранном пространстве', onOff, 1],
    ['Следы и декали', qualityWithOff, 3],
  ]],
  ['Постобработка', [
    ['Размытие движения', onOff],
    ['Глубина резкости', onOff, 1],
    ['Свечение', onOff, 1],
    ['Хроматическая аберрация', onOff],
    ['Зернистость', onOff],
    ['Виньетка', onOff, 1],
    ['Блики объектива', onOff, 1],
  ]],
];

export function setupSettings(sound, onOpen, onClose) {
  const el = id => document.getElementById(id);
  const panel = el('settings');
  let saved;
  try { saved = JSON.parse(localStorage.getItem(storageKey)); } catch {}
  const levels = { ...defaults };
  for (const key of Object.keys(defaults)) {
    const value = saved?.sound?.[key];
    if (Number.isFinite(value)) levels[key] = Math.min(100, Math.max(0, value));
  }
  sound.set(levels);
  const selectors = new Map();
  for (const [key, name] of Object.entries(levelNames)) {
    const row = document.createElement('label');
    row.className = 'setting-row';
    row.innerHTML = `<span>${name}</span><span class="slider-control"><input type="range" min="0" max="100" step="1"><output></output></span>`;
    const slider = row.querySelector('input');
    const readout = row.querySelector('output');
    slider.setAttribute('aria-label', name);
    slider.value = levels[key];
    readout.value = `${levels[key]}%`;
    slider.addEventListener('input', () => {
      levels[key] = Number(slider.value);
      readout.value = `${slider.value}%`;
      sound.set(levels);
      saveLevels();
      el('settings-notice').textContent = '';
    });
    el('sound-options').append(row);
  }
  for (const [name, rows] of options) {
    const heading = document.createElement('h3');
    heading.textContent = name;
    el('graphics-options').append(heading);
    for (const [label, choices, initial = 0] of rows) {
      const row = document.createElement('label');
      row.className = 'setting-row';
      row.innerHTML = `<span>${label}</span><select></select>`;
      const select = row.querySelector('select');
      select.setAttribute('aria-label', label);
      choices.forEach((choice, index) => select.add(new Option(choice, index)));
      const stored = saved?.graphics?.[label];
      select.selectedIndex = Number.isInteger(stored) && stored >= 0 && stored < choices.length ? stored : initial;
      select.addEventListener('change', () => { el('settings-notice').textContent = ''; });
      selectors.set(label, select);
      el('graphics-options').append(row);
    }
  }

  function save() {
    try { localStorage.setItem(storageKey, JSON.stringify(saved)); } catch {}
  }
  function saveLevels() {
    saved = { ...saved, sound: { ...levels } };
    save();
  }

  const changeTab = tab => {
    for (const button of panel.querySelectorAll('[data-tab]')) button.classList.toggle('active', button.dataset.tab === tab);
    el('sound-options').hidden = tab !== 'sound';
    el('graphics-options').hidden = tab !== 'graphics';
    panel.querySelector('.settings-scroll').scrollTop = 0;
  };
  let previousFocus;
  function open(event) {
    previousFocus = event.currentTarget;
    onOpen();
    for (const [label, select] of selectors) select.selectedIndex = Number(select.dataset.applied);
    panel.hidden = false;
    changeTab('sound');
    el('settings-notice').textContent = '';
    el('settings-close').focus();
  }
  function close() {
    panel.hidden = true;
    onClose();
    previousFocus?.focus();
  }
  for (const select of selectors.values()) select.dataset.applied = select.selectedIndex;
  for (const button of document.querySelectorAll('[data-open-settings]')) button.addEventListener('click', open);
  for (const button of panel.querySelectorAll('[data-tab]')) button.addEventListener('click', () => changeTab(button.dataset.tab));
  el('settings-close').addEventListener('click', close);
  el('apply').addEventListener('click', () => {
    saved = { sound: { ...levels }, graphics: Object.fromEntries([...selectors].map(([label, select]) => [label, select.selectedIndex])) };
    for (const select of selectors.values()) select.dataset.applied = select.selectedIndex;
    save();
    el('settings-notice').textContent = 'Изменения приняты';
  });
  return { close, get opened() { return !panel.hidden; } };
}
