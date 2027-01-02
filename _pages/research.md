---
permalink: /research/
title: "Research Agenda · 研究计划"
excerpt: ""
author_profile: true
---

{% assign r = site.data.research %}

<section class="section research-statement">
  <h2 class="section__title"><span data-lang-block="en">Research Agenda</span><span data-lang-block="zh">研究计划</span></h2>
  {% for paragraph in r.statement %}
    {% include bi.html en=paragraph.en zh=paragraph.zh %}
  {% endfor %}
</section>

<script>
  // Preserve links to sections that moved to the experience page.
  if (['#practice', '#internship', '#conferences'].includes(location.hash)) {
    location.replace('{{ "/skills/" | relative_url }}' + location.search + location.hash);
  }
</script>
