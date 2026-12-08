# 🎨 Как добавить рисунки в архив «Питерский Paint»

Спасибо, что помогаешь пополнять коллекцию рисунков Юлика и Антона Власова!  
Добавить новые рисунки можно **двумя способами** — выбирай тот, который тебе удобнее.

---

## 📋 Требования к скриншотам

Чтобы вся галерея выглядела аккуратно и в одном качестве:
- **Разрешение:** полный кадр **16:9 в Full HD (1920×1080)**, формат `.jpg` (или `.png` / `.webp`).
- **Без интерфейса YouTube:** без полосы прокрутки, кнопок плеера и субтитров поверх рисунка.
- **Готовый рисунок:** бери финальный кадр — обычно за 1–2 секунды до того, как Paint закрывают или очищают холст.
- **Точный таймкод:** момент в формате `MM:SS` (и в секундах), чтобы клик открывал YouTube прямо на готовом рисунке.
- **Теги:** 2–5 коротких тегов в нижнем регистре (например: `роботы`, `чижик`, `схема`, `комикс`, `флешбэк`).

---

## Способ 1 — Самый простой (через GitHub Issues, без Git)

Если не хочешь возиться с Git и JSON — просто создай заявку:

1. Перейди во вкладку [**Issues → New Issue**](https://github.com/Lasckuer/pitersky-paint/issues/new/choose).
2. Выбери шаблон **«🎨 Предложить рисунки из видео»**.
3. Укажи:
   - ссылку на ролик YouTube;
   - таймкоды готовых рисунков (`MM:SS`);
   - названия, короткие описания и теги (по желанию);
   - прикрепи готовые скриншоты 1080p прямо в сообщение *(или просто скинь таймкоды — мы сами вырежем 1080p кадры!)*.
4. Нажми **Create** — после проверки рисунки появятся на сайте!

---

## Способ 2 — Через Pull Request (для тех, кто знает Git)

### Шаг 1. Сделай Fork и клонируй репозиторий
```bash
git clone https://github.com/<ТВОЙ_НИК>/pitersky-paint.git
cd pitersky-paint
```
*(Если хочешь воспользоваться встроенными скриптами автовырезки `yt-dlp` + `ffmpeg`, выполни `npm install` и `node scripts/setup-tools.mjs`.)*

### Шаг 2. Добавь изображения
Допустим, ID ролика на YouTube — `VIDEO_ID` (например, `9u5tDrZuuek` из `https://youtu.be/9u5tDrZuuek`):

1. **Превью ролика** (если этого видео ещё нет в архиве):
   ```text
   site/assets/thumbs/VIDEO_ID.jpg
   ```
   *(Либо можно указать прямую ссылку `https://i.ytimg.com/vi/VIDEO_ID/maxresdefault.jpg`.)*

2. **Скриншоты рисунков (1920×1080):**
   ```text
   site/assets/drawings/VIDEO_ID/VIDEO_ID_12m34s.jpg
   ```
   *(Через наш скрипт это делается в 1 команду: `node scripts/extract-hd.mjs VIDEO_ID 754`)*

### Шаг 3. Добавь запись в `site/data/gallery.json`
Открой `site/data/gallery.json` и добавь объект нового ролика в массив `"videos"` (или новый объект рисунка в `"drawings"` существующего ролика):

```json
{
  "id": "VIDEO_ID",
  "title": "НАЗВАНИЕ РОЛИКА НА YOUTUBE",
  "channel": "Anton Vlasov",
  "url": "https://youtu.be/VIDEO_ID",
  "uploadDate": "2026-01-15",
  "duration": "42:10",
  "thumbnail": "assets/thumbs/VIDEO_ID.jpg",
  "drawings": [
    {
      "id": "VIDEO_ID-754",
      "title": "Короткое название рисунка",
      "description": "Пара предложений о том, что изображено и что в этот момент обсуждали.",
      "timestamp": 754,
      "timestampText": "12:34",
      "image": "assets/drawings/VIDEO_ID/VIDEO_ID_12m34s.jpg",
      "tags": ["схема", "персонажи", "мем"]
    }
  ]
}
```

### Шаг 4. Синхронизируй данные и проверь локально
```bash
npm run sync
npm run serve
```
Открой `http://127.0.0.1:4173` и убедись, что карточка ролика, все картинки, теги и ссылки на таймкоды работают корректно.

### Шаг 5. Открой Pull Request
```bash
git checkout -b add-video-VIDEO_ID
git add site/assets/ site/data/gallery.json site/data/gallery-data.js
git commit -m "content: add drawings from VIDEO_ID"
git push origin add-video-VIDEO_ID
```
Затем открой **Pull Request** в ветку `main` репозитория `Lasckuer/pitersky-paint`.  
GitHub Actions автоматически проверит валидность JSON и наличие всех файлов изображений, а после принятия PR сайт обновится автоматически!

---

> ⚠️ **Важно:** Не добавляй в Pull Request файлы из `work/`, `tools/`, `node_modules/` и не меняй `site/admin-config.js`.
