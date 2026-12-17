---
permalink: /
title: ""
excerpt: ""
author_profile: true
redirect_from:
  - /about/
  - /about.html
---

{% assign a = site.data.about %}

<!-- ============================== HERO ============================== -->
<section class="hero" id="about">
  <canvas id="hero-network" aria-hidden="true"></canvas>
  <div class="hero__inner">
    <div class="hero__text">
    <div class="hero__kicker">{{ a.hero.focus }}</div>
    <h1 class="hero__name">
      <span lang="zh-CN">{{ a.hero.name_zh }}</span>
      <span class="hero__names">
        <span class="hero__alias">
          <small><span data-lang-block="zh">汉语拼音</span><span data-lang-block="en">Pinyin</span></small>
          <span lang="zh-Latn">{{ a.hero.name_pinyin }}</span>
        </span>
        <span class="hero__alias">
          <small><span data-lang-block="zh">英文名</span><span data-lang-block="en">English name</span></small>
          <span lang="en">{{ a.hero.name_en }}</span>
        </span>
      </span>
    </h1>
    <p class="hero__subtitle">
      <span class="i18n" data-lang-block="en">{{ a.hero.subtitle_en }}</span>
      <span class="i18n" data-lang-block="zh">{{ a.hero.subtitle_zh }}</span>
    </p>
    </div>
    <div class="hero__avatar">
      <img src="{{ site.author.avatar | relative_url }}" alt="{{ site.author.name }}">
    </div>
  </div>
</section>

<!-- ============================== ABOUT ============================== -->
<section class="section">
  <h2 class="section__title"><span class="i18n" data-lang-block="en">About Me</span><span class="i18n" data-lang-block="zh">个人简介</span></h2>
  {% for p in a.about.paragraphs %}
    {% include bi.html en=p.en zh=p.zh %}
  {% endfor %}
</section>

{% include project-preview.html %}

<!-- ======================= RESEARCH PHILOSOPHY ======================= -->
<section class="section philosophy">
  <h2 class="section__title"><span class="i18n" data-lang-block="en">Research Philosophy</span><span class="i18n" data-lang-block="zh">研究理念</span></h2>
  <p class="section__lede">
    <span class="i18n" data-lang-block="en">Starting with fundamental questions, I connect theory and evidence to understand economics and finance.</span>
    <span class="i18n" data-lang-block="zh">从基本问题出发，结合理论与证据，理解经济与金融。</span>
  </p>
  <div class="philosophy__grid">
    {% for card in a.philosophy.cards %}
    <div class="philosophy__card">
      <h3>
        <span class="i18n" data-lang-block="en">{{ card.title_en }}</span>
        <span class="i18n" data-lang-block="zh">{{ card.title_zh }}</span>
      </h3>
      {% include bi.html en=card.en zh=card.zh %}
    </div>
    {% endfor %}
  </div>
  <blockquote class="philosophy__quote">
    <div class="i18n" data-lang-block="zh">
      <p>{{ a.philosophy.quote.zh_text }}</p>
      <cite>{{ a.philosophy.quote.zh_source }}</cite>
    </div>
    <div class="i18n" data-lang-block="en">
      <p>{{ a.philosophy.quote.en_text }}</p>
      <cite>{{ a.philosophy.quote.en_source }}</cite>
    </div>
  </blockquote>
</section>

<!-- ============================ EDUCATION =========================== -->
<section class="section">
  <h2 class="section__title"><span class="i18n" data-lang-block="en">Education</span><span class="i18n" data-lang-block="zh">教育经历</span></h2>
  <ul class="edu-list">
    {% for e in a.education %}
    <li class="edu-list__item">
      <span class="edu-list__period">
        <span class="i18n" data-lang-block="en">{{ e.period }}</span>
        <span class="i18n" data-lang-block="zh">{{ e.period_zh }}</span>
      </span>
      <div>{% include bi.html en=e.en zh=e.zh %}</div>
    </li>
    {% endfor %}
  </ul>
</section>

<section class="section" id="personal-projects">
  <h2 class="section__title"><span data-lang-block="en">Personal Projects</span><span data-lang-block="zh">个人项目</span></h2>
  {% assign catalog = site.data.projects %}
  {% for category in catalog.categories %}
    {% assign group = catalog.items | where: 'category', category.id %}
    <div class="personal-group">
      <h3><span data-lang-block="zh">{{ category.zh }}</span><span data-lang-block="en">{{ category.en | escape }}</span></h3>
      <div class="personal-index">
        {% for project in group %}
          <article>
            <h4><a target="_self" href="{{ '/projects/' | relative_url }}#{{ project.id }}"><span data-lang-block="zh">{{ project.zh }}</span><span data-lang-block="en">{{ project.en | escape }}</span> <span aria-hidden="true">↗</span></a></h4>
            <p><span data-lang-block="zh">{{ project.home_zh | default: project.summary_zh | escape }}</span><span data-lang-block="en">{{ project.home_en | default: project.summary_en | escape }}</span></p>
            {% if project.link %}
              <a class="personal-link" href="{{ project.link | relative_url }}" target="_self"><span data-lang-block="zh">{{ project.link_zh }}</span><span data-lang-block="en">{{ project.link_en }}</span> →</a>
            {% endif %}
          </article>
        {% endfor %}
      </div>
    </div>
  {% endfor %}
</section>

<section class="section" id="interests">
  <h2 class="section__title"><span data-lang-block="en">Interests</span><span data-lang-block="zh">兴趣</span></h2>
  {% include interests.html items=a.hobbies %}
</section>

{% include footprint-teaser.html %}

<!-- ============================== CONTACT ============================== -->
{% assign c = site.data.contact %}
<section class="section contact-section" id="contact">
  <h2 class="section__title"><span class="i18n" data-lang-block="en">Contact</span><span class="i18n" data-lang-block="zh">联系方式</span></h2>
  <div class="section__lede">{% include bi.html en=c.intro.en zh=c.intro.zh %}</div>

  <div class="contact-grid">
    <div class="contact-card">
      <h3>Email</h3>
      <p><a href="mailto:{{ site.author.email }}">{{ site.author.email }}</a></p>
    </div>

    {% for loc in c.locations %}
    <div class="contact-card">
      <h3>
        <span class="i18n" data-lang-block="en">{{ loc.label_en }}</span>
        <span class="i18n" data-lang-block="zh">{{ loc.label_zh }}</span>
      </h3>
      <p>
        <span class="i18n" data-lang-block="en">{{ loc.value_en }}</span>
        <span class="i18n" data-lang-block="zh">{{ loc.value_zh }}</span>
      </p>
    </div>
    {% endfor %}
  </div>

  <div class="contact-social-hint">{% include bi.html en=c.social_hint.en zh=c.social_hint.zh %}</div>
  <div class="hero__actions hero__actions--center">
    <a class="hero__btn" href="{{ site.author.googlescholar }}"><i class="fas fa-graduation-cap"></i> Google Scholar</a>
    <a class="hero__btn" href="mailto:{{ site.author.email }}"><i class="fas fa-envelope"></i> Email</a>
    <a class="hero__btn" href="https://github.com/{{ site.author.github }}"><i class="fab fa-github"></i> GitHub</a>
    <a class="hero__btn" href="{{ site.author.orcid }}"><i class="ai ai-orcid"></i> ORCID</a>
    <a class="hero__btn" href="https://x.com/CycleE9"><i class="fab fa-x-twitter"></i> X / Twitter</a>
  </div>
</section>
