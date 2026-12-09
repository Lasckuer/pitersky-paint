const state = {
  data: null,
  query: '',
  selectedTags: new Set(),
  view: 'videos', // 'videos' | 'drawings'
  lightboxItems: [],
  lightboxIndex: 0,
};

const els = {
  statVideos: document.getElementById('stat-videos'),
  statDrawings: document.getElementById('stat-drawings'),
  statTags: document.getElementById('stat-tags'),
  channelLinks: document.getElementById('channel-links'),
  searchInput: document.getElementById('search-input'),
  searchClear: document.getElementById('search-clear'),
  tagsList: document.getElementById('tags-list'),
  resetFilters: document.getElementById('reset-filters'),
  emptyReset: document.getElementById('empty-reset'),
  brandReset: document.getElementById('brand-reset'),
  resultsSummary: document.getElementById('results-summary'),
  contentGrid: document.getElementById('content-grid'),
  emptyState: document.getElementById('empty-state'),
  viewButtons: [...document.querySelectorAll('.view-btn')],
  themeToggle: document.getElementById('theme-toggle'),
  videoDialog: document.getElementById('video-dialog'),
  videoDialogTitle: document.getElementById('video-dialog-title'),
  videoDialogMeta: document.getElementById('video-dialog-meta'),
  videoDialogYt: document.getElementById('video-dialog-yt'),
  videoDialogGrid: document.getElementById('video-dialog-grid'),
  lightboxDialog: document.getElementById('lightbox-dialog'),
  lightboxCounter: document.getElementById('lightbox-counter'),
  lightboxImg: document.getElementById('lightbox-img'),
  lightboxTitle: document.getElementById('lightbox-title'),
  lightboxVideoName: document.getElementById('lightbox-video-name'),
  lightboxDesc: document.getElementById('lightbox-desc'),
  lightboxTags: document.getElementById('lightbox-tags'),
  lightboxYt: document.getElementById('lightbox-yt'),
  lightboxYtText: document.getElementById('lightbox-yt-text'),
  lightboxDownload: document.getElementById('lightbox-download'),
  lightboxPrev: document.getElementById('lightbox-prev'),
  lightboxNext: document.getElementById('lightbox-next'),
};

/* ---------- Theme switcher (Modern Web Guidance two-state spec) ---------- */
const colorSchemeMeta = document.querySelector('meta[name="color-scheme"]');
const darkMql = window.matchMedia('(prefers-color-scheme: dark)');

function getStoredScheme() {
  try {
    const v = localStorage.getItem('color-scheme');
    return v === 'light' || v === 'dark' ? v : null;
  } catch {
    return null;
  }
}

function getSystemScheme() {
  return darkMql.matches ? 'dark' : 'light';
}

function applyScheme(stored) {
  colorSchemeMeta.content = stored ?? 'light dark';
}

els.themeToggle.addEventListener('click', () => {
  const currentRendered = getStoredScheme() ?? getSystemScheme();
  const target = currentRendered === 'dark' ? 'light' : 'dark';
  const system = getSystemScheme();
  if (target === system) {
    try { localStorage.removeItem('color-scheme'); } catch {}
    applyScheme(null);
  } else {
    try { localStorage.setItem('color-scheme', target); } catch {}
    applyScheme(target);
  }
});

window.addEventListener('storage', (e) => {
  if (e.key === 'color-scheme') applyScheme(getStoredScheme());
});

darkMql.addEventListener('change', () => {
  if (!getStoredScheme()) applyScheme(null);
});

/* ---------- Dialog light-dismiss fallback for browsers without closedby ---------- */
if (!('closedBy' in HTMLDialogElement.prototype)) {
  const outside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = outside(e, dialog);
    });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && outside(e, dialog)) dialog.close();
    });
  }
}

/* ---------- Formatting helpers ---------- */
function pluralRu(n, one, few, many) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return `${n} ${one}`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} ${few}`;
  return `${n} ${many}`;
}

function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' });
}

function youtubeAt(video, seconds) {
  return `https://youtu.be/${video.id}?t=${Math.max(0, Math.floor(seconds))}`;
}

function normalize(str) {
  return String(str ?? '').toLowerCase().replace(/ё/g, 'е');
}

/* ---------- Filtering ---------- */
function allDrawingsFlattened() {
  const list = [];
  for (const video of state.data.videos) {
    for (const drawing of video.drawings) {
      list.push({ video, drawing });
    }
  }
  return list;
}

function drawingMatches(video, drawing) {
  if (state.selectedTags.size > 0) {
    const dTags = new Set(drawing.tags.map(normalize));
    for (const req of state.selectedTags) {
      if (!dTags.has(normalize(req))) return false;
    }
  }
  if (state.query.trim()) {
    const q = normalize(state.query.trim());
    const hay = normalize([
      drawing.title,
      drawing.description,
      drawing.timestampText,
      video.title,
      ...drawing.tags,
    ].join(' '));
    return hay.includes(q);
  }
  return true;
}

function getFilteredVideos() {
  const out = [];
  for (const video of state.data.videos) {
    const matchingDrawings = video.drawings.filter((d) => drawingMatches(video, d));
    const videoTitleMatch =
      state.selectedTags.size === 0 &&
      state.query.trim() &&
      normalize(video.title).includes(normalize(state.query.trim()));
    if (matchingDrawings.length > 0) {
      out.push({ video, drawings: matchingDrawings });
    } else if (videoTitleMatch) {
      out.push({ video, drawings: video.drawings });
    }
  }
  return out;
}

/* ---------- Rendering ---------- */
function renderStats() {
  const videos = state.data.videos;
  const totalDrawings = videos.reduce((sum, v) => sum + v.drawings.length, 0);
  const tagCounts = new Map();
  for (const v of videos) {
    for (const d of v.drawings) {
      for (const t of d.tags) {
        tagCounts.set(t, (tagCounts.get(t) ?? 0) + 1);
      }
    }
  }
  els.statVideos.textContent = String(videos.length);
  els.statDrawings.textContent = String(totalDrawings);
  els.statTags.textContent = String(tagCounts.size);
  if (Array.isArray(state.data.meta?.channels) && els.channelLinks) {
    els.channelLinks.textContent = '';
    for (const ch of state.data.meta.channels) {
      const a = document.createElement('a');
      a.className = 'btn btn-ghost btn-yt-channel';
      a.href = ch.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2 31.4 31.4 0 0 0 0 12a31.4 31.4 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1c.4-1.9.5-3.9.5-5.8s-.1-3.9-.5-5.8ZM9.6 15.6V8.4l6.3 3.6-6.3 3.6Z"/></svg><span>${escapeHtml(ch.name)}</span>`;
      els.channelLinks.appendChild(a);
    }
  }
  renderTags(tagCounts);
}

function renderTags(tagCounts) {
  const sorted = [...tagCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ru'));
  els.tagsList.textContent = '';
  for (const [tag, count] of sorted) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tag-chip' + (state.selectedTags.has(tag) ? ' is-active' : '');
    btn.dataset.tag = tag;
    btn.setAttribute('aria-pressed', String(state.selectedTags.has(tag)));
    btn.innerHTML = `#${escapeHtml(tag)} <span class="tag-count">${count}</span>`;
    btn.addEventListener('click', () => toggleTag(tag));
    els.tagsList.appendChild(btn);
  }
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));
}

function createDrawingCard(video, drawing, groupItems, indexInGroup, showVideoName) {
  const card = document.createElement('article');
  card.className = 'drawing-card';

  const media = document.createElement('div');
  media.className = 'drawing-media';

  const imgBtn = document.createElement('button');
  imgBtn.type = 'button';
  imgBtn.className = 'drawing-card-btn';
  imgBtn.setAttribute('aria-label', `Открыть рисунок «${drawing.title}» на весь экран`);
  const img = document.createElement('img');
  img.src = drawing.image;
  img.alt = drawing.title;
  img.loading = 'lazy';
  imgBtn.appendChild(img);
  imgBtn.addEventListener('click', () => openLightbox(groupItems, indexInGroup));

  const tsLink = document.createElement('a');
  tsLink.className = 'ts-pill';
  tsLink.href = youtubeAt(video, drawing.timestamp);
  tsLink.target = '_blank';
  tsLink.rel = 'noopener noreferrer';
  tsLink.title = `Открыть YouTube на ${drawing.timestampText}`;
  tsLink.innerHTML = `<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path fill="currentColor" d="M8 5v14l11-7z"/></svg>${escapeHtml(drawing.timestampText)}`;

  media.append(imgBtn, tsLink);

  const body = document.createElement('div');
  body.className = 'drawing-body';

  if (showVideoName) {
    const src = document.createElement('div');
    src.className = 'drawing-source';
    src.textContent = video.title;
    body.appendChild(src);
  }

  const h3 = document.createElement('h3');
  h3.className = 'drawing-title';
  h3.textContent = drawing.title;

  const desc = document.createElement('p');
  desc.className = 'drawing-desc';
  desc.textContent = drawing.description;

  const tagsRow = document.createElement('div');
  tagsRow.className = 'card-tags';
  for (const tag of drawing.tags) {
    const tBtn = document.createElement('button');
    tBtn.type = 'button';
    tBtn.className = 'mini-tag';
    tBtn.textContent = `#${tag}`;
    tBtn.addEventListener('click', () => {
      if (els.videoDialog.open) els.videoDialog.close();
      if (els.lightboxDialog.open) els.lightboxDialog.close();
      state.selectedTags.clear();
      state.selectedTags.add(tag);
      renderAll();
    });
    tagsRow.appendChild(tBtn);
  }

  body.append(h3, desc, tagsRow);
  card.append(media, body);
  return card;
}

function createVideoCard(entry) {
  const { video, drawings } = entry;
  const card = document.createElement('article');
  card.className = 'video-card';

  const thumbBtn = document.createElement('button');
  thumbBtn.type = 'button';
  thumbBtn.className = 'video-thumb-btn';
  thumbBtn.setAttribute('aria-label', `Открыть галерею рисунков из ролика «${video.title}»`);
  thumbBtn.innerHTML = `
    <img src="${escapeHtml(video.thumbnail)}" alt="${escapeHtml(video.title)}" loading="lazy">
    <div class="badge-row">
      <span class="badge-count">${escapeHtml(pluralRu(drawings.length, 'рисунок', 'рисунка', 'рисунков'))}</span>
    </div>
    <span class="video-hover-hint">Открыть галерею &rarr;</span>
    <span class="badge-duration">${escapeHtml(video.duration)}</span>
  `;
  thumbBtn.addEventListener('click', () => openVideoModal(video, drawings));

  const body = document.createElement('div');
  body.className = 'video-body';

  const meta = document.createElement('div');
  meta.className = 'video-meta';
  meta.innerHTML = `<span>${escapeHtml(formatDate(video.uploadDate))}</span><span>&bull;</span><span>${escapeHtml(video.channel)}</span>`;

  const h2 = document.createElement('h2');
  h2.className = 'video-title';
  const titleBtn = document.createElement('button');
  titleBtn.type = 'button';
  titleBtn.className = 'video-title-btn';
  titleBtn.textContent = video.title;
  titleBtn.addEventListener('click', () => openVideoModal(video, drawings));
  h2.appendChild(titleBtn);

  // Collect unique tags across this video's matching drawings
  const uniqTags = [...new Set(drawings.flatMap((d) => d.tags))];
  const tagsRow = document.createElement('div');
  tagsRow.className = 'card-tags';
  for (const tag of uniqTags.slice(0, 6)) {
    const tBtn = document.createElement('button');
    tBtn.type = 'button';
    tBtn.className = 'mini-tag';
    tBtn.textContent = `#${tag}`;
    tBtn.addEventListener('click', () => toggleTag(tag));
    tagsRow.appendChild(tBtn);
  }

  const actions = document.createElement('div');
  actions.className = 'video-actions';

  const openBtn = document.createElement('button');
  openBtn.type = 'button';
  openBtn.className = 'btn btn-primary btn-open-gal';
  openBtn.textContent = `Галерея (${drawings.length})`;
  openBtn.addEventListener('click', () => openVideoModal(video, drawings));

  const ytBtn = document.createElement('a');
  ytBtn.className = 'btn btn-ghost';
  ytBtn.href = video.url;
  ytBtn.target = '_blank';
  ytBtn.rel = 'noopener noreferrer';
  ytBtn.setAttribute('aria-label', `Смотреть ролик «${video.title}» на YouTube`);
  ytBtn.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2 31.4 31.4 0 0 0 0 12a31.4 31.4 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1c.4-1.9.5-3.9.5-5.8s-.1-3.9-.5-5.8ZM9.6 15.6V8.4l6.3 3.6-6.3 3.6Z"/></svg>YouTube`;

  actions.append(openBtn, ytBtn);
  body.append(meta, h2, tagsRow, actions);
  card.append(thumbBtn, body);
  return card;
}

function renderAll() {
  const hasFilters = Boolean(state.query.trim()) || state.selectedTags.size > 0;
  els.resetFilters.hidden = !hasFilters;
  els.searchClear.hidden = !state.query;

  for (const chip of els.tagsList.querySelectorAll('.tag-chip')) {
    const active = state.selectedTags.has(chip.dataset.tag);
    chip.classList.toggle('is-active', active);
    chip.setAttribute('aria-pressed', String(active));
  }

  for (const btn of els.viewButtons) {
    const active = btn.dataset.view === state.view;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  }

  els.contentGrid.textContent = '';

  if (state.view === 'videos') {
    const filtered = getFilteredVideos();
    els.contentGrid.className = 'grid grid-videos';
    const totalDrawings = filtered.reduce((sum, x) => sum + x.drawings.length, 0);
    els.resultsSummary.textContent = hasFilters
      ? `Найдено: ${pluralRu(filtered.length, 'ролик', 'ролика', 'роликов')} (${pluralRu(totalDrawings, 'рисунок', 'рисунка', 'рисунков')})`
      : `Показаны все ролики: ${pluralRu(filtered.length, 'ролик', 'ролика', 'роликов')} · ${pluralRu(totalDrawings, 'рисунок', 'рисунка', 'рисунков')}`;

    els.emptyState.hidden = filtered.length > 0;
    for (const entry of filtered) {
      els.contentGrid.appendChild(createVideoCard(entry));
    }
  } else {
    const flat = allDrawingsFlattened().filter(({ video, drawing }) => drawingMatches(video, drawing));
    els.contentGrid.className = 'grid grid-drawings';
    els.resultsSummary.textContent = hasFilters
      ? `Найдено: ${pluralRu(flat.length, 'рисунок', 'рисунка', 'рисунков')}`
      : `Все рисунки архива: ${pluralRu(flat.length, 'рисунок', 'рисунка', 'рисунков')}`;

    els.emptyState.hidden = flat.length > 0;
    flat.forEach(({ video, drawing }, idx) => {
      els.contentGrid.appendChild(createDrawingCard(video, drawing, flat, idx, true));
    });
  }
}

/* ---------- Modals ---------- */
function openVideoModal(video, drawings) {
  els.videoDialogTitle.textContent = video.title;
  els.videoDialogMeta.innerHTML = `
    <span>${escapeHtml(formatDate(video.uploadDate))}</span>
    <span>&bull;</span>
    <span>${escapeHtml(video.duration)}</span>
    <span>&bull;</span>
    <span>${escapeHtml(pluralRu(drawings.length, 'рисунок', 'рисунка', 'рисунков'))}</span>
  `;
  els.videoDialogYt.href = video.url;

  els.videoDialogGrid.textContent = '';
  const groupItems = drawings.map((drawing) => ({ video, drawing }));
  drawings.forEach((drawing, idx) => {
    els.videoDialogGrid.appendChild(createDrawingCard(video, drawing, groupItems, idx, false));
  });

  els.videoDialog.showModal();
}

function openLightbox(items, index) {
  state.lightboxItems = items;
  state.lightboxIndex = index;
  updateLightboxView();
  if (!els.lightboxDialog.open) {
    els.lightboxDialog.showModal();
  }
}

function updateLightboxView() {
  const item = state.lightboxItems[state.lightboxIndex];
  if (!item) return;
  const { video, drawing } = item;

  els.lightboxCounter.textContent = `${state.lightboxIndex + 1} / ${state.lightboxItems.length}`;
  els.lightboxImg.src = drawing.image;
  els.lightboxImg.alt = drawing.title;
  els.lightboxTitle.textContent = drawing.title;
  els.lightboxVideoName.textContent = video.title;
  els.lightboxDesc.textContent = drawing.description;
  els.lightboxYt.href = youtubeAt(video, drawing.timestamp);
  els.lightboxYtText.textContent = `YouTube · ${drawing.timestampText}`;
  els.lightboxDownload.href = drawing.image;
  els.lightboxDownload.download = `${drawing.id}.jpg`;

  els.lightboxPrev.disabled = state.lightboxIndex <= 0;
  els.lightboxNext.disabled = state.lightboxIndex >= state.lightboxItems.length - 1;

  els.lightboxTags.textContent = '';
  for (const tag of drawing.tags) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mini-tag';
    btn.textContent = `#${tag}`;
    btn.addEventListener('click', () => {
      els.lightboxDialog.close();
      if (els.videoDialog.open) els.videoDialog.close();
      state.selectedTags.clear();
      state.selectedTags.add(tag);
      state.view = 'drawings';
      renderAll();
    });
    els.lightboxTags.appendChild(btn);
  }
}

els.lightboxPrev.addEventListener('click', () => {
  if (state.lightboxIndex > 0) {
    state.lightboxIndex--;
    updateLightboxView();
  }
});

els.lightboxNext.addEventListener('click', () => {
  if (state.lightboxIndex < state.lightboxItems.length - 1) {
    state.lightboxIndex++;
    updateLightboxView();
  }
});

document.addEventListener('keydown', (e) => {
  if (!els.lightboxDialog.open) return;
  if (e.key === 'ArrowLeft' && state.lightboxIndex > 0) {
    state.lightboxIndex--;
    updateLightboxView();
  } else if (e.key === 'ArrowRight' && state.lightboxIndex < state.lightboxItems.length - 1) {
    state.lightboxIndex++;
    updateLightboxView();
  }
});

/* ---------- Interactions ---------- */
function toggleTag(tag) {
  if (state.selectedTags.has(tag)) state.selectedTags.delete(tag);
  else state.selectedTags.add(tag);
  renderAll();
}

function resetAllFilters() {
  state.query = '';
  state.selectedTags.clear();
  els.searchInput.value = '';
  renderAll();
}

els.searchInput.addEventListener('input', (e) => {
  state.query = e.target.value;
  renderAll();
});

els.searchClear.addEventListener('click', () => {
  state.query = '';
  els.searchInput.value = '';
  els.searchInput.focus();
  renderAll();
});

els.resetFilters.addEventListener('click', resetAllFilters);
els.emptyReset.addEventListener('click', resetAllFilters);
els.brandReset.addEventListener('click', (e) => {
  e.preventDefault();
  state.view = 'videos';
  resetAllFilters();
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

for (const btn of els.viewButtons) {
  btn.addEventListener('click', () => {
    state.view = btn.dataset.view;
    renderAll();
  });
}

/* ---------- Bootstrap ---------- */
async function init() {
  if (location.protocol !== 'file:') {
    try {
      const res = await fetch(`data/gallery.json?t=${Date.now()}`, { cache: 'no-store' });
      if (res.ok) state.data = await res.json();
    } catch {}
  }
  if (!state.data && window.GALLERY_DATA) {
    state.data = window.GALLERY_DATA;
  }
  if (!state.data) {
    state.data = { meta: {}, videos: [] };
  }
  renderStats();
  renderAll();
}

init();
