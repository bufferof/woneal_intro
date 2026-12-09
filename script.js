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

  const contents = document.getElementById('nav-links');
  const header = contents.closest('header');
  const links = [...contents.querySelectorAll('a')];
  const sections = links.map(link => document.getElementById(link.hash.slice(1)));
  const mobile = matchMedia('(max-width: 52em)');
  let current;

  function positionMenuMarker() {
    const activeLink = contents.querySelector('[aria-current]');
    if (!activeLink) return;
    contents.style.setProperty('--marker-x', activeLink.offsetLeft + 'px');
    contents.style.setProperty('--marker-y', (activeLink.offsetTop + activeLink.offsetHeight / 2) + 'px');
    contents.style.setProperty('--marker-width', activeLink.offsetWidth + 'px');
  }

  function measureHeader() {
    const height = mobile.matches ? header.getBoundingClientRect().height : 0;
    root.style.setProperty('--header-height', height + 'px');
    positionMenuMarker();
  }

  function showSection(section, focus = false) {
    if (current === section) return;
    const moveFocus = focus || current?.contains(document.activeElement);
    current = section;
    sections.forEach((item, index) => {
      item.hidden = item !== current;
      if (item === current) links[index].setAttribute('aria-current', 'location');
      else links[index].removeAttribute('aria-current');
    });
    positionMenuMarker();
    if (moveFocus) section.querySelector('h1, h2').focus({ preventScroll: true });
  }

  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(measureHeader);
    observer.observe(header);
    links.forEach(link => observer.observe(link));
  }
  window.addEventListener('resize', measureHeader);

  const tabList = document.querySelector('.stack-tabs');
  const tabs = [...tabList.querySelectorAll('.stack-tab')];
  const verticalTabs = matchMedia('(min-width: 64em)');
  function setTabOrientation() {
    tabList.setAttribute('aria-orientation', verticalTabs.matches ? 'vertical' : 'horizontal');
  }
  verticalTabs.addEventListener('change', setTabOrientation);
  setTabOrientation();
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
        case 'ArrowDown':
          if (!verticalTabs.matches) return;
          next = (index + 1) % tabs.length;
          break;
        case 'ArrowUp':
          if (!verticalTabs.matches) return;
          next = (index + tabs.length - 1) % tabs.length;
          break;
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
  root.classList.add('tabs-ready');

  function revealTarget(target) {
    const section = target?.closest('main > section') || (target?.id === 'main' && current) || sections[0];
    showSection(section);
    const panel = target?.closest('.stack-output');
    if (panel) selectTab(document.getElementById(panel.getAttribute('aria-labelledby')));
    const project = target?.closest('.project-entry');
    const note = project?.querySelector('.project-note, .archive-entry');
    if (note) note.open = true;
    for (let ancestor = target?.closest('details'); ancestor; ancestor = ancestor.parentElement?.closest('details')) {
      ancestor.open = true;
    }
  }

  function followFragment() {
    const target = document.getElementById(location.hash.slice(1));
    revealTarget(target);
    if (target) target.scrollIntoView({ block: 'start' });
    else window.scrollTo(0, 0);
  }
  // Reveal the destination before the browser handles the link and its history.
  document.addEventListener('click', event => {
    const link = event.target.closest?.('a[href^="#"]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = document.getElementById(link.hash.slice(1));
    if (target) revealTarget(target);
  });
  window.addEventListener('hashchange', followFragment);

  function atEdge(direction) {
    return direction < 0 ? scrollY <= 1 : scrollY + root.clientHeight >= root.scrollHeight - 1;
  }
  function adjacent(direction) {
    return sections[sections.indexOf(current) + direction];
  }
  function turnTo(section, direction, focus = false) {
    showSection(section, focus);
    // Enter a long section at the edge the reader came from.
    window.scrollTo(0, direction < 0 ? root.scrollHeight : 0);
    history.replaceState(history.state, '', '#' + section.id);
  }
  function scrollingMenu(target) {
    return target instanceof Element && header.contains(target) && header.scrollHeight > header.clientHeight + 1;
  }

  // One wheel burst can turn one page. A burst started within long content
  // stays in that content, including its momentum after reaching the edge.
  let lastWheel = -Infinity;
  let wheelDirection = 0;
  let wheelDistance = 0;
  let wheelTarget;
  let wheelClaimed = false;
  window.addEventListener('wheel', event => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || scrollingMenu(event.target) || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
    const direction = Math.sign(event.deltaY);
    if (direction !== wheelDirection || event.timeStamp - lastWheel > 180) {
      wheelDirection = direction;
      wheelDistance = 0;
      wheelTarget = atEdge(direction) && adjacent(direction);
      wheelClaimed = Boolean(wheelTarget);
    }
    lastWheel = event.timeStamp;
    if (!wheelClaimed) return;
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? root.clientHeight : 1;
    wheelDistance += Math.abs(event.deltaY) * unit;
    if (wheelTarget && wheelDistance >= 28) {
      if (wheelTarget === adjacent(direction)) turnTo(wheelTarget, direction);
      wheelTarget = null;
    }
  }, { passive: false });

  let touchStart;
  window.addEventListener('touchstart', event => {
    touchStart = null;
    if (event.touches.length !== 1 || window.visualViewport?.scale > 1.01 || scrollingMenu(event.target)) return;
    const point = event.touches[0];
    touchStart = { x: point.clientX, y: point.clientY, up: atEdge(-1), down: atEdge(1) };
  }, { passive: true });
  window.addEventListener('touchcancel', () => { touchStart = null; }, { passive: true });
  window.addEventListener('touchend', event => {
    const start = touchStart;
    touchStart = null;
    if (!start || event.touches.length) return;
    const point = event.changedTouches[0];
    const travel = start.y - point.clientY;
    if (Math.abs(travel) < 40 || Math.abs(travel) <= Math.abs(start.x - point.clientX)) return;
    const direction = Math.sign(travel);
    const next = adjacent(direction);
    if (next && (direction > 0 ? start.down : start.up)) turnTo(next, direction);
  }, { passive: true });

  window.addEventListener('keydown', event => {
    const control = event.target instanceof Element ? event.target : null;
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || control?.closest('input, textarea, select, [contenteditable="true"]')) return;
    const space = event.key === ' ';
    if (space && control?.closest('button, summary, a')) return;
    if ((!space && event.shiftKey) || scrollingMenu(control)) return;
    let direction;
    if (space) direction = event.shiftKey ? -1 : 1;
    else if (['PageDown', 'ArrowDown'].includes(event.key)) direction = 1;
    else if (['PageUp', 'ArrowUp'].includes(event.key)) direction = -1;
    else return;
    const next = adjacent(direction);
    if (!next || !atEdge(direction)) return;
    event.preventDefault();
    if (!event.repeat) turnTo(next, direction, true);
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
  root.classList.add('enhanced', 'section-navigation');
  measureHeader();
  followFragment();
})();
