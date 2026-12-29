(() => {
  const root = document.documentElement;
  const themeButton = document.getElementById('theme-switch');
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  const systemTheme = matchMedia('(prefers-color-scheme: dark)');
  const themeKey = 'wonil.theme';

  function savedTheme() {
    try {
      const value = localStorage.getItem(themeKey);
      return value === 'light' || value === 'dark' ? value : null;
    } catch { return null; }
  }

  function applyTheme(theme) {
    const dark = theme === 'dark';
    root.dataset.theme = theme;
    const label = dark ? '라이트 모드로 전환' : '다크 모드로 전환';
    themeButton.title = label;
    themeButton.setAttribute('aria-label', label);
    themeMeta.content = getComputedStyle(root).backgroundColor;
  }
  function followPreference() {
    applyTheme(savedTheme() || (systemTheme.matches ? 'dark' : 'light'));
  }
  followPreference();
  systemTheme.addEventListener('change', followPreference);
  window.addEventListener('storage', event => {
    if (event.key === themeKey || event.key === null) followPreference();
  });
  themeButton.addEventListener('click', () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(themeKey, next); } catch {}
    applyTheme(next);
  });

  root.classList.add('enhanced');
  const nav = document.getElementById('nav-links');
  const menu = document.getElementById('menu-switch');
  const links = [...nav.querySelectorAll('a')];
  const sections = links.map(link => document.querySelector(link.hash));
  function setMenu(open) {
    nav.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
  }
  menu.addEventListener('click', () => {
    const open = !nav.classList.contains('open');
    setMenu(open);
    if (open) links[0].focus();
  });
  document.addEventListener('click', event => {
    if (nav.classList.contains('open') && !menu.contains(event.target)) setMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('open')) {
      setMenu(false);
      menu.focus();
    }
  });
  document.addEventListener('focusin', event => {
    if (!event.target.closest('.masthead')) setMenu(false);
  });
  matchMedia('(max-width: 760px)').addEventListener('change', () => setMenu(false));

  let current;
  function updateNavigation() {
    const atBottom = window.scrollY + window.innerHeight >= root.scrollHeight - 2;
    const requested = sections.findIndex(section => section.id === location.hash.slice(1));
    const atEnd = requested >= 0 && sections[requested].getBoundingClientRect().top >= 60
      ? requested : sections.length - 1;
    const index = atBottom ? atEnd : Math.max(0,
      sections.findLastIndex(section => section.getBoundingClientRect().top <= 140));
    if (index === current) return;
    links[current]?.removeAttribute('aria-current');
    links[index].setAttribute('aria-current', 'location');
    current = index;
  }
  window.addEventListener('scroll', updateNavigation, { passive: true });
  window.addEventListener('hashchange', updateNavigation);
  new ResizeObserver(updateNavigation).observe(document.body);

  const more = document.getElementById('more-projects');
  const cards = [...document.querySelectorAll('.project-entry')];
  const dialog = document.getElementById('project-dialog');
  const content = dialog.querySelector('.dialog-content');

  function showAll(expanded) {
    cards.slice(3).forEach(card => { card.hidden = !expanded; });
    more.setAttribute('aria-expanded', String(expanded));
    more.querySelector('span').textContent = expanded ? '대표 프로젝트만 보기' : '전체 보기 (' + cards.length + ')';
  }
  more.addEventListener('click', () => showAll(more.getAttribute('aria-expanded') !== 'true'));
  showAll(false);

  function openProject(card) {
    const title = document.createElement('h2');
    title.id = 'dialog-title';
    title.textContent = card.querySelector('h3').textContent;
    const body = card.querySelector('.entry-body').cloneNode(true);
    if (!body.querySelector('.project-description')) {
      const summary = document.createElement('p');
      summary.textContent = card.querySelector('.description').textContent;
      body.prepend(summary);
    }
    body.hidden = false;
    body.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
    content.replaceChildren(card.querySelector('.project-icon').cloneNode(true), title, body);
    dialog.showModal();
    dialog.scrollTop = 0;
  }
  cards.forEach(card => {
    const title = card.querySelector('h3');
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.append(...title.childNodes);
    title.append(trigger);
    card.querySelector('.entry-body').hidden = true;
    trigger.addEventListener('click', () => openProject(card));
  });
  document.getElementById('close-project').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });

  const tabs = [...document.querySelectorAll('.stack-tab')];
  function selectTab(active) {
    tabs.forEach(tab => {
      const selected = tab === active;
      tab.tabIndex = selected ? 0 : -1;
      tab.setAttribute('aria-selected', String(selected));
      document.getElementById(tab.getAttribute('aria-controls')).hidden = !selected;
    });
  }
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => selectTab(tab));
    tab.addEventListener('keydown', event => {
      let next;
      switch (event.key) {
        case 'ArrowRight': next = (index + 1) % tabs.length; break;
        case 'ArrowLeft': next = (index + tabs.length - 1) % tabs.length; break;
        case 'Home': next = 0; break;
        case 'End': next = tabs.length - 1; break;
        default: return;
      }
      event.preventDefault();
      selectTab(tabs[next]);
      tabs[next].focus();
    });
  });
  selectTab(tabs[0]);

  // Keep incoming project links and individual skill panels addressable.
  function followFragment() {
    const target = document.getElementById(location.hash.slice(1));
    if (!target) return;
    const card = target.closest('.project-entry');
    const panel = target.closest('.stack-output');
    if (card) {
      if (card.hidden) showAll(true);
      card.scrollIntoView({ block: 'center', behavior: 'instant' });
      card.querySelector('button').focus({ preventScroll: true });
      openProject(card);
    } else if (panel) {
      selectTab(document.getElementById(panel.getAttribute('aria-labelledby')));
      document.getElementById('stack').scrollIntoView();
    }
  }
  window.addEventListener('hashchange', followFragment);
  followFragment();

  // Open related projects in place, so closing returns to the selected skill.
  document.querySelectorAll('.related a').forEach(link => {
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      openProject(document.querySelector(link.hash));
    });
  });

  const email = document.querySelector('.email-link');
  const copyButton = document.getElementById('copy-email');
  const copyStatus = document.getElementById('copy-status');
  let copyTimer;
  copyButton.addEventListener('click', async () => {
    clearTimeout(copyTimer);
    try {
      await navigator.clipboard.writeText(email.textContent.trim());
      copyStatus.textContent = '이메일 주소를 복사했습니다.';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(email);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      copyStatus.textContent = '이메일 주소를 선택했습니다. 복사해 주세요.';
    }
    copyTimer = setTimeout(() => { copyStatus.textContent = ''; }, 4000);
  });
})();
