(() => {
  'use strict';
  const LABELS = {
    stop: ['Стоп-слово', 'Слово не несёт смысла. Замените на конкретное или удалите.'],
    cliche: ['Штамп/клише', 'Избитое выражение. Напишите своими словами.'],
    bureaucracy: ['Канцелярит', 'Канцелярский оборот. Замените на простой глагол.'],
    amplifier: ['Усилитель', 'Лишний усилитель. Уберите или оставьте сильное слово.'],
    filler: ['Вводное слово', 'Вводное слово-паразит. Чаще всего можно удалить.'],
    advertisingStamp: ['Рекламный штамп', 'Пустое рекламное обещание. Подкрепите фактами.'],
    weak: ['Слабая конструкция', 'Слабая конструкция. Замените на сильное слово.'],
    vague: ['Неопределённость', 'Слово неопределённости. Укажите конкретно: кто, что, где, когда.'],
    personalPronoun: ['Личное местоимение', 'Проверьте, можно ли удалить это местоимение без потери смысла'],
    possessivePronoun: ['Притяжательное местоимение', 'Проверьте, можно ли удалить это местоимение без потери смысла'],
    biased: ['Необъективная оценка', 'Лучше удалить или доказать фактами'],
    generalization: ['Обобщение', 'Лучше использовать только в сравнении с частью'],
    modal: ['Модальный глагол', 'Попробуйте убрать модальный, оставьте смысловой глагол'],
    timeParasite: ['Паразит времени', 'Попробуйте убрать, уточните или противопоставьте прошлому или будущему'],
    grammar: ['Пунктуация', 'Проверьте пробелы и знаки.'],
    spelling: ['Яндекс.Спеллер', 'Проверьте написание.'],
    style: ['LanguageTool', 'Проверьте грамматику.']
  };
  const DEFAULTS = { enabled: true, delay: 2000, excluded: [], rules: true, spelling: "off" };
  const states = new Map();
  const supportsHighlights = !!(globalThis.CSS && CSS.highlights && globalThis.Highlight);
  let dictionary = null;
  let entries = [];
  let matcher = null;
  let settings = { ...DEFAULTS };
  let tooltip = null;
  let hoverMatch = null;
  let scheduledScan;
  let auditTimer = null;
  const readText = el => el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement ? el.value : getTextNodes(el).text;
  function visibleField(el) {
    if (!el.isConnected || !isField(el) || el.closest('[hidden],[inert],[aria-hidden="true"]')) return false;
    if (!el.getClientRects().length) return false;
    if (el.checkVisibility && !el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true,contentVisibilityAuto:true})) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }
  function startAudit() {
    if (auditTimer === null) auditTimer = setInterval(() => {
      if (location.href !== pageURL) { pageURL = location.href; clearAll(); } else sync();
      if (!states.size) { clearInterval(auditTimer); auditTimer = null; }
    }, 250);
  }
  function clearAll() {
    clearTimeout(scheduledScan);
    for (const el of [...states.keys()]) reset(el);
    lastField = null;
    hideTooltip();
  }
  const norm = s => s.toLocaleLowerCase('ru-RU');
  const escapeRx = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');

  function compile() {}
  function find(text, state) {
    if (!text || text.length > 180000) return [];
    const hits = TextredEngine.local(text, dictionary || {}, settings.excluded);
    if (settings.rules) hits.push(...TextredEngine.grammar(text));
    if (state?.onlineText === text) hits.push(...(state.onlineHits || []));
    return TextredEngine.combine(text,hits);
  }
  function isField(el) {
    if (!(el instanceof HTMLElement) || el.closest('[data-gwc-ui]')) return false;
    if (el === document.body && document.designMode.toLowerCase() === 'on') return true;
    if (el instanceof HTMLTextAreaElement) return !el.disabled && !el.readOnly;
    if (el instanceof HTMLInputElement) return ['text', 'search', 'url', 'email', ''].includes(el.type) && !el.disabled && !el.readOnly;
    return el.isContentEditable && (el.getAttribute('contenteditable') !== 'false') &&
      !(el.parentElement && el.parentElement.isContentEditable);
  }
  function getField(target) {
    if (target === document && document.designMode.toLowerCase() === 'on') return document.body;
    if (!(target instanceof Element) || target.closest('[data-gwc-ui]')) return null;
    if (document.designMode.toLowerCase() === 'on' && document.body?.contains(target)) return document.body;
    const el = target.closest('textarea,input,[contenteditable]');
    if (!el) return null;
    if (el.isContentEditable && !(el instanceof HTMLInputElement) && !(el instanceof HTMLTextAreaElement)) {
      let root = el;
      while (root.parentElement?.isContentEditable) root = root.parentElement;
      return isField(root) ? root : null;
    }
    return isField(el) ? el : null;
  }
  function ensureTooltip() {
    if (tooltip?.isConnected) return tooltip;
    tooltip = document.createElement('div');
    tooltip.dataset.gwcUi = '1';
    tooltip.className = 'gwc-tooltip';
    tooltip.setAttribute('role', 'tooltip');
    tooltip.hidden = true;
    tooltip.contentEditable = 'false';
    document.documentElement.append(tooltip);
    return tooltip;
  }
  function hideTooltip() { if (tooltip) tooltip.hidden = true; hoverMatch = null; }
  function showTooltip(m, x, y) {
    if (!m) { hideTooltip(); return; }
    const tip = ensureTooltip();
    if (hoverMatch !== m) {
      tip.replaceChildren();
      const title = document.createElement('strong');
      title.textContent = '«' + m.text + '»';
      const kind = document.createElement('span');
      kind.className = 'gwc-tooltip-kind';
      kind.textContent = m.categories.map(c => LABELS[c]?.[0] || c).join(' · ');
      const description = document.createElement('span');
      description.textContent = (m.details || [m]).map(h => [h.text, h.message || LABELS[h.categories[0]]?.[1], h.suggest ? 'Вариант: ' + h.suggest : ''].filter(Boolean).join(' — ')).join('\n'); description.style.whiteSpace = 'pre-line';
      tip.append(title, kind, description);
      hoverMatch = m;
    }
    tip.hidden = false;
    const rect = tip.getBoundingClientRect();
    tip.style.left = Math.max(8, Math.min(x + 12, innerWidth - rect.width - 8)) + 'px';
    tip.style.top = Math.max(8, y - rect.height - 12) + 'px';
  }
  function reset(el) {
    const s = states.get(el);
    if (!s) return;
    if (s.timer) clearTimeout(s.timer);
    if (s.highlightName) { s.highlightName = null; updateHighlights(); }
    if (s.mirror) s.mirror.remove();
    states.delete(el);
    if (lastField === el) lastField = null;
    hideTooltip();
  }
  function clearDecoration(el) {
    const s = states.get(el);
    if (!s) return;
    if (s.highlightName) { s.highlightName = null; s.ranges = []; updateHighlights(); }
    if (s.mirror) { s.mirror.remove(); s.mirror = null; }
    s.matches = [];
    hideTooltip();
  }
  function stateFor(el) {
    if (!states.has(el)) states.set(el, { matches: [], ranges: [], timer: null, mirror: null, highlightName: null });
    startAudit();
    return states.get(el);
  }
  // Preserve paragraph and explicit line breaks without modifying the editor DOM.
  function getTextNodes(el) {
    const nodes = [], starts = [], parts = [];
    let total = 0, pendingBreak = false;
    const append = value => { parts.push(value); total += value.length; };
    function visit(node) {
      if (node.nodeType === Node.TEXT_NODE) {
        const value = node.nodeValue;
        if (!value) return;
        if (pendingBreak && total && !parts.at(-1).endsWith('\n') && !value.startsWith('\n')) append('\n');
        pendingBreak = false;
        nodes.push(node); starts.push(total); append(value);
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      if (node.matches('script,style,[data-gwc-ui],[hidden]')) return;
      const display = getComputedStyle(node).display;
      if (display === 'none') return;
      if (node.tagName === 'BR') { append('\n'); pendingBreak = false; return; }
      const block = node !== el && /^(block|flow-root|list-item|table|table-row|table-cell|flex|grid)( |$)/.test(display);
      if (block && total) pendingBreak = true;
      for (const child of node.childNodes) visit(child);
      if (block && total) pendingBreak = true;
    }
    visit(el);
    return { nodes, starts, text: parts.join('') };
  }
  function offsetPoint(info, pos, isEnd = false) {
    for (let i = 0; i < info.nodes.length; i++) {
      const start = info.starts[i], length = info.nodes[i].nodeValue.length;
      if (pos < start) return isEnd && i ? [info.nodes[i-1], info.nodes[i-1].nodeValue.length] : [info.nodes[i], 0];
      if (pos < start + length || (isEnd && pos === start + length)) return [info.nodes[i], pos - start];
    }
    const last = info.nodes.at(-1);
    return last ? [last, last.nodeValue.length] : null;
  }
  function renderEditable(el, s) {
    if (!supportsHighlights) return;
    const info = getTextNodes(el);
    const hits = find(info.text, s);
    const rangeHits = [];
    const ranges = [];
    for (const hit of hits) {
      const a = offsetPoint(info, hit.start), b = offsetPoint(info, hit.end, true);
      if (!a || !b) continue;
      const r = document.createRange();
      try { r.setStart(...a); r.setEnd(...b); } catch (_) { continue; }
      ranges.push(r);
      rangeHits.push({ ...hit, range: r });
    }
    s.matches = rangeHits;
    if (!ranges.length) return;
    s.ranges = ranges;
    s.highlightName = 'gwc-highlight';
    updateHighlights();
  }
  function updateHighlights() {
    if (!supportsHighlights) return;
    const all = [...states.values()].flatMap(s => s.highlightName ? (s.ranges || []) : []);
    if (all.length) CSS.highlights.set('gwc-highlight', new Highlight(...all));
    else CSS.highlights.delete('gwc-highlight');
  }
  function mirrorStyle(el, mirror) {
    const cs = getComputedStyle(el), r = el.getBoundingClientRect();
    const props = ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'lineHeight', 'letterSpacing', 'textTransform', 'textIndent', 'textAlign', 'wordSpacing', 'tabSize', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth', 'borderTopStyle', 'borderRightStyle', 'borderBottomStyle', 'borderLeftStyle', 'boxSizing', 'direction', 'wordBreak', 'overflowWrap'];
    for (const prop of props) mirror.style[prop] = cs[prop];
    Object.assign(mirror.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', borderColor: 'transparent', borderRadius: cs.borderRadius, whiteSpace: el instanceof HTMLInputElement ? 'pre' : 'pre-wrap', overflow: 'hidden', overflowX: 'hidden', overflowY: 'hidden', display: r.width && r.height ? 'block' : 'none' });
    mirror.scrollTop = el.scrollTop;
    mirror.scrollLeft = el.scrollLeft;
  }
  function renderField(el, s) {
    const hits = find(el.value, s);
    s.matches = hits;
    if (!hits.length) return;
    const mirror = document.createElement('div');
    mirror.dataset.gwcUi = '1';
    mirror.className = 'gwc-mirror';
    mirror.setAttribute('aria-hidden', 'true');
    let pos = 0;
    for (const hit of hits) {
      mirror.append(document.createTextNode(el.value.slice(pos, hit.start)));
      const mark = document.createElement('mark');
      mark.textContent = el.value.slice(hit.start, hit.end);
      mark.dataset.gwcIndex = String(s.matches.indexOf(hit));
      mirror.append(mark);
      pos = hit.end;
    }
    mirror.append(document.createTextNode(el.value.slice(pos)));
    document.documentElement.append(mirror);
    s.mirror = mirror;
    mirrorStyle(el, mirror);
  }
  function render(el) {
    if (!visibleField(el) || !settings.enabled) { reset(el); return; }
    clearDecoration(el);
    const s = stateFor(el);
    s.snapshot = readText(el);
    if (el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement) renderField(el, s);
    else renderEditable(el, s);
  }
  function queue(el) {
    if (!settings.enabled || !dictionary || !visibleField(el)) return;
    const s = stateFor(el);
    clearTimeout(s.timer);
    s.revision = (s.revision || 0) + 1; s.onlineText = null; s.onlineHits = [];
    clearDecoration(el);
    s.snapshot = readText(el);
    s.timer = setTimeout(() => { s.timer = null; if (states.get(el) !== s) return; render(el); if (states.get(el) === s) checkOnline(el, s); }, Math.max(500, Math.min(10000, Number(settings.delay) || 2000)));
  }
  function sync() {
    for (const [el, s] of states) {
      if (!visibleField(el)) { reset(el); continue; }
      if (s.snapshot !== undefined && readText(el) !== s.snapshot) {
        reset(el);
        if (getField(document.activeElement) === el) queue(el);
        continue;
      }
      if (s.mirror) {
        if (!s.mirror.isConnected) { reset(el); continue; }
        mirrorStyle(el, s.mirror);
      }
    }
  }
  function hitForEditable(s, x, y) {
    for (const m of s.matches) {
      for (const rect of m.range.getClientRects()) {
        if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) return m;
      }
    }
    return null;
  }
  function hitForField(s, x, y) {
    if (!s.mirror) return null;
    const marks = s.mirror.querySelectorAll('mark');
    for (let i = 0; i < marks.length; i++) {
      const parentRect = s.mirror.getBoundingClientRect();
      for (const r of marks[i].getClientRects()) {
        const left = Math.max(r.left, parentRect.left), right = Math.min(r.right, parentRect.right);
        const top = Math.max(r.top, parentRect.top), bottom = Math.min(r.bottom, parentRect.bottom);
        if (x >= left && x <= right && y >= top && y <= bottom) return s.matches[i];
      }
    }
    return null;
  }
  let lastField = null;
  document.addEventListener('focusin', e => { const el=getField(e.target); if(el) { lastField=el; if (!states.has(el)) queue(el); } }, true);
  async function checkOnline(el, s) {
    const mode = settings.spelling;
    if (!['yandex','lt'].includes(mode) || !settings.enabled || !el.isConnected) return;
    // Do not send non-prose inputs or fields explicitly marked as sensitive.
    if (el instanceof HTMLInputElement || el.closest('[autocomplete="off"],[data-textred-private]')) return;
    const read = () => el instanceof HTMLTextAreaElement ? el.value : getTextNodes(el).text;
    const text = read(), rev = s.revision;
    if (!text.trim() || text.length > 180000) return;
    try {
      const result = await chrome.runtime.sendMessage({type:'textred-api',mode,text});
      if (result.error) throw Error(result.error);
      if (states.get(el) !== s || !el.isConnected || !settings.enabled || settings.spelling !== mode || s.revision !== rev || read() !== text || s.timer) return;
      s.onlineText = text; s.onlineHits = result.hits; render(el);
    } catch (e) { console.warn('[ТекстРед] Онлайн-проверка:', e.message); }
  }
  document.addEventListener('input', event => { const el = getField(event.target); if (el && !event.isComposing) { lastField = el; queue(el); } }, true);
  document.addEventListener('compositionstart', event => { const el = getField(event.target); if (el) { const s = stateFor(el); clearTimeout(s.timer); s.timer = null; s.revision = (s.revision || 0) + 1; s.onlineText = null; s.onlineHits = []; clearDecoration(el); } }, true);
  document.addEventListener('compositionend', event => { const el = getField(event.target); if (el) queue(el); }, true);
  document.addEventListener('mousemove', event => {
    const el = getField(event.target);
    const s = el && states.get(el);
    if (!s || !visibleField(el) || !s.matches.length || !settings.enabled) return hideTooltip();
    const hit = (el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement) ? hitForField(s, event.clientX, event.clientY) : hitForEditable(s, event.clientX, event.clientY);
    showTooltip(hit, event.clientX, event.clientY);
  }, true);
  document.addEventListener('mouseout', event => { if (getField(event.target)) hideTooltip(); }, true);
  document.addEventListener('scroll', () => { sync(); hideTooltip(); }, true);
  window.addEventListener('resize', sync);
  window.addEventListener('blur', hideTooltip);
  window.addEventListener('pagehide', clearAll);
  window.addEventListener('popstate', clearAll);
  window.addEventListener('hashchange', clearAll);
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearAll(); });
  document.addEventListener('focusout', e => {
    const el = getField(e.target);
    if (el && getField(e.relatedTarget) !== el) reset(el);
  }, true);
  let pageURL = location.href;
  // Capture programmatic edits / late-inserted editors without disturbing active typing.
  const mo = new MutationObserver(changes => {
    const external = changes.some(change => {
      const target = change.target instanceof Element ? change.target : change.target.parentElement;
      if (!target || target.closest('[data-gwc-ui]')) return false;
      if (change.type === 'childList') {
        const nodes = [...change.addedNodes, ...change.removedNodes];
        if (nodes.length && nodes.every(n => n instanceof Element && n.matches('[data-gwc-ui]'))) return false;
      }
      return true;
    });
    if (!external) return;
    if (location.href !== pageURL) { pageURL = location.href; clearAll(); return; }
    sync();
    // Never recheck inactive fields after a page replaces their content.
    const focused = getField(document.activeElement);
    if (focused && !states.has(focused)) queue(focused);
  });
  mo.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class','style','hidden','inert','aria-hidden','disabled','readonly','contenteditable','type'] });
  async function refreshSettings() {
    const newSettings = await chrome.storage.local.get(DEFAULTS);
    settings = { ...DEFAULTS, ...newSettings };
    compile();
    for (const el of [...states.keys()]) {
      reset(el);
      if (settings.enabled) queue(el);
    }
    if (settings.enabled) {
      const focused = getField(document.activeElement);
      if (focused && !states.has(focused)) queue(focused);
      if (lastField?.isConnected && !states.has(lastField)) queue(lastField);
    }
  }
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && ['enabled','delay','excluded','rules','spelling'].some(k => k in changes)) refreshSettings();
  });
  fetch(chrome.runtime.getURL('dictionary.json'))
    .then(r => { if (!r.ok) throw new Error('dictionary unavailable'); return r.json(); })
    .then(async d => { dictionary = d; await refreshSettings(); })
    .catch(err => console.warn('[Мусорные слова] Не удалось прочесть словарь:', err));
})();
