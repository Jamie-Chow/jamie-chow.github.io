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
    const single = visible().length < 2;
    viewer.querySelectorAll('[data-step]').forEach(button => { button.hidden = single; });
    if (!viewer.open) viewer.showModal();
  }
  function visible() {
    return screens.filter(link => !link.closest('[hidden]'));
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
  viewer.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight') step(1);
    if (event.key === 'ArrowLeft') step(-1);
  });
})();
