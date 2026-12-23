const app = document.getElementById('app');
const header = document.getElementById('header');
// Created if an older cached index.html doesn't have it yet.
const intro = document.getElementById('intro') || header.insertAdjacentElement('afterend', Object.assign(document.createElement('div'), { id: 'intro', className: 'intro' }));
const lightbox = document.getElementById('lightbox');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let data, homeScroll = 0, current = null, pendingSection = null, observer, loader, films, ahead, players, posters = {}, ticking = false;

const esc = (s = '') => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const src = p => esc(String(p).replace(/^\//, ''));
const isVideo = p => /\.(mp4|webm|mov|m4v|ogv)$/i.test(p);
const safeUrl = u => /^(https?:|mailto:)/i.test(u || '') ? esc(u) : '';
const media = (path, alt = '', eager = false, sound = false) => !path ? '' : isVideo(path)
  ? `<video src="${src(path)}" ${sound ? '' : 'muted loop'} controlslist="nodownload" disablepictureinpicture playsinline preload="none" aria-label="${esc(alt)}"></video>`
  : `<img src="${src(path)}" alt="${esc(alt)}" loading="${eager ? 'eager' : 'lazy'}" decoding="async">`;
// YouTube / Vimeo link -> player URL
const embed = url => {
  const yt = String(url || '').match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?v=|shorts\/|embed\/))([\w-]{11})/);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`;
  const vm = String(url || '').match(/vimeo\.com\/(?:video\/)?(\d+)(?:\/(\w+))?/);
  const hash = vm && (vm[2] || String(url).match(/[?&]h=(\w+)/)?.[1]);
  return vm ? `https://player.vimeo.com/video/${vm[1]}${hash ? '?h=' + hash : ''}` : '';
};
// YouTube / Vimeo player. "som": true keeps the player's buttons and sound; otherwise it plays
// muted, on a loop, without buttons, only while on screen (see hydrate).
function frame(player, title, sound, eager = false) {
  const yt = player.includes('youtube');
  // Vimeo videos with sound get the site's own controls instead of Vimeo's.
  // A still saved in assets/posters shows at once; the player fades in over it when it starts.
  const still = !yt && posters[player.match(/video\/(\d+)/)?.[1]];
  const poster = still ? `<img class="poster" src="${src(still)}" alt="" loading="${eager ? 'eager' : 'lazy'}"${eager ? ' fetchpriority="high"' : ''} decoding="async">` : '';
  if (sound && !yt) return ui(`<iframe src="${esc(player + (player.includes('?') ? '&' : '?'))}controls=0&amp;title=0&amp;byline=0&amp;portrait=0&amp;autopause=0&amp;dnt=1" title="${esc(title)}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen loading="lazy" tabindex="-1"></iframe>${poster}`);
  const auto = !sound && !reduced.matches;
  const query = !auto ? (yt ? '' : 'dnt=1') : yt
    ? `autoplay=1&mute=1&loop=1&playlist=${player.split('/').pop()}&controls=0&playsinline=1&enablejsapi=1`
    : 'autoplay=1&muted=1&loop=1&controls=0&autopause=0&playsinline=1&dnt=1';
  const url = esc(query ? player + (player.includes('?') ? '&' : '?') + query : player);
  return `<iframe ${auto ? `data-auto="${url}" tabindex="-1"` : `src="${url}" loading="lazy"`} title="${esc(title)}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>${auto ? poster : ''}`;
}
// YouTube players only understand messages.
const tell = (f, func, args = []) => f.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), new URL(f.src).origin);
const projects = () => data.projects;

const ui = inner => `<div class="player">${inner}<button type="button" class="player-hit" data-do="toggle" aria-label="Play or pause" tabindex="-1"></button>
  <div class="player-bar"><button type="button" data-do="toggle" class="player-play"><span>Play</span></button>
  <input type="range" min="0" max="1000" value="0" aria-label="Video position"><span class="player-time">0:00</span>
  <button type="button" data-do="mute">Mute</button><button type="button" data-do="full">Full screen</button></div></div>`;
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const VIMEO = 'https://player.vimeo.com';

// Vimeo's own library, fetched only when a page has a Vimeo video.
let sdk;
function vimeo(frameEl) {
  sdk ||= new Promise((ok, fail) => {
    const script = document.createElement('script');
    script.src = `${VIMEO}/api/player.js`;
    script.onload = () => ok(window.Vimeo.Player);
    script.onerror = () => { sdk = null; fail(); };
    document.head.append(script);
  });
  return frameEl.api ||= sdk.then(Player => {
    const player = new Player(frameEl);
    player.on('timeupdate', ({ seconds }) => seconds > .05 && frameEl.classList.add('live')); // lifts the still
    return player;
  });
}

// Silent loops: they start from the beginning when they reach the screen, and wait at 0 while away.
let solo = false; // true while one video fills the screen
const wanted = film => !solo && film.dataset.on === '1';
// In full screen the other videos stop, so they don't compete for the processor and the connection.
function focusOne(on) {
  if (solo === on) return;
  solo = on;
  app.querySelectorAll('iframe[data-auto], video[loop]').forEach(f => f.dataset.on === '1' && sync(f));
}
addEventListener('fullscreenchange', () => focusOne(!!document.fullscreenElement));
function sync(film) {
  const on = wanted(film);
  if (film.tagName === 'VIDEO') {
    if (on) film.play().catch(() => {});
    else { film.pause(); if (film.readyState) film.currentTime = 0; }
  } else if (!film.src) {
    return;
  } else if (film.src.includes('youtube')) {
    tell(film, on ? 'playVideo' : 'pauseVideo');
    if (!on) tell(film, 'seekTo', [0, true]);
  } else {
    if (on) setTimeout(() => film.dataset.on === '1' && film.classList.add('live'), 3000); // the still never stays
    // Reads data-on again after each wait, in case the video moved on or off screen meanwhile.
    vimeo(film).then(async player => {
      if (wanted(film)) return player.play();
      await player.pause();
      await player.setCurrentTime(0);
    }).catch(() => {});
  }
}
function restart(film) {
  if (film.tagName === 'VIDEO') { film.currentTime = 0; film.play().catch(() => {}); }
  else if (film.src?.includes('vimeo')) vimeo(film).then(p => p.setCurrentTime(0).then(() => p.play())).catch(() => {});
}

// Wires the controls of one video with sound.
function control(box) {
  const el = box.querySelector('iframe,video'), file = el.tagName === 'VIDEO';
  const range = box.querySelector('input'), label = box.querySelector('.player-play span');
  const mute = box.querySelector('[data-do="mute"]'), full = box.querySelector('[data-do="full"]');
  let playing = false, muted = false, time = 0, duration = 0;
  const paint = () => {
    const ratio = duration ? time / duration : 0;
    box.classList.toggle('playing', playing);
    label.textContent = playing ? 'Pause' : 'Play';
    mute.textContent = muted ? 'Unmute' : 'Mute';
    range.value = ratio * 1000;
    range.style.setProperty('--p', `${ratio * 100}%`);
    box.querySelector('.player-time').textContent = clock(time);
  };
  const state = value => { playing = value; paint(); };
  const progress = (seconds, total) => { time = seconds; duration = total || duration; paint(); };
  const api = () => vimeo(el);
  if (file) {
    el.addEventListener('play', () => state(true));
    el.addEventListener('pause', () => state(false));
    el.addEventListener('timeupdate', () => progress(el.currentTime, el.duration));
    el.addEventListener('loadedmetadata', () => progress(0, el.duration));
  } else {
    api().then(player => {
      player.on('play', () => state(true));
      player.on('pause', () => state(false));
      player.on('ended', () => state(false));
      player.on('timeupdate', d => progress(d.seconds, d.duration));
      player.getDuration().then(total => progress(time, total));
    }).catch(() => {});
  }
  const setMuted = value => {
    muted = value;
    file ? el.muted = value : api().then(p => p.setMuted(value)).catch(() => {});
    paint();
  };
  // If the browser refuses to start with sound, start muted; "Unmute" is one tap away.
  const start = () => file
    ? el.play().catch(() => { setMuted(true); el.play().catch(() => {}); })
    : api().then(p => p.play().catch(() => { setMuted(true); return p.play(); })).catch(() => {});
  box.pause = () => { if (playing) file ? el.pause() : api().then(p => p.pause()).catch(() => {}); };
  const maximize = on => {
    box.classList.toggle('maximized', on);
    focusOne(on);
    document.documentElement.classList.toggle('player-open', on);
    full.textContent = on ? 'Close' : 'Full screen';
  };
  const toggleFull = () => {
    if (!box.requestFullscreen) return maximize(!box.classList.contains('maximized'));
    document.fullscreenElement ? document.exitFullscreen() : box.requestFullscreen();
  };
  box.addEventListener('fullscreenchange', () => full.textContent = document.fullscreenElement === box ? 'Close' : 'Full screen');
  box.addEventListener('keydown', e => { if (e.key === 'Escape' && box.classList.contains('maximized')) { e.stopPropagation(); maximize(false); } });
  box.addEventListener('click', e => {
    const action = e.target.closest('[data-do]')?.dataset.do;
    if (action === 'toggle') {
      playing ? box.pause() : start();
      setTimeout(() => el.classList.add('live'), 1500);
    }
    if (action === 'mute') setMuted(!muted);
    if (action === 'full') toggleFull();
  });
  range.addEventListener('input', () => {
    time = range.value / 1000 * duration;
    file ? el.currentTime = time : api().then(p => p.setCurrentTime(time)).catch(() => {});
    paint();
  });
}

// projetos.json is edited by hand, so every field is optional and may have the wrong type.
const text = v => typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '';
const list = v => Array.isArray(v) ? v.filter(Boolean) : [];
const WIDTHS = { metade: 2, terco: 3 };
function normalize(raw) {
  const seen = new Set();
  return list(raw?.projetos).filter(p => typeof p === 'object' && p.visivel !== false).map((p, i) => {
    const title = text(p.titulo) || `Projeto ${i + 1}`;
    const base = (text(p.slug) || title).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'projeto';
    let slug = base, n = 2;
    while (seen.has(slug)) slug = `${base}-${n++}`;
    seen.add(slug);
    const midia = list(p.midia).map(m => typeof m === 'string' ? { url: m } : m);
    const file = midia.map(m => text(m.url)).find(u => u && !embed(u));
    return {
      title, slug, color: text(p.cor), client: text(p.cliente), description: text(p.descricao),
      cover: text(p.capa) || file || '', caseCover: text(p.capa_case), midia,
      recognition: list(p.premios).map(r => ({ title: text(r.titulo), detail: text(r.detalhe) })).filter(r => r.title || r.detail),
      role: text(p.papel), team: text(p.equipe),
      links: [['Ver projeto', safeUrl(text(p.link_projeto))], ['Repositório', safeUrl(text(p.link_repositorio))]].filter(l => l[1])
    };
  });
}
const arrow = '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M13 7H1.5M7 1.5 1.5 7 7 12.5"/></svg>';

function renderHeader(project) {
  const { site } = data;
  const name = `<a class="name" href="#/" data-section="top">${esc(site.name)}</a>`;
  intro.innerHTML = '';
  if (project) {
    const list = projects(), i = list.indexOf(project), n = list.length;
    const prev = list[(i - 1 + n) % n], next = list[(i + 1) % n];
    header.innerHTML = name + (n > 1 ? `<nav class="pager" aria-label="Projects">
      <a class="prev" href="#/work/${esc(prev.slug)}" aria-label="Previous: ${esc(prev.title)}">${arrow}<span>Previous</span></a>
      <a class="next" href="#/work/${esc(next.slug)}" aria-label="Next: ${esc(next.title)}"><span>Next</span>${arrow}</a></nav>` : '');
    return;
  }
  const nav = `<nav class="nav" aria-label="Sections"><span class="dot" aria-hidden="true"></span><ul>
      ${['work','playground','about'].map(s => `<li><a href="#/" data-section="${s}">${s[0].toUpperCase() + s.slice(1)}</a></li>`).join('')}
    </ul></nav>`;
  header.innerHTML = name + nav;
  // Bio and e-mail live outside the sticky header: they scroll away with the page instead of floating over images.
  // The hidden name and menu only keep them in the same columns.
  intro.innerHTML = `<span class="ghost" aria-hidden="true">${esc(site.name)}</span>
    <p class="bio muted">${esc(site.bio)}</p>
    <button type="button" class="email" data-copy="${esc(site.email)}" title="Copy email"><span class="link">${esc(site.email)}</span></button>
    <span class="ghost menu" aria-hidden="true">Playground</span>`;
}

const entries = list => `<div class="stack">${(list || []).map(e => `<div><p>${esc(e.title)}</p><p class="pre muted">${esc(e.detail)}</p></div>`).join('')}</div>`;
const row = (label, body) => `<div class="row reveal"><h3>${label}</h3><div>${body}</div></div>`;

// One Playground piece: image, GIF, video file or YouTube/Vimeo link. Every field is optional.
function piece(m, i) {
  const url = text(m.url), player = embed(url), alt = text(m.descricao);
  // Files keep their own proportion at the column width. "altura" only sizes empty slots.
  const [w, h] = String(m.proporcao || '').split(':').map(Number);
  const fixed = w && h ? `${w}/${h}` : '';
  const fit = url && !player && !fixed;
  const ratio = fixed || (player ? '16/9' : Number(m.altura) ? `362/${Number(m.altura)}` : '1');
  const style = `style="${fit ? '' : `aspect-ratio:${ratio};`}--d:${(i % 4) * 70}ms"`;
  const cls = `media reveal${fit ? ' natural' : ''}`;
  if (player) return `<div class="${cls}" ${style}>${frame(player, alt || 'Video', m.som === true)}</div>`;
  if (!url) return `<div class="${cls}" ${style}></div>`;
  return `<button type="button" class="${cls}" ${style} data-zoom="${src(url)}" data-alt="${esc(alt)}"${m.som === true ? ' data-sound' : ''} aria-label="Open ${esc(alt || 'experiment ' + (i + 1))}">${media(url, alt)}</button>`;
}

function home() {
  const a = data.about;
  return `
  <section class="section" id="work"><h2>Selected Works</h2>${projectsFailed ? '<p class="muted">Projects could not be loaded (check projetos.json).</p>' : ''}<div class="works">
    ${projects().map((p, i) => `<a class="work reveal" style="--d:${(i % 2) * 80}ms" href="#/work/${esc(p.slug)}" data-slug="${esc(p.slug)}">
      <div class="media" style="background:${esc(p.color || '')}">${embed(p.cover) ? frame(embed(p.cover), p.title, false, i < 2) : media(p.cover, p.title, i < 2)}</div><span>${esc(p.title)}</span></a>`).join('')}
  </div></section>
  <section class="section" id="playground" aria-label="Playground"><h2 class="blank" aria-hidden="true">&nbsp;</h2>${playgroundFailed ? '<p class="muted">Playground could not be loaded (check playground.json).</p>' : ''}<div class="playground">
    ${data.playground.map(piece).join('')}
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
  const item = (m, hero) => {
    const url = text(m.url), player = embed(url), alt = text(m.descricao) || p.title;
    const fit = m.proporcao === 'auto' && url && !player;
    const [w, h] = String(m.proporcao || '16:9').split(':').map(Number);
    const style = `style="${fit ? '' : `aspect-ratio:${w || 16}/${h || 9};`}background:${esc(p.color)}"`;
    const inside = player
      ? frame(player, alt, m.som === true, hero)
      : m.som === true && isVideo(url) ? ui(media(url, alt, hero, true)) : media(url, alt, hero);
    return `<div class="media${fit ? ' natural' : ''}${hero ? ' hero' : ' reveal'}" ${style}>${inside}</div>`;
  };
  const items = [...p.midia];
  if (p.caseCover) items.unshift({ url: p.caseCover });
  // An empty first item reuses the cover, so a case never opens blank.
  else if (items[0] && !text(items[0].url)) items[0] = { ...items[0], url: p.cover };
  // Consecutive "metade" or "terco" items share a row.
  const rows = [];
  items.forEach((m, i) => {
    const size = WIDTHS[m.largura] || 1, last = rows[rows.length - 1];
    const html = item(m, i === 0);
    if (last && last.size === size && size > 1 && last.items.length < size) last.items.push(html);
    else rows.push({ size, items: [html] });
  });
  const gallery = rows.map(r => r.size === 1 ? r.items[0] : `<div class="${r.size === 2 ? 'pair' : 'trio'}">${r.items.join('')}</div>`).join('');
  const links = p.links.length ? `<div class="row reveal"><h2>Links</h2><div class="links">${p.links.map(([l, u]) =>
    `<a class="link" href="${u}" target="_blank" rel="noopener">${l}</a>`).join('')}</div></div>` : '';
  const rec = p.recognition?.length ? `<div class="row"><h2>Recognition</h2>${entries(p.recognition)}</div>` : '';
  const foot = [['My role', p.role], ['Team', p.team]].filter(x => x[1])
    .map(([l, t]) => `<div class="row reveal"><h2>${l}</h2><p class="pre narrow">${esc(t)}</p></div>`).join('');
  return `<article class="case">
    <div class="rows">
      <div class="row"><div><h1>${esc(p.title)}</h1><p class="muted">${esc(p.client)}</p></div><p class="pre narrow">${esc(p.description)}</p></div>
      ${rec}
    </div>
    ${gallery ? `<div class="blocks">${gallery}</div>` : ''}
    ${foot || links ? `<div class="rows">${foot}${links}</div>` : ''}
  </article>`;
}

function hydrate() {
  observer?.disconnect();
  observer = new IntersectionObserver(list => list.forEach(e => {
    if (e.isIntersecting) e.target.classList.add('in');
  }), { rootMargin: '0px 0px -5% 0px' });
  app.querySelectorAll('.reveal, .hero').forEach(el => observer.observe(el));
  // A video counts as "on screen" once a third of it shows, and as gone only when none of it does.
  films?.disconnect();
  films = new IntersectionObserver(list => list.forEach(({ target: f, isIntersecting, intersectionRatio }) => {
    const on = isIntersecting && intersectionRatio >= .35 ? '1' : !isIntersecting ? '' : f.dataset.on;
    if (on === f.dataset.on) return;
    f.dataset.on = on;
    sync(f);
  }), { threshold: [0, .35] });
  // Players load before they scroll into view, then wait at the first frame.
  ahead?.disconnect();
  ahead = new IntersectionObserver(list => list.forEach(({ target: f, isIntersecting }) => {
    if (!isIntersecting) return;
    ahead.unobserve(f);
    f.src = f.dataset.auto;
    // The still never stays longer than this, even if the player doesn't report that it started.
    f.addEventListener('load', () => setTimeout(() => f.dataset.on === '1' && f.classList.add('live'), 3000), { once: true });
    sync(f);
  }), { rootMargin: '700px 0px' });
  app.querySelectorAll('iframe[data-auto]').forEach(f => { f.dataset.on ??= ''; if (!f.src) ahead.observe(f); films.observe(f); });
  if (!reduced.matches) app.querySelectorAll('video[loop]').forEach(v => { v.dataset.on ??= ''; films.observe(v); });
  players?.disconnect();
  players = new IntersectionObserver(list => list.forEach(e => { if (!e.isIntersecting) e.target.pause(); }));
  app.querySelectorAll('.player').forEach(box => {
    if (!box.pause) control(box);
    players.observe(box);
  });
  // Videos download nothing until they are close to the screen.
  loader?.disconnect();
  loader = new IntersectionObserver(list => list.forEach(e => {
    if (e.isIntersecting) { e.target.preload = 'metadata'; loader.unobserve(e.target); }
  }), { rootMargin: '300px' });
  app.querySelectorAll('video').forEach(v => loader.observe(v));
  app.querySelectorAll('img').forEach(img => {
    const done = () => img.classList.add('loaded');
    img.complete ? done() : img.addEventListener('load', done, { once: true });
    img.addEventListener('error', () => { const box = img.closest('.natural'); if (box) { box.classList.remove('natural'); box.style.aspectRatio = '1'; } img.remove(); }, { once: true });
  });
}

const sectionTop = id => id === 'top' || id === 'work' ? 0 : document.getElementById(id).getBoundingClientRect().top + scrollY - 40;
function goTo(id, smooth = true) {
  scrollTo({ top: sectionTop(id), behavior: smooth && !reduced.matches ? 'smooth' : 'instant' });
}

function spy() {
  ticking = false;
  header.classList.toggle('compact', scrollY > 100);
  const links = [...header.querySelectorAll('.nav a')];
  if (!links.length) return;
  let index = 0;
  links.forEach((a, i) => { if (document.getElementById(a.dataset.section).getBoundingClientRect().top < innerHeight * .45) index = i; });
  if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2) index = links.length - 1;
  links.forEach((a, i) => i === index ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  header.querySelector('.dot').style.transform = `translateY(${index * 15}px)`;
}

// The home page is built once and then only hidden, so its videos and images don't load again.
const view = () => app.appendChild(document.createElement('div'));
let homeView;
// Each case is built once and kept, so its players don't load again.
const caseViews = new Map();
function caseFor(project) {
  let el = caseViews.get(project.slug);
  if (!el) {
    el = view();
    el.hidden = true;
    el.innerHTML = casePage(project);
    caseViews.set(project.slug, el);
  }
  return el;
}
// Gets a case's first video ready, paused at the start, while the visitor is still on the home.
function warm(slug) {
  const project = projects().find(p => p.slug === slug);
  const film = project && caseFor(project).querySelector('.hero iframe[data-auto]');
  if (!film || film.src) return;
  film.dataset.on = '';
  film.src = film.dataset.auto;
  sync(film);
}
const warmer = new IntersectionObserver(list => list.forEach(e => {
  if (!e.isIntersecting) return;
  warmer.unobserve(e.target);
  warm(e.target.dataset.slug);
}));
['pointerover', 'touchstart', 'focusin'].forEach(type => addEventListener(type, e => {
  const card = e.target.closest?.('.work');
  if (card) warm(card.dataset.slug);
}, { passive: true }));
function route() {
  const slug = location.hash.match(/^#\/work\/(.+)$/)?.[1];
  const project = slug && projects().find(p => p.slug === decodeURIComponent(slug));
  const from = current;
  if (from === '') homeScroll = scrollY;
  current = project ? project.slug : '';
  if (lightbox.open) lightbox.close();

  // The cover that was clicked (or that we return to) morphs into the case hero.
  const name = el => el && (el.style.viewTransitionName = 'hero');
  const card = s => homeView?.querySelector(`.work[data-slug="${CSS.escape(s)}"] .media`);
  if (from === '' && current) name(card(current));

  const update = () => {
    renderHeader(project);
    if (!project && !homeView) { homeView = view(); homeView.innerHTML = home(); }
    if (homeView) homeView.hidden = !!project;
    document.documentElement.classList.remove('player-open');
    app.querySelectorAll('.player.maximized').forEach(b => { b.classList.remove('maximized'); b.querySelector('[data-do="full"]').textContent = 'Full screen'; });
    focusOne(false);
    caseViews.forEach(el => el.hidden = true);
    const caseView = project && caseFor(project);
    if (caseView) caseView.hidden = false;
    document.title = project ? `${project.title} — ${data.site.name}` : data.site.name;
    hydrate();
    // After the preloader, so the home's own videos come first. Skipped in data-saver mode.
    if (!project && !navigator.connection?.saveData) setTimeout(() => homeView.querySelectorAll('.work').forEach(c => warmer.observe(c)), 2500);
    requestAnimationFrame(spy);
    if (project) { name(caseView.querySelector('.hero')); scrollTo({ top: 0, behavior: 'instant' }); }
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

// Old text drifts up and fades, new text rises in (same easing as the rest of the site).
async function swapText(el, value) {
  if (reduced.matches || !el.animate) { el.textContent = value; return; }
  const id = el.swap = (el.swap || 0) + 1;
  const out = el.animate({ opacity: [1, 0], transform: ['none', 'translateY(-7px)'] }, { duration: 200, easing: 'ease-in', fill: 'forwards' });
  await out.finished.catch(() => {});
  if (id !== el.swap) return out.cancel();
  el.textContent = value;
  el.animate({ opacity: [0, 1], transform: ['translateY(7px)', 'none'] }, { duration: 550, easing: 'cubic-bezier(.22,1,.36,1)' });
  out.cancel();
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
      clearTimeout(copy.timer);
      swapText(label, 'Email copied');
      copy.timer = setTimeout(() => swapText(label, copy.dataset.copy), 1600);
    } catch { location.href = `mailto:${copy.dataset.copy}`; }
  }
  const zoom = e.target.closest('[data-zoom]');
  if (zoom) {
    const path = zoom.dataset.zoom;
    lightbox.querySelector('div').innerHTML = isVideo(path)
      ? `<video src="${esc(path)}" controls controlslist="nodownload" disablepictureinpicture autoplay loop playsinline${zoom.hasAttribute('data-sound') ? '' : ' muted'}></video>` : `<img src="${esc(path)}" alt="${esc(zoom.dataset.alt)}">`;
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
const load = path => fetch(path, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(`${path}: ${r.status}`); return r.json(); });
let projectsFailed = false, playgroundFailed = false;
Promise.all([
  load('content/site.json'),
  // A typo in projetos.json must not take down the rest of the site.
  load('./projetos.json').catch(err => { console.error(err); projectsFailed = true; return {}; }),
  load('./playground.json').catch(err => { console.error(err); playgroundFailed = true; return {}; }),
  load('assets/posters/index.json').catch(() => ({}))
]).then(([site, raw, pieces, stills]) => {
    posters = stills;
    data = { ...site, projects: normalize(raw), playground: list(pieces.playground).map(m => typeof m === 'string' ? { url: m } : m) };
    document.querySelector('meta[name=description]').content = data.site.seoDescription || '';
    route();
    addEventListener('hashchange', route);
  })
  .catch(err => { console.error(err); app.textContent = 'Content could not be loaded. Please reload the page.'; });

// Deterrent against casual downloading (cannot stop screenshots or developer tools).
['contextmenu', 'dragstart'].forEach(type => addEventListener(type, e => {
  if (e.target.closest?.('.media, .lightbox, img, video')) e.preventDefault();
}));

// Over a project, a mouse/trackpad pointer is replaced by a "View" circle. Elsewhere it stays normal.
if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  const view = document.createElement('div');
  view.className = 'view';
  view.setAttribute('aria-hidden', 'true');
  view.innerHTML = '<span>View</span>';
  document.body.append(view);
  let x = -1, y = -1;
  // One switch for both, so the circle and the hidden pointer can never get out of step.
  const set = on => { view.classList.toggle('on', on); document.documentElement.classList.toggle('viewing', on); };
  const show = el => set(!!el?.closest('.work'));
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    x = e.clientX; y = e.clientY;
    view.style.translate = `${x}px ${y}px`;
    show(e.target);
  });
  // The page can move under a still mouse (scroll, navigation).
  const check = () => x >= 0 && show(document.elementFromPoint(x, y));
  addEventListener('scroll', check, { passive: true });
  addEventListener('hashchange', () => { set(false); setTimeout(check, 600); });
  document.documentElement.addEventListener('pointerleave', () => set(false));
  addEventListener('blur', () => set(false));
}

// Preloader: at least 2s, then until the home videos on screen are running, never more than 3.5s.
// Leaving, the name travels to its place in the header and the white fades to reveal the page.
const preloader = document.getElementById('preloader');
document.documentElement.classList.add('loading');
(function wait() {
  const onScreen = () => [...app.querySelectorAll('.work iframe, .work video')].filter(f => f.getBoundingClientRect().top < innerHeight);
  const ready = app.childElementCount && onScreen().every(f => f.tagName === 'VIDEO' || f.classList.contains('live'));
  if (performance.now() < 3500 && (performance.now() < 2000 || !ready)) return setTimeout(wait, 100);
  const word = preloader.querySelector('b'), target = header.querySelector('.name');
  if (target) {
    const range = document.createRange();
    range.selectNodeContents(target);
    const to = range.getBoundingClientRect();
    range.selectNodeContents(word);
    const from = range.getBoundingClientRect();
    word.style.translate = `${to.left - from.left}px ${to.top - from.top}px`;
  }
  preloader.classList.add('done');
  onScreen().forEach(restart); // the home opens with its videos at the very start
  setTimeout(() => { document.documentElement.classList.remove('loading'); preloader.remove(); }, 1000);
})();
