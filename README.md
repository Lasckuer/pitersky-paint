<div align="center">

<img src="./assets/logo.svg" width="96" height="96" alt="Питерский Paint Logo" />

# Питерский Paint

**Фанатский архив шедевров Юлика и Антона Власова в Full HD (1080p)**

Галерея по роликам · Точные таймкоды YouTube · Поиск и теги · Две темы («Ночная студия» / «Холст Paint») · Автопоиск кадров на `yt-dlp` + `ffmpeg`

[**Открыть сайт**](https://piterskypaint.lkserv.ru) · [**Быстрый старт**](#-быстрый-старт) · [**Возможности**](#-все-возможности) · [**Добавить рисунки**](./CONTRIBUTING.md) · [**Скрипты и структура**](#-все-cli-скрипты-и-структура-проекта) · [**Лицензия**](#-дисклеймер-и-лицензия)

[![Live Site](https://img.shields.io/badge/site-piterskypaint.lkserv.ru-e63946?style=flat-square)](https://piterskypaint.lkserv.ru)
[![Deploy Pages](https://img.shields.io/github/actions/workflow/status/Lasckuer/pitersky-paint/pages.yml?style=flat-square&label=pages)](https://github.com/Lasckuer/pitersky-paint/actions/workflows/pages.yml)
[![Quality](https://img.shields.io/badge/frames-Full%20HD%201080p-f5b82e?style=flat-square)](#-все-возможности)
[![Zero Backend](https://img.shields.io/badge/backend-0%20%7C%20static%20site-7c4dff?style=flat-square)](#-быстрый-старт)
[![Contribute](https://img.shields.io/badge/PRs%20%26%20Issues-welcome-16a34a?style=flat-square)](./CONTRIBUTING.md)
[![License: All Rights Reserved](https://img.shields.io/badge/license-All%20Rights%20Reserved-1e293b?style=flat-square)](./LICENSE)

<br />

<img src="./assets/preview-collage.jpg" width="100%" alt="Превью коллекции Питерский Paint — Лев и Крот, Идеальная касса Чижика, ЖИЖИК и Робокоп Пятёрочки" />

<sub><i>Примеры вырезанных в 1080p кадров из архива: <b>«Лев и Крот»</b> · <b>«Идеальная касса Чижика»</b> · <b>«ЖИЖИК»</b> · <b>«Робот-полицейский Пятёрочки»</b>.</i></sub>

</div>

---

## 🔥 О проекте

| 🎨 Коллекция в 1080p | ⚡ Быстрый автопоиск кадров | 🌗 Две темы и 0 бэкенда |
| :--- | :--- | :--- |
| Каждый ролик оформлен отдельной карточкой с превью: клик открывает галерею готовых рисунков, а клик по таймкоду ведёт **прямо на нужную секунду YouTube**. | Скрипты сканируют часовые видео за **~10 секунд** по ключевым кадрам 360p и вырезают готовые рисунки в **1920×1080 напрямую из потока** — без скачивания гигабайтов видео. | Статический сайт на чистом HTML/CSS/JS без серверов и БД: работает и на **GitHub Pages**, и просто двойным кликом по `site/index.html` с переключением тем **«Ночная студия» ↔ «Холст Paint»**. |

---

## ⚡ Быстрый старт

### Открыть сайт локально

Достаточно открыть файл [`site/index.html`](./site/index.html) в браузере — все данные синхронизируются в `site/data/gallery-data.js`, поэтому галерея работает даже через `file://`.

Или запустить встроенный локальный сервер на `http://127.0.0.1:4173`:

```bash
git clone https://github.com/Lasckuer/pitersky-paint.git
cd pitersky-paint
npm run serve
```

---

## ✨ Все возможности

- **Галерея по роликам + режим «Все рисунки»** — переключение между карточками видео и общей лентой всех рисунков архива.
- **Полноэкранный просмотр (`<dialog>`)** — нативные модальные окна с навигацией стрелками (`←` / `→`), закрытием по `Esc` или клику по фону, скачиванием оригинала 1080p и прямой кнопкой перехода на таймкод YouTube.
- **Живой поиск и теги** — мгновенная фильтрация по названию рисунка, описанию, названию ролика, таймкодам и тегам (можно кликнуть по любому тегу прямо в карточке или лайтбоксе).
- **Две фирменные темы** — тёмная **«Ночная студия»** (фиолетово-каминные тона) и светлая **«Холст Paint»** с учётом системной темы ОС и сохранением выбора без мерцания при загрузке.
- **Закрытая админ-панель (по прямой ссылке и паролю)** — визуальное редактирование роликов и рисунков: загрузка/замена картинок (drag-and-drop), правка названий, описаний, тегов и таймкодов, изменение порядка, локальное сохранение (`npm run serve`) и публикация прямо на GitHub в 1 клик через Fine-grained PAT. Пароль хранится только в виде PBKDF2-SHA256 хеша (`npm run set-password`).
- **Автоматизация пополнения архива** — набор Node.js-скриптов на базе `yt-dlp` и `ffmpeg` для быстрого поиска сцен рисования, выгрузки контекста из русских субтитров и точечного извлечения Full HD кадров.
- **Готовый деплой на GitHub Pages** — workflow [`.github/workflows/pages.yml`](./.github/workflows/pages.yml) проверяет `gallery.json`, наличие всех картинок и автоматически публикует папку `site/`.

---

## 🤝 Хочешь помочь пополнить архив?

Любой желающий может предложить новые рисунки из роликов — **через GitHub Issues** (просто скинуть ссылку и таймкоды) или **через Pull Request**.  
Подробная пошаговая инструкция — в [**CONTRIBUTING.md**](./CONTRIBUTING.md).

---

## 🎬 Как добавить новые видео (для владельца и контрибьюторов)

> **Требования:** **Node.js 20+**

1. **Установи зависимости и скачай локальные `yt-dlp` + `ffmpeg`:**
   ```bash
   npm install
   node scripts/setup-tools.mjs
   ```
2. **Загрузи лёгкую 360p-версию видео, превью, метаданные и русские субтитры:**
   ```bash
   node scripts/fetch-videos.mjs https://youtu.be/VIDEO_ID_1 https://youtu.be/VIDEO_ID_2
   ```
3. **Прогони быстрый автопоиск сцен в Paint (генерирует контакт-листы с таймкодами в `work/scans/`):**
   ```bash
   node scripts/scan-paint.mjs
   ```
4. **Вырежи подтверждённые готовые рисунки в 1080p напрямую из YouTube:**
   ```bash
   node scripts/extract-hd.mjs VIDEO_ID 1300 2635
   ```
5. **Добавь записи в [`site/data/gallery.json`](./site/data/gallery.json) и синхронизируй бандл данных:**
   ```bash
   npm run sync
   ```

---

<details id="-все-cli-скрипты-и-структура-проекта">
<summary><b>🛠 Все CLI-скрипты и структура проекта</b></summary>

### Команды и скрипты

| Команда | Описание |
| :--- | :--- |
| `npm run serve` | Запустить локальный HTTP-сервер (`http://127.0.0.1:4173`) для папки `site/` |
| `npm run sync` | Синхронизировать `site/data/gallery.json` → `site/data/gallery-data.js` (для работы по `file://`) |
| `npm run set-password` | Задать или сменить пароль админ-панели (сохраняет PBKDF2-SHA256 хеш в `site/admin-config.js`) |
| `node scripts/setup-tools.mjs` | Скачать `tools/yt-dlp.exe` и проверить `ffmpeg-static` |
| `node scripts/fetch-videos.mjs <url...>` | Скачать 360p видео без звука, превью, `.info.json` и русские субтитры `.vtt` |
| `node scripts/scan-paint.mjs [id...]` | Двухэтапный детектор сцен Paint (ключевые кадры → 1 fps уточнение + контакт-листы) |
| `node scripts/list-channels.mjs [limit]` | Выгрузить список последних роликов с каналов Антона Власова и Юлика в `work/catalog.json` |
| `node scripts/discover-paint.mjs` | Быстрый автопоиск роликов с Paint по YouTube Storyboards (без скачивания видео!) |
| `node scripts/batch-extract.mjs` | Массовая вырезка финальных 1080p-кадров по найденным сценам Paint |
| `node scripts/extract-hd.mjs <id> <sec...>` | Точечно вырезать Full HD 1080p скриншоты по таймкодам прямо из потока |
| `node scripts/dump-meta.mjs` | Вывести краткие метаданные всех скачанных роликов |
| `node scripts/check-subs.mjs` | Найти упоминания рисунков и контекст в русских субтитрах |

### Структура проекта

```text
pitersky-paint/
├── .github/workflows/
│   └── pages.yml           # Валидация JSON/ассетов и автодеплой site/ на GitHub Pages
├── assets/
│   ├── logo.svg            # Логотип проекта
│   └── preview-collage.jpg # Коллаж-превью для README
├── scripts/
│   ├── setup-tools.mjs     # Установка локальных yt-dlp и ffmpeg
│   ├── fetch-videos.mjs    # Загрузка 360p + превью + метаданных + субтитров
│   ├── scan-paint.mjs      # Автопоиск готовых рисунков в Paint
│   ├── extract-hd.mjs      # Вырезка 1080p скриншотов по таймкодам
│   ├── subtitles.mjs       # Парсер WebVTT субтитров YouTube
│   ├── sync-data.mjs       # Генерация gallery-data.js из gallery.json
│   └── serve.mjs           # Нулевой по зависимостям локальный dev-сервер
├── site/
│   ├── index.html          # Главная страница галереи и модальные <dialog>
│   ├── admin.html          # Админ-панель для редактирования картинок и публикации на GitHub
│   ├── styles.css          # Стили, адаптивная сетка и 2 темы (light-dark)
│   ├── admin.css           # Стили админ-панели
│   ├── app.js              # Поиск, фильтрация по тегам, лайтбокс и темы
│   ├── admin.js            # Редактор карточек, загрузка фото, локальный save и GitHub API commit
│   ├── data/
│   │   ├── gallery.json    # База роликов, рисунков, таймкодов и тегов
│   │   └── gallery-data.js # Синхронизированная копия для запуска без сервера
│   └── assets/
│       ├── logo.svg        # Favicon сайта
│       ├── thumbs/         # Превью роликов YouTube
│       └── drawings/       # Вырезанные 1080p скриншоты рисунков по ID видео
├── package.json
└── LICENSE
```

</details>

---

## 🙏 Дисклеймер и лицензия

Неофициальный фанатский архив рисунков из роликов [**Антона Власова**](https://www.youtube.com/channel/UCb6mvPVS9hxJESNROQTnV4Q) и [**Юлика**](https://www.youtube.com/@JuliusSpeak). Все права на оригинальные видео и изображения принадлежат их авторам.

- Лицензия кода и оформления сайта: **All Rights Reserved** (`Copyright (c) 2026 Lasckuer`) — [LICENSE](./LICENSE). Просмотр и добавление рисунков через Issues / Pull Requests приветствуются ([CONTRIBUTING.md](./CONTRIBUTING.md)), копирование и перевыкладывание кода/дизайна без разрешения владельца запрещено.
