(function () {
  const filters = document.querySelector('.project-filters');
  if (filters) {
    const entries = document.querySelectorAll('.project-entry');
    function filter(topic) {
      filters.querySelectorAll('button').forEach(button => {
        button.setAttribute('aria-pressed', String(button.dataset.filter === topic));
      });
      entries.forEach(entry => {
        entry.hidden = topic !== 'all' && entry.dataset.category !== topic;
      });
    }
    filters.hidden = false;
    document.querySelector('.catalog-link').addEventListener('click', () => filter('all'));
    filters.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      filter(button.dataset.filter);
      if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    });
    window.addEventListener('hashchange', () => {
      const target = document.getElementById(location.hash.slice(1));
      if (target && target.hidden && target.matches('.project-entry')) {
        filter('all');
        target.scrollIntoView();
      }
    });
  }

  // Screenshots remain ordinary image links in browsers without dialog support.
  const viewer = document.getElementById('project-viewer');
  if (!viewer || !viewer.showModal) return;
  const screens = Array.from(document.querySelectorAll('.project-screen'));
  let active;
  function show(link) {
    active = link;
    viewer.querySelector('img').src = link.href;
    viewer.querySelector('a').href = link.href;
    viewer.querySelector('strong').textContent = link.querySelector('.project-caption').innerText;
    const slides = visible();
    const single = slides.length < 2;
    const count = viewer.querySelector('.viewer-count');
    count.hidden = single;
    count.textContent = (slides.indexOf(link) + 1) + ' / ' + slides.length;
    viewer.querySelectorAll('[data-step]').forEach(button => { button.hidden = single; });
    if (!viewer.open) viewer.showModal();
  }
  function visible() {
    const scope = '#project-preview, .project-gallery--screens';
    const group = active.closest(scope);
    return screens.filter(link => link.closest(scope) === group && !link.closest('[hidden]'));
  }
  function step(delta) {
    const slides = visible();
    show(slides[(slides.indexOf(active) + delta + slides.length) % slides.length]);
  }
  screens.forEach(link => link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    show(link);
  }));
  viewer.addEventListener('click', event => {
    if (event.target === viewer || event.target.closest('[data-close]')) viewer.close();
    const arrow = event.target.closest('[data-step]');
    if (arrow) step(Number(arrow.dataset.step));
  });
  // Allow a horizontal swipe, leaving pinch zoom and vertical scrolling alone.
  let start;
  const image = viewer.querySelector('img');
  image.addEventListener('touchstart', event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  image.addEventListener('touchend', event => {
    if (!start || window.visualViewport?.scale > 1) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - start.clientX;
    const dy = end.clientY - start.clientY;
    start = null;
    if (Math.abs(dx) > Math.max(45, 2 * Math.abs(dy))) step(dx < 0 ? 1 : -1);
  }, { passive: true });
  viewer.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight') step(1);
    if (event.key === 'ArrowLeft') step(-1);
  });
})();
