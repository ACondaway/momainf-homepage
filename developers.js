(() => {
  'use strict';
  const $ = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const text = (en, zh) => document.documentElement.dataset.lang === 'zh' ? zh : en;

  const chapters = all('#chapters a');
  const sections = chapters.map(a => $(a.hash));
  const toggle = $('.toc-btn');
  const chapterTitle = anchor => $(text('[lang=en]', '[lang=zh]'), anchor).textContent;
  const rail = $('#contents');
  const narrow = matchMedia('(max-width: 910px)');
  let current = null;
  function setMenu(open) {
    toggle.setAttribute('aria-expanded', String(open));
  }
  function track() {
    const margin = narrow.matches ? rail.getBoundingClientRect().bottom : $('.nav').offsetHeight;
    const index = sections.findLastIndex(section => section.getBoundingClientRect().top <= margin + 80);
    const active = chapters[Math.max(0, index)];
    if (active === current) return;
    current?.removeAttribute('aria-current');
    active.setAttribute('aria-current', 'location');
    current = active;
    $('span', toggle).textContent = chapterTitle(active);
    if (!narrow.matches) {
      const y = active.getBoundingClientRect();
      const box = rail.getBoundingClientRect();
      if (y.bottom > box.bottom - 10) rail.scrollTop += y.bottom - box.bottom + 15;
      if (y.top < box.top + 10) rail.scrollTop -= box.top - y.top + 72;
      if (index < 1) rail.scrollTop = 0;
    }
  }
  toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('click', e => {
    if (!toggle.contains(e.target)) setMenu(false);
  });
  addEventListener('scroll', track, { passive: true });
  addEventListener('resize', () => { current?.removeAttribute('aria-current'); current = null; track(); });
  narrow.addEventListener('change', () => setMenu(false));

  const nodes = all('.network button');
  for (const node of nodes) {
    node.addEventListener('click', () => {
      for (const other of nodes) {
        other.setAttribute('aria-pressed', String(other === node));
        document.getElementById(other.getAttribute('aria-controls')).hidden = other !== node;
      }
    });
  }

  for (const sample of all('.example')) {
    const button = $('button', sample);
    const code = $('code', sample);
    const feedback = $('.feedback', sample);
    button.hidden = false;
    let timer;
    function clear() {
      clearTimeout(timer);
      button.classList.remove('ok');
      feedback.textContent = '';
    }
    button.addEventListener('click', async () => {
      clear();
      try {
        await navigator.clipboard.writeText(code.textContent);
        button.classList.add('ok');
        feedback.textContent = text('Copied', '已复制');
      } catch {
        const range = document.createRange();
        range.selectNodeContents(code);
        getSelection().removeAllRanges();
        getSelection().addRange(range);
        feedback.textContent = text('Selected. Copy manually.', '已选中，请手动复制。');
      }
      timer = setTimeout(clear, 2800);
    });
    document.addEventListener('momainf:language', clear);
  }

  // Index only the active language and the commands visible in each chapter.
  const finder = $('.finder');
  const query = $('input', finder);
  const hits = $('.hits', finder);
  const openButton = $('.search-btn');
  let topics = [];
  function refresh() {
    document.title = text('Developer guide — MoMaInf', '开发者指南 — MoMaInf');
    query.placeholder = text('Find a topic or command', '查找主题、命令或模块');
    topics = sections.map((section, i) => ({
      href: chapters[i].hash,
      title: chapterTitle(chapters[i]),
      body: section.innerText.replace(/\s+/g, ' ')
    }));
    current?.removeAttribute('aria-current');
    current = null;
    track();
  }
  function search() {
    hits.replaceChildren();
    const term = query.value.trim().toLowerCase();
    for (const { href, body, title } of topics) {
      const index = body.toLowerCase().indexOf(term);
      if (index < 0 && !title.toLowerCase().includes(term)) continue;
      const item = document.createElement('a');
      item.href = href;
      item.textContent = title;
      const snippet = document.createElement('small');
      if (term && index >= 0) {
        const start = Math.max(0, index - 20);
        snippet.textContent = (start ? '…' : '') + body.slice(start, index + term.length + 70);
      } else {
        snippet.textContent = body.replace(title, '').trim().slice(0, 90);
      }
      item.append(snippet);
      hits.append(item);
    }
    $('p', finder).hidden = hits.childElementCount > 0;
  }
  function openSearch() {
    setMenu(false);
    query.value = '';
    search();
    finder.showModal();
    query.focus();
  }
  openButton.hidden = false;
  openButton.addEventListener('click', openSearch);
  query.addEventListener('input', search);
  finder.addEventListener('click', e => {
    if (e.target === finder || e.target.closest('button, a')) finder.close();
  });
  document.addEventListener('keydown', e => {
    if (finder.open) {
      if (e.key === 'Enter' && e.target === query) $('a', hits)?.click();
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const items = [query, ...all('a', hits)];
        const row = items.indexOf(e.target);
        if (row < 0) return;
        e.preventDefault();
        const delta = e.key === 'ArrowDown' ? 1 : -1;
        items[(row + delta + items.length) % items.length].focus();
      }
      return;
    }
    if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
      setMenu(false);
      toggle.focus();
    }
    if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault();
      openSearch();
    }
  });
  document.addEventListener('momainf:language', refresh);
  refresh();
})();
