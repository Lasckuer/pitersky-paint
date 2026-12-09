const GH_STORAGE_KEY = 'piterpaint_gh_cfg';
const AUTH_SESSION_KEY = 'piterpaint_admin_unlocked';

const state = {
  data: null,
  selectedVideoId: null,
  dirty: false,
  localApiAvailable: false,
  initialized: false,
  // Map of site-relative path (e.g. "assets/drawings/ID/file.jpg") -> { base64, previewUrl }
  pendingUploads: new Map(),
  // Set of site-relative asset paths to remove from disk / GitHub on save
  pendingDeletions: new Set(),
};

const els = {
  authGate: document.getElementById('auth-gate'),
  authForm: document.getElementById('auth-form'),
  authSubtitle: document.getElementById('auth-subtitle'),
  authUnconfigured: document.getElementById('auth-unconfigured'),
  authInputWrap: document.getElementById('auth-input-wrap'),
  authPassword: document.getElementById('auth-password'),
  authError: document.getElementById('auth-error'),
  authSubmit: document.getElementById('auth-submit'),
  adminHeader: document.getElementById('admin-header'),
  adminMain: document.getElementById('admin-main'),
  btnLogout: document.getElementById('btn-logout'),
  dirtyBadge: document.getElementById('dirty-badge'),
  btnExport: document.getElementById('btn-export'),
  btnGhSettings: document.getElementById('btn-gh-settings'),
  btnSaveLocal: document.getElementById('btn-save-local'),
  btnPublishGh: document.getElementById('btn-publish-gh'),
  themeToggle: document.getElementById('theme-toggle'),
  videosCount: document.getElementById('videos-count'),
  videoList: document.getElementById('video-list'),
  btnAddVideo: document.getElementById('btn-add-video'),
  noVideoSelected: document.getElementById('no-video-selected'),
  videoWorkspace: document.getElementById('video-workspace'),
  vidThumbPreview: document.getElementById('vid-thumb-preview'),
  vidThumbFile: document.getElementById('vid-thumb-file'),
  vidTitle: document.getElementById('vid-title'),
  vidUrl: document.getElementById('vid-url'),
  vidChannel: document.getElementById('vid-channel'),
  vidDate: document.getElementById('vid-date'),
  vidDuration: document.getElementById('vid-duration'),
  btnMoveVidUp: document.getElementById('btn-move-vid-up'),
  btnMoveVidDown: document.getElementById('btn-move-vid-down'),
  btnDeleteVideo: document.getElementById('btn-delete-video'),
  drawingsCount: document.getElementById('drawings-count'),
  addDrawingFiles: document.getElementById('add-drawing-files'),
  drawingDropzone: document.getElementById('drawing-dropzone'),
  drawingsEditorList: document.getElementById('drawings-editor-list'),
  toast: document.getElementById('toast'),
  // Modals
  addVideoDialog: document.getElementById('add-video-dialog'),
  addVideoForm: document.getElementById('add-video-form'),
  closeAddVideo: document.getElementById('close-add-video'),
  cancelAddVideo: document.getElementById('cancel-add-video'),
  newVidUrl: document.getElementById('new-vid-url'),
  newVidTitle: document.getElementById('new-vid-title'),
  newVidChannel: document.getElementById('new-vid-channel'),
  newVidDate: document.getElementById('new-vid-date'),
  newVidDuration: document.getElementById('new-vid-duration'),
  newVidThumb: document.getElementById('new-vid-thumb'),
  ghDialog: document.getElementById('gh-dialog'),
  ghForm: document.getElementById('gh-form'),
  closeGhDialog: document.getElementById('close-gh-dialog'),
  cancelGhDialog: document.getElementById('cancel-gh-dialog'),
  ghOwner: document.getElementById('gh-owner'),
  ghRepo: document.getElementById('gh-repo'),
  ghBranch: document.getElementById('gh-branch'),
  ghToken: document.getElementById('gh-token'),
  btnClearToken: document.getElementById('btn-clear-token'),
  confirmDialog: document.getElementById('confirm-dialog'),
  confirmText: document.getElementById('confirm-text'),
};

/* ---------- Theme switcher (Modern Web Guidance) ---------- */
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
  if (target === getSystemScheme()) {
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

/* ---------- Dialog light-dismiss fallback ---------- */
if (!('closedBy' in HTMLDialogElement.prototype)) {
  const outside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => { pressedOutside = outside(e, dialog); });
    dialog.addEventListener('pointerup', (e) => { if (pressedOutside && outside(e, dialog)) dialog.close(); });
  }
}

/* ---------- Utilities ---------- */
let toastTimer = null;
function showToast(html, type = 'info', duration = 4200) {
  els.toast.innerHTML = html;
  els.toast.className = `toast ${type === 'ok' ? 'is-ok' : type === 'err' ? 'is-err' : ''}`;
  els.toast.hidden = false;
  clearTimeout(toastTimer);
  if (duration > 0) {
    toastTimer = setTimeout(() => { els.toast.hidden = true; }, duration);
  }
}

function markDirty(isDirty = true) {
  state.dirty = isDirty;
  els.dirtyBadge.hidden = !isDirty;
}

window.addEventListener('beforeunload', (e) => {
  if (state.dirty) {
    e.preventDefault();
    e.returnValue = '';
  }
});

function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

function parseYouTubeId(input) {
  const trimmed = String(input ?? '').trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) return trimmed;
  const m = trimmed.match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

function parseTimestamp(text) {
  const clean = String(text ?? '').trim();
  if (!clean) return 0;
  if (/^\d+$/.test(clean)) return Number(clean);
  const parts = clean.split(':').map((p) => Number(p));
  if (parts.some((n) => Number.isNaN(n) || n < 0)) return 0;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

function formatTimestamp(totalSec) {
  const s = Math.max(0, Math.floor(Number(totalSec) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(sec).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
      resolve({ base64, previewUrl: dataUrl });
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function extFromFile(file) {
  const name = (file.name || '').toLowerCase();
  if (name.endsWith('.png') || file.type === 'image/png') return 'png';
  if (name.endsWith('.webp') || file.type === 'image/webp') return 'webp';
  return 'jpg';
}

function resolveImgSrc(relPath) {
  const pending = state.pendingUploads.get(relPath);
  return pending ? pending.previewUrl : relPath;
}

function getAllKnownTags() {
  const counts = new Map();
  for (const v of state.data.videos) {
    for (const d of v.drawings) {
      for (const t of d.tags || []) {
        counts.set(t, (counts.get(t) ?? 0) + 1);
      }
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ru'))
    .map(([t]) => t);
}

function getSelectedVideo() {
  return state.data.videos.find((v) => v.id === state.selectedVideoId) ?? null;
}

function confirmAction(message) {
  return new Promise((resolve) => {
    els.confirmText.textContent = message;
    els.confirmDialog.returnValue = '';
    const onClose = () => {
      els.confirmDialog.removeEventListener('close', onClose);
      const ok = els.confirmDialog.returnValue === 'confirm';
      els.confirmDialog.returnValue = '';
      resolve(ok);
    };
    els.confirmDialog.addEventListener('close', onClose);
    els.confirmDialog.showModal();
  });
}

/* ---------- GitHub settings ---------- */
function loadGhConfig() {
  try {
    const parsed = JSON.parse(localStorage.getItem(GH_STORAGE_KEY) || '{}');
    return {
      owner: parsed.owner || 'Lasckuer',
      repo: parsed.repo || 'pitersky-paint',
      branch: parsed.branch || 'main',
      token: parsed.token || '',
    };
  } catch {
    return { owner: 'Lasckuer', repo: 'pitersky-paint', branch: 'main', token: '' };
  }
}

function saveGhConfig(cfg) {
  try {
    localStorage.setItem(GH_STORAGE_KEY, JSON.stringify(cfg));
  } catch {}
}

function openGhDialog() {
  const cfg = loadGhConfig();
  els.ghOwner.value = cfg.owner;
  els.ghRepo.value = cfg.repo;
  els.ghBranch.value = cfg.branch;
  els.ghToken.value = cfg.token;
  els.ghDialog.showModal();
}

/* ---------- Rendering ---------- */
function renderSidebar() {
  const videos = state.data.videos;
  els.videosCount.textContent = String(videos.length);
  els.videoList.textContent = '';

  for (const v of videos) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'vid-item' + (v.id === state.selectedVideoId ? ' is-selected' : '');
    btn.innerHTML = `
      <img src="${escapeHtml(resolveImgSrc(v.thumbnail))}" alt="">
      <div class="vid-item-info">
        <div class="vid-item-title">${escapeHtml(v.title || v.id)}</div>
        <div class="vid-item-sub">${v.drawings.length} рис. &bull; ${escapeHtml(v.duration || '—')}</div>
      </div>
    `;
    btn.addEventListener('click', () => {
      state.selectedVideoId = v.id;
      renderAll();
    });
    els.videoList.appendChild(btn);
  }
}

function renderWorkspace() {
  const video = getSelectedVideo();
  if (!video) {
    els.noVideoSelected.hidden = false;
    els.videoWorkspace.hidden = true;
    return;
  }

  els.noVideoSelected.hidden = true;
  els.videoWorkspace.hidden = false;

  const idx = state.data.videos.indexOf(video);
  els.btnMoveVidUp.disabled = idx <= 0;
  els.btnMoveVidDown.disabled = idx >= state.data.videos.length - 1;

  els.vidThumbPreview.src = resolveImgSrc(video.thumbnail);
  els.vidTitle.value = video.title || '';
  els.vidUrl.value = video.url || `https://youtu.be/${video.id}`;
  els.vidChannel.value = video.channel || '';
  els.vidDate.value = video.uploadDate || '';
  els.vidDuration.value = video.duration || '';

  renderDrawings(video);
}

function renderDrawings(video) {
  els.drawingsCount.textContent = String(video.drawings.length);
  els.drawingsEditorList.textContent = '';

  if (video.drawings.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'help-note';
    empty.textContent = 'В этом ролике пока нет рисунков. Загрузи скриншоты выше.';
    els.drawingsEditorList.appendChild(empty);
    return;
  }

  const allTags = getAllKnownTags();

  video.drawings.forEach((drawing, index) => {
    const card = document.createElement('article');
    card.className = 'drawing-editor-card';

    const isPending = state.pendingUploads.has(drawing.image);

    // Media column
    const mediaCol = document.createElement('div');
    mediaCol.className = 'drawing-editor-media';
    mediaCol.innerHTML = `
      <div class="drawing-preview-wrap">
        <img src="${escapeHtml(resolveImgSrc(drawing.image))}" alt="${escapeHtml(drawing.title)}">
        ${isPending ? '<span class="pending-upload-tag">Новое фото</span>' : ''}
      </div>
    `;

    const mediaActions = document.createElement('div');
    mediaActions.className = 'drawing-media-actions';

    const replaceLabel = document.createElement('label');
    replaceLabel.className = 'btn btn-ghost btn-sm replace-btn upload-label';
    replaceLabel.textContent = 'Заменить фото';
    const replaceInput = document.createElement('input');
    replaceInput.type = 'file';
    replaceInput.accept = 'image/jpeg,image/png,image/webp';
    replaceInput.hidden = true;
    replaceInput.addEventListener('change', async () => {
      const file = replaceInput.files?.[0];
      if (!file) return;
      const { base64, previewUrl } = await fileToBase64(file);
      const ext = extFromFile(file);
      const oldPath = drawing.image;
      const targetPath = drawing.image && drawing.image.startsWith('assets/drawings/')
        ? drawing.image.replace(/\.[a-z0-9]+$/i, `.${ext}`)
        : `assets/drawings/${video.id}/${video.id}_${Date.now()}.${ext}`;
      if (oldPath && oldPath !== targetPath && oldPath.startsWith('assets/')) {
        state.pendingDeletions.add(oldPath);
      }
      state.pendingDeletions.delete(targetPath);
      drawing.image = targetPath;
      state.pendingUploads.set(targetPath, { base64, previewUrl });
      markDirty(true);
      renderDrawings(video);
      showToast('Картинка заменена — не забудь сохранить или опубликовать', 'info');
    });
    replaceLabel.appendChild(replaceInput);

    const upBtn = document.createElement('button');
    upBtn.type = 'button';
    upBtn.className = 'btn btn-ghost btn-sm';
    upBtn.textContent = '↑';
    upBtn.title = 'Переместить выше';
    upBtn.disabled = index === 0;
    upBtn.addEventListener('click', () => {
      [video.drawings[index - 1], video.drawings[index]] = [video.drawings[index], video.drawings[index - 1]];
      markDirty(true);
      renderDrawings(video);
    });

    const downBtn = document.createElement('button');
    downBtn.type = 'button';
    downBtn.className = 'btn btn-ghost btn-sm';
    downBtn.textContent = '↓';
    downBtn.title = 'Переместить ниже';
    downBtn.disabled = index === video.drawings.length - 1;
    downBtn.addEventListener('click', () => {
      [video.drawings[index + 1], video.drawings[index]] = [video.drawings[index], video.drawings[index + 1]];
      markDirty(true);
      renderDrawings(video);
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn-danger-ghost btn-sm';
    delBtn.textContent = 'Удалить';
    delBtn.addEventListener('click', async () => {
      const ok = await confirmAction(`Удалить рисунок «${drawing.title || 'Без названия'}»?`);
      if (!ok) return;
      if (drawing.image && drawing.image.startsWith('assets/')) {
        state.pendingDeletions.add(drawing.image);
      }
      state.pendingUploads.delete(drawing.image);
      video.drawings.splice(index, 1);
      markDirty(true);
      renderAll();
    });

    mediaActions.append(replaceLabel, upBtn, downBtn, delBtn);
    mediaCol.appendChild(mediaActions);

    // Fields column
    const fieldsCol = document.createElement('div');
    fieldsCol.className = 'drawing-editor-fields';

    const topRow = document.createElement('div');
    topRow.className = 'drawing-top-row';

    // Title
    const titleField = document.createElement('label');
    titleField.className = 'field';
    titleField.innerHTML = '<span>Название рисунка</span>';
    const titleInput = document.createElement('input');
    titleInput.type = 'text';
    titleInput.value = drawing.title || '';
    titleInput.placeholder = 'Например: Робокоп Пятёрочки';
    titleInput.addEventListener('input', () => {
      drawing.title = titleInput.value;
      markDirty(true);
    });
    titleField.appendChild(titleInput);

    // Timestamp
    const tsField = document.createElement('label');
    tsField.className = 'field';
    tsField.innerHTML = '<span>Таймкод (MM:SS)</span>';
    const tsGroup = document.createElement('div');
    tsGroup.className = 'ts-input-group';

    const tsInput = document.createElement('input');
    tsInput.type = 'text';
    tsInput.value = drawing.timestampText || formatTimestamp(drawing.timestamp);
    tsInput.placeholder = '21:40';

    const ytTest = document.createElement('a');
    ytTest.className = 'btn btn-ghost btn-sm';
    ytTest.href = `https://youtu.be/${video.id}?t=${drawing.timestamp || 0}`;
    ytTest.target = '_blank';
    ytTest.rel = 'noopener noreferrer';
    ytTest.title = 'Проверить таймкод на YouTube';
    ytTest.textContent = '▶';

    tsInput.addEventListener('input', () => {
      const sec = parseTimestamp(tsInput.value);
      drawing.timestamp = sec;
      drawing.timestampText = tsInput.value.trim();
      ytTest.href = `https://youtu.be/${video.id}?t=${sec}`;
      markDirty(true);
    });
    tsInput.addEventListener('blur', () => {
      const sec = parseTimestamp(tsInput.value);
      drawing.timestamp = sec;
      drawing.timestampText = formatTimestamp(sec);
      tsInput.value = drawing.timestampText;
    });

    tsGroup.append(tsInput, ytTest);
    tsField.appendChild(tsGroup);
    topRow.append(titleField, tsField);

    // Description
    const descField = document.createElement('label');
    descField.className = 'field';
    descField.innerHTML = '<span>Описание</span>';
    const descInput = document.createElement('textarea');
    descInput.rows = 3;
    descInput.value = drawing.description || '';
    descInput.placeholder = 'Коротко опишите, что нарисовано и контекст момента...';
    descInput.addEventListener('input', () => {
      drawing.description = descInput.value;
      markDirty(true);
    });
    descField.appendChild(descInput);

    // Tags
    const tagsField = document.createElement('label');
    tagsField.className = 'field';
    tagsField.innerHTML = '<span>Теги (через запятую)</span>';
    const tagsInput = document.createElement('input');
    tagsInput.type = 'text';
    tagsInput.value = (drawing.tags || []).join(', ');
    tagsInput.placeholder = 'роботы, чижик, схема, классика';
    tagsInput.addEventListener('input', () => {
      drawing.tags = tagsInput.value
        .split(',')
        .map((t) => t.trim().replace(/^#+/, '').toLowerCase())
        .filter(Boolean);
      markDirty(true);
    });
    tagsField.appendChild(tagsInput);

    // Quick-add tag suggestions
    const quickTags = document.createElement('div');
    quickTags.className = 'quick-tags';
    const currentSet = new Set(drawing.tags || []);
    for (const tag of allTags.filter((t) => !currentSet.has(t)).slice(0, 8)) {
      const qBtn = document.createElement('button');
      qBtn.type = 'button';
      qBtn.className = 'quick-tag-btn';
      qBtn.textContent = `+ #${tag}`;
      qBtn.addEventListener('click', () => {
        if (!drawing.tags.includes(tag)) {
          drawing.tags.push(tag);
          tagsInput.value = drawing.tags.join(', ');
          markDirty(true);
          renderDrawings(video);
        }
      });
      quickTags.appendChild(qBtn);
    }
    if (quickTags.childElementCount > 0) tagsField.appendChild(quickTags);

    fieldsCol.append(topRow, descField, tagsField);
    card.append(mediaCol, fieldsCol);
    els.drawingsEditorList.appendChild(card);
  });
}

function renderAll() {
  renderSidebar();
  renderWorkspace();
}

/* ---------- Adding drawings (picker & drag-drop) ---------- */
async function handleNewDrawingFiles(fileList) {
  const video = getSelectedVideo();
  if (!video) return;
  const files = [...fileList].filter((f) => f.type.startsWith('image/'));
  if (files.length === 0) return;

  for (const file of files) {
    const { base64, previewUrl } = await fileToBase64(file);
    const ext = extFromFile(file);
    const stamp = Date.now() + Math.floor(Math.random() * 1000);
    const relPath = `assets/drawings/${video.id}/${video.id}_${stamp}.${ext}`;
    const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();

    state.pendingUploads.set(relPath, { base64, previewUrl });
    video.drawings.push({
      id: `${video.id}-${stamp}`,
      title: baseName || 'Новый рисунок',
      description: '',
      timestamp: 0,
      timestampText: '00:00',
      image: relPath,
      tags: [],
    });
  }

  markDirty(true);
  renderAll();
  showToast(`Добавлено рисунков: ${files.length}. Укажи названия и таймкоды!`, 'ok');
}

els.addDrawingFiles.addEventListener('change', async () => {
  if (els.addDrawingFiles.files?.length) {
    await handleNewDrawingFiles(els.addDrawingFiles.files);
    els.addDrawingFiles.value = '';
  }
});

els.drawingDropzone.addEventListener('dragover', (e) => {
  e.preventDefault();
  els.drawingDropzone.classList.add('is-dragover');
});
els.drawingDropzone.addEventListener('dragleave', () => {
  els.drawingDropzone.classList.remove('is-dragover');
});
els.drawingDropzone.addEventListener('drop', async (e) => {
  e.preventDefault();
  els.drawingDropzone.classList.remove('is-dragover');
  if (e.dataTransfer?.files?.length) {
    await handleNewDrawingFiles(e.dataTransfer.files);
  }
});

/* ---------- Video metadata bindings ---------- */
els.vidTitle.addEventListener('input', () => {
  const v = getSelectedVideo();
  if (!v) return;
  v.title = els.vidTitle.value;
  markDirty(true);
  renderSidebar();
});
els.vidUrl.addEventListener('input', () => {
  const v = getSelectedVideo();
  if (!v) return;
  v.url = els.vidUrl.value.trim();
  markDirty(true);
});
els.vidChannel.addEventListener('input', () => {
  const v = getSelectedVideo();
  if (!v) return;
  v.channel = els.vidChannel.value.trim();
  markDirty(true);
});
els.vidDate.addEventListener('change', () => {
  const v = getSelectedVideo();
  if (!v) return;
  v.uploadDate = els.vidDate.value;
  markDirty(true);
});
els.vidDuration.addEventListener('input', () => {
  const v = getSelectedVideo();
  if (!v) return;
  v.duration = els.vidDuration.value.trim();
  markDirty(true);
  renderSidebar();
});

els.vidThumbFile.addEventListener('change', async () => {
  const v = getSelectedVideo();
  const file = els.vidThumbFile.files?.[0];
  if (!v || !file) return;
  const { base64, previewUrl } = await fileToBase64(file);
  const ext = extFromFile(file);
  const relPath = `assets/thumbs/${v.id}.${ext}`;
  v.thumbnail = relPath;
  state.pendingUploads.set(relPath, { base64, previewUrl });
  markDirty(true);
  renderAll();
  els.vidThumbFile.value = '';
  showToast('Превью ролика обновлено', 'info');
});

els.btnMoveVidUp.addEventListener('click', () => {
  const v = getSelectedVideo();
  const i = state.data.videos.indexOf(v);
  if (i > 0) {
    [state.data.videos[i - 1], state.data.videos[i]] = [state.data.videos[i], state.data.videos[i - 1]];
    markDirty(true);
    renderAll();
  }
});

els.btnMoveVidDown.addEventListener('click', () => {
  const v = getSelectedVideo();
  const i = state.data.videos.indexOf(v);
  if (i >= 0 && i < state.data.videos.length - 1) {
    [state.data.videos[i + 1], state.data.videos[i]] = [state.data.videos[i], state.data.videos[i + 1]];
    markDirty(true);
    renderAll();
  }
});

els.btnDeleteVideo.addEventListener('click', async () => {
  const v = getSelectedVideo();
  if (!v) return;
  const ok = await confirmAction(`Удалить ролик «${v.title}» и все его рисунки (${v.drawings.length}) из архива?`);
  if (!ok) return;
  const idx = state.data.videos.indexOf(v);
  if (v.thumbnail && v.thumbnail.startsWith('assets/')) {
    state.pendingDeletions.add(v.thumbnail);
  }
  for (const d of v.drawings || []) {
    if (d.image && d.image.startsWith('assets/')) {
      state.pendingDeletions.add(d.image);
    }
    state.pendingUploads.delete(d.image);
  }
  state.pendingUploads.delete(v.thumbnail);
  state.data.videos.splice(idx, 1);
  state.selectedVideoId = state.data.videos[0]?.id ?? null;
  markDirty(true);
  renderAll();
});

/* ---------- Add Video modal ---------- */
els.btnAddVideo.addEventListener('click', () => {
  els.addVideoForm.reset();
  els.newVidChannel.value = 'Anton Vlasov';
  els.newVidDate.value = new Date().toISOString().slice(0, 10);
  els.addVideoDialog.showModal();
});
els.closeAddVideo.addEventListener('click', () => els.addVideoDialog.close());
els.cancelAddVideo.addEventListener('click', () => els.addVideoDialog.close());

els.addVideoForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = parseYouTubeId(els.newVidUrl.value);
  if (!id) {
    showToast('Не удалось распознать ID видео из ссылки YouTube', 'err');
    return;
  }
  if (state.data.videos.some((v) => v.id === id)) {
    state.selectedVideoId = id;
    els.addVideoDialog.close();
    renderAll();
    showToast('Этот ролик уже есть в архиве — открыл его', 'info');
    return;
  }

  let thumbnail = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
  const thumbFile = els.newVidThumb.files?.[0];
  if (thumbFile) {
    const { base64, previewUrl } = await fileToBase64(thumbFile);
    const ext = extFromFile(thumbFile);
    thumbnail = `assets/thumbs/${id}.${ext}`;
    state.pendingUploads.set(thumbnail, { base64, previewUrl });
  }

  state.data.videos.unshift({
    id,
    title: els.newVidTitle.value.trim(),
    channel: els.newVidChannel.value.trim() || 'Anton Vlasov',
    url: `https://youtu.be/${id}`,
    uploadDate: els.newVidDate.value || new Date().toISOString().slice(0, 10),
    duration: els.newVidDuration.value.trim() || '',
    thumbnail,
    drawings: [],
  });

  state.selectedVideoId = id;
  markDirty(true);
  els.addVideoDialog.close();
  renderAll();
  showToast('Ролик добавлен! Теперь загрузи в него рисунки', 'ok');
});

/* ---------- GitHub Settings modal ---------- */
els.btnGhSettings.addEventListener('click', openGhDialog);
els.closeGhDialog.addEventListener('click', () => els.ghDialog.close());
els.cancelGhDialog.addEventListener('click', () => els.ghDialog.close());

els.btnClearToken.addEventListener('click', () => {
  const cfg = loadGhConfig();
  cfg.token = '';
  saveGhConfig(cfg);
  els.ghToken.value = '';
  showToast('Токен удалён из браузера', 'info');
});

els.ghForm.addEventListener('submit', (e) => {
  e.preventDefault();
  saveGhConfig({
    owner: els.ghOwner.value.trim() || 'Lasckuer',
    repo: els.ghRepo.value.trim() || 'pitersky-paint',
    branch: els.ghBranch.value.trim() || 'main',
    token: els.ghToken.value.trim(),
  });
  els.ghDialog.close();
  showToast('Настройки GitHub сохранены локально в браузере', 'ok');
});

/* ---------- Save locally (npm run serve) ---------- */
async function detectLocalApi() {
  if (location.protocol === 'file:') return;
  try {
    const res = await fetch('/api/ping', { cache: 'no-store' });
    if (res.ok) {
      const json = await res.json();
      if (json.local) {
        state.localApiAvailable = true;
        els.btnSaveLocal.hidden = false;
      }
    }
  } catch {}
}

function getEffectiveDeletions() {
  const referenced = new Set();
  for (const v of state.data.videos) {
    if (v.thumbnail) referenced.add(v.thumbnail);
    for (const d of v.drawings || []) {
      if (d.image) referenced.add(d.image);
    }
  }
  return [...state.pendingDeletions].filter(
    (p) => p.startsWith('assets/') && !referenced.has(p) && !state.pendingUploads.has(p)
  );
}

els.btnSaveLocal.addEventListener('click', async () => {
  els.btnSaveLocal.disabled = true;
  try {
    state.data.meta.updatedAt = new Date().toISOString().slice(0, 10);
    const uploads = [...state.pendingUploads.entries()].map(([path, { base64 }]) => ({ path, base64 }));
    const deletions = getEffectiveDeletions();
    const res = await fetch('/api/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ gallery: state.data, uploads, deletions }),
    });
    const out = await res.json();
    if (!res.ok || !out.ok) throw new Error(out.error || `HTTP ${res.status}`);
    state.pendingUploads.clear();
    state.pendingDeletions.clear();
    markDirty(false);
    renderAll();
    showToast(`Сохранено локально (загружено: ${out.savedUploads}, удалено: ${deletions.length})`, 'ok');
  } catch (err) {
    showToast(`Ошибка локального сохранения: ${escapeHtml(err.message)}`, 'err', 6000);
  } finally {
    els.btnSaveLocal.disabled = false;
  }
});

/* ---------- Publish directly to GitHub in 1 atomic commit ---------- */
async function ghApi(cfg, endpoint, options = {}) {
  const res = await fetch(`https://api.github.com/repos/${cfg.owner}/${cfg.repo}${endpoint}`, {
    ...options,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${cfg.token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch {}
  if (!res.ok) {
    throw new Error(json?.message || `GitHub HTTP ${res.status}`);
  }
  return json;
}

els.btnPublishGh.addEventListener('click', async () => {
  const cfg = loadGhConfig();
  if (!cfg.token) {
    openGhDialog();
    showToast('Укажи GitHub Token для публикации правок на сайт', 'info');
    return;
  }

  els.btnPublishGh.disabled = true;
  const origText = els.btnPublishGh.textContent;
  els.btnPublishGh.textContent = 'Публикуем...';

  try {
    state.data.meta.updatedAt = new Date().toISOString().slice(0, 10);
    const jsonText = JSON.stringify(state.data, null, 2) + '\n';
    const jsText = `window.GALLERY_DATA = ${jsonText.trimEnd()};\n`;

    // 1. Get HEAD commit & base tree
    const refData = await ghApi(cfg, `/git/ref/heads/${encodeURIComponent(cfg.branch)}`);
    const headSha = refData.object.sha;
    const headCommit = await ghApi(cfg, `/git/commits/${headSha}`);
    const baseTreeSha = headCommit.tree.sha;

    const treeEntries = [];

    // 2. Upload pending binary images as blobs
    for (const [relPath, { base64 }] of state.pendingUploads.entries()) {
      const blob = await ghApi(cfg, '/git/blobs', {
        method: 'POST',
        body: JSON.stringify({ content: base64, encoding: 'base64' }),
      });
      treeEntries.push({
        path: `site/${relPath.replace(/^\/+/, '')}`,
        mode: '100644',
        type: 'blob',
        sha: blob.sha,
      });
    }

    // 2.5 Remove deleted local asset files if they exist in repo
    const deletions = getEffectiveDeletions();
    if (deletions.length > 0) {
      const fullTree = await ghApi(cfg, `/git/trees/${baseTreeSha}?recursive=1`);
      const existingPaths = new Set((fullTree.tree || []).map((t) => t.path));
      for (const relPath of deletions) {
        const repoPath = `site/${relPath.replace(/^\/+/, '')}`;
        if (existingPaths.has(repoPath)) {
          treeEntries.push({
            path: repoPath,
            mode: '100644',
            type: 'blob',
            sha: null,
          });
        }
      }
    }

    // 3. Upload gallery.json and gallery-data.js
    const [jsonBlob, jsBlob] = await Promise.all([
      ghApi(cfg, '/git/blobs', {
        method: 'POST',
        body: JSON.stringify({ content: jsonText, encoding: 'utf-8' }),
      }),
      ghApi(cfg, '/git/blobs', {
        method: 'POST',
        body: JSON.stringify({ content: jsText, encoding: 'utf-8' }),
      }),
    ]);

    treeEntries.push(
      { path: 'site/data/gallery.json', mode: '100644', type: 'blob', sha: jsonBlob.sha },
      { path: 'site/data/gallery-data.js', mode: '100644', type: 'blob', sha: jsBlob.sha }
    );

    // 4. Create new tree & commit
    const newTree = await ghApi(cfg, '/git/trees', {
      method: 'POST',
      body: JSON.stringify({ base_tree: baseTreeSha, tree: treeEntries }),
    });

    const totalDrawings = state.data.videos.reduce((s, v) => s + v.drawings.length, 0);
    const commit = await ghApi(cfg, '/git/commits', {
      method: 'POST',
      body: JSON.stringify({
        message: `content: update gallery (${state.data.videos.length} videos, ${totalDrawings} drawings)`,
        tree: newTree.sha,
        parents: [headSha],
      }),
    });

    // 5. Advance branch ref
    await ghApi(cfg, `/git/refs/heads/${encodeURIComponent(cfg.branch)}`, {
      method: 'PATCH',
      body: JSON.stringify({ sha: commit.sha }),
    });

    state.pendingUploads.clear();
    state.pendingDeletions.clear();
    markDirty(false);
    renderAll();

    const commitUrl = `https://github.com/${cfg.owner}/${cfg.repo}/commit/${commit.sha}`;
    showToast(
      `Опубликовано! <a href="${commitUrl}" target="_blank" rel="noopener noreferrer">Открыть коммит</a> · сайт обновится через ~25 сек.`,
      'ok',
      8000
    );
  } catch (err) {
    showToast(`Ошибка GitHub: ${escapeHtml(err.message)}`, 'err', 7000);
  } finally {
    els.btnPublishGh.disabled = false;
    els.btnPublishGh.textContent = origText;
  }
});

/* ---------- Export JSON ---------- */
els.btnExport.addEventListener('click', () => {
  state.data.meta.updatedAt = new Date().toISOString().slice(0, 10);
  const blob = new Blob([JSON.stringify(state.data, null, 2) + '\n'], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'gallery.json';
  a.click();
  URL.revokeObjectURL(a.href);
  showToast('Файл gallery.json скачан', 'ok');
});

/* ---------- Password Auth Gate (PBKDF2-SHA256) ---------- */
function getAuthConfig() {
  const cfg = window.ADMIN_AUTH_CONFIG || {};
  return {
    iterations: Number(cfg.iterations) || 200000,
    salt: String(cfg.salt || '').trim(),
    hash: String(cfg.hash || '').trim().toLowerCase(),
  };
}

function timingSafeHexEqual(a, b) {
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function derivePbkdf2Hex(password, salt, iterations) {
  if (!window.crypto?.subtle) {
    throw new Error('Web Crypto доступен только на HTTPS или http://127.0.0.1 (запусти npm run serve)');
  }
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: enc.encode(salt), iterations, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function unlockWorkspace() {
  els.authGate.hidden = true;
  els.adminHeader.hidden = false;
  els.adminMain.hidden = false;
  if (!state.initialized) {
    state.initialized = true;
    await initWorkspace();
  }
}

function lockWorkspace() {
  try { sessionStorage.removeItem(AUTH_SESSION_KEY); } catch {}
  els.adminHeader.hidden = true;
  els.adminMain.hidden = true;
  els.authGate.hidden = false;
  els.authPassword.value = '';
  els.authError.hidden = true;
  els.authPassword.focus();
}

els.btnLogout.addEventListener('click', lockWorkspace);

els.authForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const cfg = getAuthConfig();
  if (!cfg.salt || !cfg.hash) return;

  els.authError.hidden = true;
  els.authSubmit.disabled = true;
  const orig = els.authSubmit.textContent;
  els.authSubmit.textContent = 'Проверяем...';

  try {
    const derived = await derivePbkdf2Hex(els.authPassword.value, cfg.salt, cfg.iterations);
    if (timingSafeHexEqual(derived, cfg.hash)) {
      try { sessionStorage.setItem(AUTH_SESSION_KEY, cfg.hash); } catch {}
      els.authPassword.value = '';
      await unlockWorkspace();
    } else {
      await new Promise((r) => setTimeout(r, 600));
      els.authError.textContent = 'Неверный пароль.';
      els.authError.hidden = false;
      els.authPassword.select();
    }
  } catch (err) {
    els.authError.textContent = err.message;
    els.authError.hidden = false;
  } finally {
    els.authSubmit.disabled = false;
    els.authSubmit.textContent = orig;
  }
});

/* ---------- Bootstrap ---------- */
async function initWorkspace() {
  await detectLocalApi();
  if (location.protocol !== 'file:') {
    try {
      const res = await fetch(`data/gallery.json?t=${Date.now()}`, { cache: 'no-store' });
      if (res.ok) state.data = await res.json();
    } catch {}
  }
  if (!state.data && window.GALLERY_DATA) {
    state.data = structuredClone(window.GALLERY_DATA);
  }
  if (!state.data) {
    state.data = { meta: { siteTitle: 'Питерский Paint', channels: [] }, videos: [] };
  }
  state.selectedVideoId = state.data.videos[0]?.id ?? null;
  renderAll();
}

async function boot() {
  const cfg = getAuthConfig();
  if (!cfg.salt || !cfg.hash) {
    els.authUnconfigured.hidden = false;
    els.authInputWrap.hidden = true;
    els.authSubmit.hidden = true;
    els.authSubtitle.textContent = 'Доступ закрыт до установки пароля.';
    return;
  }

  let savedSession = '';
  try { savedSession = sessionStorage.getItem(AUTH_SESSION_KEY) || ''; } catch {}
  if (savedSession && timingSafeHexEqual(savedSession, cfg.hash)) {
    await unlockWorkspace();
  } else {
    els.authPassword.focus();
  }
}

boot();
