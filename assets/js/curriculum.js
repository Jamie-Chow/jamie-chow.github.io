(function () {
  const search = document.getElementById('course-query');
  const groups = Array.from(document.querySelectorAll('.course-group'));
  const unlock = document.getElementById('r06-done');
  const gated = document.querySelector('[data-code="R07"] .course-title');
  const count = document.getElementById('course-count');
  let previous;

  function filter() {
    const query = search.value.trim().toLowerCase();
    const codeOnly = /^(?:[beaspir]|ing)$/.test(query);
    if (query && !previous) previous = groups.map(group => group.open);
    let total = 0;
    groups.forEach((group, index) => {
      let matched = 0;
      const moduleCode = group.querySelector('summary b').textContent.toLowerCase();
      group.querySelectorAll('.course').forEach(row => {
        const title = row.querySelector('.course-title');
        const code = row.dataset.code.toLowerCase();
        const show = codeOnly ? moduleCode === query :
          code.includes(query) || (!title.hidden && title.textContent.toLowerCase().includes(query));
        row.hidden = !show;
        if (show) matched++;
      });
      group.querySelector('.group-count').textContent = matched;
      group.hidden = matched === 0;
      if (query) group.open = matched > 0;
      else if (previous) group.open = previous[index];
      total += matched;
    });
    if (!query) previous = null;
    count.textContent = total;
    document.querySelector('.no-courses').hidden = total !== 0;
  }

  function updatePrerequisite() {
    gated.hidden = !unlock.checked;
    document.querySelector('.course-locked').hidden = unlock.checked;
    filter();
  }
  unlock.closest('label').hidden = false;
  document.querySelector('.course-search').hidden = false;
  unlock.addEventListener('change', updatePrerequisite);
  search.addEventListener('input', filter);
  updatePrerequisite();
})();
