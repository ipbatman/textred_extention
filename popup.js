const version = chrome.runtime.getManifest().version;
document.querySelector("#version").textContent = version;
document.title = `ТекстРед ${version}`;
const CATEGORIES = {
  stop: 'Стоп-слова', cliche: 'Клише', bureaucracy: 'Канцеляризмы',
  amplifier: 'Усилители', filler: 'Слова-паразиты', advertisingStamp: 'Рекламные штампы',
  weak: 'Слабые конструкции', vague: 'Неопределённые слова',
  personalPronoun: 'Личные местоимения', possessivePronoun: 'Притяжательные местоимения',
  biased: 'Оценочные слова', generalization: 'Обобщения', modal: 'Модальные конструкции',
  timeParasite: 'Временные штампы'
};
const enabled = document.querySelector('#enabled');
const delay = document.querySelector('#delay');
const categories = document.querySelector('#categories');
const status = document.querySelector('#status');
let excluded = [];
async function save(patch) {
  await chrome.storage.local.set(patch);
  status.textContent = 'Настройки сохранены';
}
(async () => {
  const [settings, dict] = await Promise.all([
    chrome.storage.local.get({enabled:true,delay:2000,excluded:[],rules:true,spelling:"off"}),
    fetch('dictionary.json').then(r => r.json())
  ]);
  document.querySelector('#rules').checked = settings.rules;
  document.querySelector('#rules').onchange = e => save({rules:e.target.checked});
  for(const radio of document.querySelectorAll('input[name="spelling"]')) {
    radio.checked = radio.value === settings.spelling;
    radio.onchange = () => { if (radio.checked) save({spelling:radio.value}); };
  }
  excluded = settings.excluded;
  enabled.checked = settings.enabled;
  delay.value = String(settings.delay);
  for (const [key, label] of Object.entries(CATEGORIES)) {
    const row = document.createElement('label'); row.className = 'category';
    const name = document.createElement('span'); name.textContent = label;
    const count = document.createElement('small'); count.textContent = `(${dict[key]?.length || 0})`;
    name.append(count);
    const check = document.createElement('input'); check.type = 'checkbox';
    check.checked = !excluded.includes(key);
    check.addEventListener('change', () => {
      excluded = check.checked ? excluded.filter(x => x !== key) : [...excluded, key];
      save({excluded});
    });
    row.append(name, check); categories.append(row);
  }
  enabled.addEventListener('change', () => save({enabled:enabled.checked}));
  delay.addEventListener('change', () => save({delay:Number(delay.value)}));
  document.querySelector('#all').addEventListener('click', () => {
    excluded = [];
    categories.querySelectorAll('input').forEach(el => el.checked = true);
    save({excluded});
  });
})().catch(err => {status.textContent = 'Ошибка загрузки: ' + err.message;});
