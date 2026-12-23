const app = document.getElementById('app');
const header = document.getElementById('header');
const lightbox = document.getElementById('lightbox');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let data, homeScroll = 0, current = null, pendingSection = null, observer, ticking = false;

const esc = (s = '') => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const src = p => esc(String(p).replace(/^\//, ''));
const isVideo = p => /\.(mp4|webm|mov|m4v|ogv)$/i.test(p);
const safeUrl = u => /^(https?:|mailto:)/i.test(u || '') ? esc(u) : '';
const media = (path, alt = '', eager = false, sound = false) => !path ? '' : isVideo(path)
  ? `<video src="${src(path)}" ${sound ? 'controls' : 'muted loop'} playsinline preload="metadata" aria-label="${esc(alt)}"></video>`
  : `<img src="${src(path)}" alt="${esc(alt)}" loading="${eager ? 'eager' : 'lazy'}" decoding="async">`;
// YouTube / Vimeo link -> player URL
const embed = url => {
  const yt = String(url || '').match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|embed\/))([\w-]{11})/);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`;
  const vm = String(url || '').match(/vimeo\.com\/(?:video\/)?(\d+)(?:\/(\w+))?/);
  return vm ? `https://player.vimeo.com/video/${vm[1]}${vm[2] ? '?h=' + vm[2] : ''}` : '';
};
const projects = () => (data.projects || []).filter(p => p.visible !== false);
const arrow = '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M13 7H1.5M7 1.5 1.5 7 7 12.5"/></svg>';

function renderHeader(project) {
  const { site } = data;
  const name = `<a class="name" href="#/" data-section="top">${esc(site.name)}</a>`;
  if (project) {
    const list = projects(), i = list.indexOf(project), n = list.length;
    const prev = list[(i - 1 + n) % n], next = list[(i + 1) % n];
    header.innerHTML = name + (n > 1 ? `<nav class="pager" aria-label="Projects">
      <a class="prev" href="#/work/${esc(prev.slug)}" aria-label="Previous: ${esc(prev.title)}">${arrow}<span>Previous</span></a>
      <a class="next" href="#/work/${esc(next.slug)}" aria-label="Next: ${esc(next.title)}"><span>Next</span>${arrow}</a></nav>` : '');
    return;
  }
  header.innerHTML = `${name}<p class="bio muted">${esc(site.bio)}</p>
    <nav class="nav" aria-label="Sections"><span class="dot" aria-hidden="true"></span><ul>
      ${['work','playground','about'].map(s => `<li><a href="#/" data-section="${s}">${s[0].toUpperCase() + s.slice(1)}</a></li>`).join('')}
    </ul></nav>
    <button type="button" class="email" data-copy="${esc(site.email)}" title="Copy email"><span class="link">${esc(site.email)}</span></button>`;
}

const entries = list => `<div class="stack">${(list || []).map(e => `<div><p>${esc(e.title)}</p><p class="pre muted">${esc(e.detail)}</p></div>`).join('')}</div>`;
const row = (label, body) => `<div class="row reveal"><h3>${label}</h3><div>${body}</div></div>`;

function home() {
  const a = data.about;
  return `
  <section class="section" id="work"><h2>Selected Works</h2><div class="works">
    ${projects().map((p, i) => `<a class="work reveal" style="--d:${(i % 2) * 80}ms" href="#/work/${esc(p.slug)}" data-slug="${esc(p.slug)}">
      <div class="media" style="background:${esc(p.color || '')}">${media(p.cover, p.title, i < 2)}</div><span>${esc(p.title)}</span></a>`).join('')}
  </div></section>
  <section class="section" id="playground" aria-label="Playground"><h2 class="blank" aria-hidden="true">&nbsp;</h2><div class="playground">
    ${(data.playground || []).map((g, i) => {
      const fit = g.original && g.media;
      const style = `style="${fit ? '' : `aspect-ratio:362/${Number(g.height) || 362};`}--d:${(i % 4) * 70}ms"`;
      const cls = `media reveal${fit ? ' natural' : ''}`;
      return g.media
        ? `<button type="button" class="${cls}" ${style} data-zoom="${src(g.media)}" data-alt="${esc(g.alt)}" aria-label="Open ${esc(g.alt || 'experiment ' + (i + 1))}">${media(g.media, g.alt)}</button>`
        : `<div class="${cls}" ${style}></div>`;
    }).join('')}
  </div></section>
  <section class="section" id="about"><div class="rows">
    <div class="row reveal"><h2>3x4</h2><div class="media portrait">${media(a.portrait, 'Portrait of ' + data.site.name)}</div></div>
    ${row('Who I am', `<p class="pre who">${esc(a.who)}</p>`)}
    ${row('Recognition', entries(a.recognition))}
    ${row('Experience', entries(a.experience))}
    ${row('Education', entries(a.education))}
    ${row('Links', `<div class="links">${(a.links || []).map(l => safeUrl(l.url)
        ? `<a class="link" href="${safeUrl(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>` : `<span>${esc(l.label)}</span>`).join('')}
      <a class="link" href="mailto:${esc(data.site.email)}">${esc(data.site.email)}</a></div>`)}
  </div></section>`;
}

function casePage(p) {
  const block = (b, i) => {
    const natural = b.ratio === 'auto';
    const [w, h] = String(b.ratio || '16:9').split(':').map(Number);
    const item = (m, hero) => {
      const player = embed(!m && b.layout === 'full' ? b.link : '');
      const fit = natural && m && !player;
      const style = `style="${fit ? '' : `aspect-ratio:${w || 16}/${h || 9};`}background:${esc(p.color || '')}"`;
      const inside = player
        ? `<iframe src="${esc(player)}" title="${esc(b.alt || p.title)}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen loading="lazy"></iframe>`
        : media(m, b.alt || p.title, hero, b.sound);
      return `<div class="media${fit ? ' natural' : ''}${hero ? ' hero' : ' reveal'}" ${style}>${inside}</div>`;
    };
    if (b.layout === 'pair') return `<div class="pair">${item(b.media)}${item(b.media2)}</div>`;
    if (b.layout === 'trio') return `<div class="trio">${item(b.media)}${item(b.media2)}${item(b.media3)}</div>`;
    // An empty first block reuses the case cover (or the home cover), so a case is never blank.
    return item(b.media || (i === 0 && !b.link ? p.caseCover || p.cover : ''), i === 0);
  };
  const blocks = [...(p.blocks || [])];
  // A case cover gets its own block unless the first block is an empty one waiting for it.
  const first = blocks[0];
  if (p.caseCover && !(first && first.layout === 'full' && !first.media && !first.link)) blocks.unshift({ layout: 'full', ratio: '16:9' });
  const rec = p.recognition?.length ? `<div class="row"><h2>Recognition</h2>${entries(p.recognition)}</div>` : '';
  const foot = [['My role', p.role], ['Team', p.team]].filter(x => x[1])
    .map(([l, t]) => `<div class="row reveal"><h2>${l}</h2><p class="pre narrow">${esc(t)}</p></div>`).join('');
  return `<article class="case">
    <div class="rows">
      <div class="row"><div><h1>${esc(p.title)}</h1><p class="muted">${esc(p.client)}</p></div><p class="pre narrow">${esc(p.description)}</p></div>
      ${rec}
    </div>
    <div class="blocks">${blocks.map(block).join('')}</div>
    ${foot ? `<div class="rows">${foot}</div>` : ''}
  </article>`;
}

function hydrate() {
  observer?.disconnect();
  observer = new IntersectionObserver(list => list.forEach(e => {
    const v = e.target.querySelector('video');
    if (e.isIntersecting) { e.target.classList.add('in'); if (v && !v.controls && !reduced.matches) v.play().catch(() => {}); }
    else v?.pause();
  }), { rootMargin: '0px 0px -5% 0px' });
  app.querySelectorAll('.reveal, .hero').forEach(el => observer.observe(el));
  app.querySelectorAll('img').forEach(img => {
    const done = () => img.classList.add('loaded');
    img.complete ? done() : img.addEventListener('load', done, { once: true });
    img.addEventListener('error', () => img.remove(), { once: true });
  });
}

const sectionTop = id => id === 'top' || id === 'work' ? 0 : document.getElementById(id).getBoundingClientRect().top + scrollY - 40;
function goTo(id, smooth = true) {
  scrollTo({ top: sectionTop(id), behavior: smooth && !reduced.matches ? 'smooth' : 'instant' });
}

function spy() {
  ticking = false;
  header.classList.toggle('compact', scrollY > 100);
  const menu = header.querySelector('.nav, .pager');
  if (menu) header.style.setProperty('--shift', `${header.clientWidth - menu.offsetLeft - menu.offsetWidth}px`);
  const links = [...header.querySelectorAll('.nav a')];
  if (!links.length) return;
  let index = 0;
  links.forEach((a, i) => { if (document.getElementById(a.dataset.section).getBoundingClientRect().top < innerHeight * .45) index = i; });
  if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2) index = links.length - 1;
  links.forEach((a, i) => i === index ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  header.querySelector('.dot').style.transform = `translateY(${index * 15}px)`;
}

function route() {
  const slug = location.hash.match(/^#\/work\/(.+)$/)?.[1];
  const project = slug && projects().find(p => p.slug === decodeURIComponent(slug));
  const from = current;
  if (from === '') homeScroll = scrollY;
  current = project ? project.slug : '';
  if (lightbox.open) lightbox.close();

  // The cover that was clicked (or that we return to) morphs into the case hero.
  const name = el => el && (el.style.viewTransitionName = 'hero');
  const card = s => app.querySelector(`.work[data-slug="${CSS.escape(s)}"] .media`);
  if (from === '' && current) name(card(current));

  const update = () => {
    renderHeader(project);
    app.innerHTML = project ? casePage(project) : home();
    document.title = project ? `${project.title} — ${data.site.name}` : data.site.name;
    hydrate();
    requestAnimationFrame(spy);
    if (project) { name(app.querySelector('.hero')); scrollTo({ top: 0, behavior: 'instant' }); }
    else {
      if (pendingSection) goTo(pendingSection, false);
      else scrollTo({ top: homeScroll, behavior: 'instant' });
      pendingSection = null;
      if (from) { const c = card(from); name(c); c?.closest('.reveal').classList.add('in'); }
      spy();
    }
    if (from !== null) app.focus({ preventScroll: true });
  };
  if (from !== null && document.startViewTransition && !reduced.matches) {
    document.startViewTransition(update).finished.finally(() =>
      app.querySelectorAll('[style*="view-transition-name"]').forEach(el => el.style.viewTransitionName = ''));
  } else update();
}

document.addEventListener('click', async e => {
  const section = e.target.closest('[data-section]');
  if (section) {
    e.preventDefault();
    if (current === '') goTo(section.dataset.section);
    else { pendingSection = section.dataset.section; location.hash = '#/'; }
  }
  const copy = e.target.closest('[data-copy]');
  if (copy) {
    try {
      await navigator.clipboard.writeText(copy.dataset.copy);
      copy.style.width = `${copy.getBoundingClientRect().width}px`; // keeps the header from shifting
      const label = copy.querySelector('span');
      label.textContent = 'Email copied';
      setTimeout(() => label.textContent = copy.dataset.copy, 1600);
    } catch { location.href = `mailto:${copy.dataset.copy}`; }
  }
  const zoom = e.target.closest('[data-zoom]');
  if (zoom) {
    const path = zoom.dataset.zoom;
    lightbox.querySelector('div').innerHTML = isVideo(path)
      ? `<video src="${esc(path)}" controls autoplay loop playsinline></video>` : `<img src="${esc(path)}" alt="${esc(zoom.dataset.alt)}">`;
    lightbox.showModal();
  }
});
lightbox.addEventListener('click', e => { if (!e.target.matches('img,video')) lightbox.close(); });
lightbox.addEventListener('close', () => lightbox.querySelector('video')?.pause());
addEventListener('keydown', e => {
  if (!current || e.altKey || e.metaKey || e.ctrlKey || e.target.matches('video,input,textarea')) return;
  const sel = e.key === 'ArrowLeft' ? '.prev' : e.key === 'ArrowRight' ? '.next' : e.key === 'Escape' ? '[data-section="top"]' : null;
  if (sel) header.querySelector(sel)?.click();
});
addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(spy); } }, { passive: true });
addEventListener('resize', spy);

history.scrollRestoration = 'manual';
fetch('content/site.json', { cache: 'no-cache' })
  .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then(json => {
    data = json;
    document.querySelector('meta[name=description]').content = data.site.seoDescription || '';
    route();
    addEventListener('hashchange', route);
  })
  .catch(err => { console.error(err); app.textContent = 'Content could not be loaded. Please reload the page.'; });
