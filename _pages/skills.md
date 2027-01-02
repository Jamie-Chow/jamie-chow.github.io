---
permalink: /skills/
title: "Research Experience · 研究实践与经历"
excerpt: ""
author_profile: true
---

{% assign s = site.data.skills %}

{% for group in s.experience %}
<section class="section" id="{{ group.id }}">
  <h2 class="section__title"><span data-lang-block="en">{{ group.en }}</span><span data-lang-block="zh">{{ group.zh }}</span></h2>
  <ul class="experience-list">
    {% for entry in group.entries %}
      <li>{% include bi.html en=entry.en zh=entry.zh %}</li>
    {% endfor %}
  </ul>
</section>
{% endfor %}

<section class="section" id="conferences">
  <h2 class="section__title"><span data-lang-block="en">Conferences &amp; Training</span><span data-lang-block="zh">参加会议与培训</span></h2>
  <ul class="edu-list">
    {% for event in s.conferences %}
    <li class="edu-list__item">
      <time class="edu-list__period" datetime="{{ event.year }}">{{ event.year }}</time>
      <div>
        <strong><span data-lang-block="zh">{{ event.zh }}</span><span data-lang-block="en">{{ event.en }}</span></strong>
        <div class="conference-host">
          <span data-lang-block="zh">{{ event.host_zh }}</span><span data-lang-block="en">{{ event.host_en }}</span>
        </div>
      </div>
    </li>
    {% endfor %}
  </ul>
</section>

<section class="section" id="methods">
  <h2 class="section__title"><span class="i18n" data-lang-block="en">Skills & Methods</span><span class="i18n" data-lang-block="zh">技能与方法</span></h2>
  <div class="section__lede">{% include bi.html en=s.intro.en zh=s.intro.zh %}</div>

  <div class="skills-grid">
    {% for g in s.groups %}
    <div class="skills-card">
      <h3>
        <span class="i18n" data-lang-block="en">{{ g.name_en }}</span>
        <span class="i18n" data-lang-block="zh">{{ g.name_zh }}</span>
      </h3>
      <ul>
        {% for it in g.items %}
        <li>{% include bi.html en=it.en zh=it.zh %}</li>
        {% endfor %}
      </ul>
    </div>
    {% endfor %}
  </div>
</section>

<section class="section">
  <h3 class="section__subtitle">
    <span class="i18n" data-lang-block="en">{{ s.certifications.title_en }}</span>
    <span class="i18n" data-lang-block="zh">{{ s.certifications.title_zh }}</span>
  </h3>
  <ul class="edu-list">
    {% for c in s.certifications.items %}
    <li class="edu-list__item">
      <span class="edu-list__period">{{ c.period }}</span>
      <div>{% include bi.html en=c.en zh=c.zh %}</div>
    </li>
    {% endfor %}
  </ul>
</section>
