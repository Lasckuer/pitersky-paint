import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const siteDir = path.join(root, 'site');
const galleryPath = path.join(siteDir, 'data', 'gallery.json');
const galleryJsPath = path.join(siteDir, 'data', 'gallery-data.js');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'work', 'extracted-manifest.json'), 'utf8'));
const gallery = JSON.parse(fs.readFileSync(galleryPath, 'utf8'));

// Curated, visually verified titles, descriptions, and tags for all 42 kept finished drawings
const curated = {
  'yEGtuiPGS18-1922': {
    title: 'Автомобиль с гигантским чудовищем на крыше',
    description: 'Схематичный рисунок внедорожника с огромным существом, растянувшимся прямо на крыше машины.',
    tags: ['транспорт', 'ждули', 'схема', 'монстры'],
  },
  '5S97UByQ9_M-2490': {
    title: 'Приключения на Амазонке: крокодил в пальто и река',
    description: 'Большая составная сцена в Paint: крокодил в пальто у знака, лица путников, сплав по Амазонке и аллигатор в реке.',
    tags: ['амазонка', 'животные', 'крокодил', 'комикс', 'выживание'],
  },
  'L8gim8vOyhQ-1530': {
    title: 'Бродяга с мешком, карлики и упаковка «Tru Mao»',
    description: 'Разбор сомнительных товаров из продуктовых магазинов: колоритный персонаж с мешком, двое мелких героев, вешалка и коробка с надписью «Tru Mao».',
    tags: ['продукты', 'магазины', 'персонажи', 'комикс'],
  },
  'L8gim8vOyhQ-2795': {
    title: 'Подпольный завод «FENLANDI»',
    description: 'Схема «элитного» производства в цеху под вывеской FENLANDI с перегонными аппаратами, колбами, трубами и двумя технологами.',
    tags: ['продукты', 'магазины', 'схема', 'производство'],
  },
  'L8gim8vOyhQ-3251': {
    title: 'Схема разлива «Lager Zover»',
    description: 'Инженерная схема подачи напитка через трубы прямо к крану и кружке с надписью «lager zover».',
    tags: ['продукты', 'схема', 'производство', 'магазины'],
  },
  'L8gim8vOyhQ-4067': {
    title: 'Дегустация «Lager Zover» крупным планом',
    description: 'Крупный план системы «lager zover» и персонажа, в ужасе закрывающего лицо ладонью.',
    tags: ['продукты', 'персонажи', 'магазины', 'мем'],
  },
  'G-QfGpy0oIU-2366': {
    title: 'Двухпанельный комикс про Toyoko Kids',
    description: 'Две сцены про японскую тусовку: тощий персонаж с палкой и толпой на земле слева и суровый надзиратель в плаще справа.',
    tags: ['япония', 'комикс', 'персонажи'],
  },
  'fPhKhCqwY_A-2893': {
    title: 'Индийский поезд: решётка, золотые цепи и «$$$»',
    description: 'Цветной финальный шедевр про 80 часов в индийском поезде: пассажир за решёткой в золотой цепи, мысли о деньгах и бесконечные рельсы со шпалами.',
    tags: ['индия', 'поезд', 'комикс', 'персонажи', 'цветной'],
  },
  'hLf5zc9rQ4U-2326': {
    title: 'Круг недовольных судей и чудовище в центре',
    description: 'Пятеро хмурых персонажей в рясах окружили существо с клешнями и вытянутым кулаком в центре комнаты.',
    tags: ['продукты', 'магазины', 'персонажи', 'мем'],
  },
  'hLf5zc9rQ4U-2601': {
    title: 'Портрет кудрявого дегустатора с пальцем',
    description: 'Лаконичный портрет кудрявого персонажа со скептичным взглядом и поднятым пальцем.',
    tags: ['продукты', 'персонажи', 'портрет'],
  },
  'f8NLCZAeoXs-3959': {
    title: 'Секта «Дружбодом»: чилл на диване среди бутылок',
    description: 'Детальная картина быта секты зумеров: развалившийся на диване персонаж среди пустых бутылок, дымящееся ведро слева и кричащие сожители по бокам.',
    tags: ['секта', 'тикток', 'персонажи', 'комикс'],
  },
  'YL2MAqrgPqo-3521': {
    title: 'Адская квартира в Японии (тёмный Paint)',
    description: 'Рисунок в тёмной теме Paint поверх схемы японской квартиры: куча лиц и персонаж у шкафа.',
    tags: ['япония', 'криминал', 'схема', 'тёмный-paint'],
  },
  'QzXq_E8Odcc-800': {
    title: 'Альпинисты тащат вертолёт/палатку в горах',
    description: 'Три перекошенных от усилий человечка на склоне пытаются удержать конструкцию во время восхождения.',
    tags: ['горы', 'выживание', 'персонажи', 'комикс'],
  },
  'QzXq_E8Odcc-3389': {
    title: 'Боец в горах с двумя огромными щитами',
    description: 'Герой, разводящий в стороны два гигантских щита или снежных щитка прямо посреди склона.',
    tags: ['горы', 'персонажи', 'выживание'],
  },
  'tL4fffreU5g-1728': {
    title: 'Батискаф «Титан» внутри морского гиганта',
    description: 'Схема погружения батискафа «Titan» с крошечными пассажирами внутри, окружённого гигантским морским существом.',
    tags: ['титан', 'море', 'схема', 'транспорт'],
  },
  'tL4fffreU5g-2133': {
    title: 'Подводный куб на тросе',
    description: 'Инженерный чертёж подводной камеры-куба с иллюминаторами, опущенной на глубину.',
    tags: ['титан', 'море', 'схема'],
  },
  'Q9VUJoSwunQ-2055': {
    title: 'Армия человечков на переправе',
    description: 'Целое войско одинаковых клонов-человечков, идущих строем над крокодилом.',
    tags: ['африка', 'выживание', 'персонажи', 'армия'],
  },
  'Q9VUJoSwunQ-2446': {
    title: 'Четыре версии пропажи (схема 1–4)',
    description: 'Пронумерованная доска версий: 1 — толпа, 2 — джентльмен в цилиндре (обведён красным!), 3 — голова-пружина, 4 — похищение НЛО.',
    tags: ['африка', 'схема', 'нло', 'комикс', 'персонажи'],
  },
  'AGK5pAwmiO8-1873': {
    title: 'Кролик-работник у грузовика «Светофора»',
    description: 'Суровый антропоморфный заяц-грузчик в комбинезоне рядом с открытой фурой разгрузки.',
    tags: ['светофор', 'магазины', 'животные', 'персонажи'],
  },
  'h7mcIPxneUE-2036': {
    title: 'Две девушки на пляжном коврике',
    description: 'Две героини, болтающие ногами лёжа на пляжном пледе.',
    tags: ['персонажи', 'шоу'],
  },
  '4S4-eLtzTMw-2716': {
    title: 'Мозг в маске с плёткой и бородатый медведь',
    description: 'Сюрреалистичный рисунок мозга в чёрной маске супергероя с плёткой и вставленным рядом стикером бородатого медведя в очках.',
    tags: ['utopia', 'персонажи', 'мем', 'животные'],
  },
  '2jABpTZjwfY-2609': {
    title: 'Рука, с силой жмущая на кнопку вызова',
    description: 'Детальный рисунок руки, с размаху бьющей по настольному звонку-кнопке на стойке ПВЗ.',
    tags: ['пвз', 'схема', 'мем'],
  },
  '_0iGHGxB4KI-1780': {
    title: 'Морские крабы и длинноволосый воин с сияющим мечом',
    description: 'Большое полотно про тайну 20 ног в море: гигантские крабы сверху, бородатый герой со сверкающим тесаком и второй портрет справа.',
    tags: ['море', 'криминал', 'персонажи', 'животные'],
  },
  '_mpMlU90qCc-3444': {
    title: 'Космический флот, змея, ракета и зелёное облако',
    description: 'Эпическая многослойная схема из выпуска про космонавтов: строй космических кораблей, ракета на тросе, змея, стрелки и загадочное зелёное облако поверх фото.',
    tags: ['космос', 'схема', 'фантастика', 'комикс'],
  },
  '5tvXiIzVFX4-607': {
    title: 'Советские полярники в Антарктиде и монстр',
    description: 'Сцена на базе СССР в Антарктиде: самолёт с пропеллером, флаг «СССР», полярник и вылезшее из-подо льда чудовище.',
    tags: ['антарктида', 'монстры', 'схема', 'история'],
  },
  '5tvXiIzVFX4-2395': {
    title: 'Биплан против антарктического чудовища',
    description: 'Вторая сцена из архивов КГБ: самолётик в воздухе и гигантский зубастый монстр снизу.',
    tags: ['антарктида', 'монстры', 'транспорт'],
  },
  'QWVNPJxVvbM-998': {
    title: 'Листовка «ПАРУС — дурачок НЕ ВПУСКАЙ!»',
    description: 'Нарисованный в Paint ориентировочный плакат с портретом, рыбой в углу и кричащими подписями «ПАРУС», «дурачок НЕ» и «ВПУСКАЙ!».',
    tags: ['япония', 'криминал', 'портрет', 'мем'],
  },
  'QWVNPJxVvbM-1389': {
    title: 'Разборка с мечом рядом с плакатом',
    description: 'Продолжение полотна из выпуска про Сагамихару: сцена с фигурой с мечом и перепуганным персонажем под прожекторами.',
    tags: ['япония', 'криминал', 'комикс'],
  },
  'QWVNPJxVvbM-2534': {
    title: 'Схема тайника под полом (60 см × 125 см)',
    description: 'Редактирование чертежа убежища в тёмной теме Paint с подрисованным рыжим человечком внутри тесного короба.',
    tags: ['япония', 'схема', 'тёмный-paint', 'фотожаба'],
  },
  'x8jkEc-huiE-715': {
    title: 'Гигантский зомби-комар с вейпом',
    description: 'Карикатурное крылатое чудовище с сигаретой/вейпом и сгорбленный персонаж рядом на фоне окурков.',
    tags: ['япония', 'монстры', 'персонажи', 'мем'],
  },
  '3CfDxIwTKr8-1127': {
    title: 'Фургон на улице дома-помойки',
    description: 'Схематичный рисунок микроавтобуса с молнией на лобовом стекле на дороге мимо прохожих.',
    tags: ['япония', 'транспорт', 'схема'],
  },
  '3CfDxIwTKr8-2549': {
    title: 'Качок в очках и супер-таракан «ПОМОЙКА»',
    description: 'Брутальный качок в стиле Дюка Нюкема с тараканом на плече и увеличенной лупой схемой самого таракана с подписью «ПОМОЙКА».',
    tags: ['япония', 'персонажи', 'животные', 'мем'],
  },
  'ZblAyWjJ5N4-5803': {
    title: 'Узкий дом-свечка с птичкой и деревом',
    description: 'Фотография невероятно узкого дома, вставленная в Paint и дополненная дорисованным деревом, птичкой и пейзажем.',
    tags: ['фотожаба', 'дом', 'шоу'],
  },
  'tC1aqfJBj58-1384': {
    title: 'Энергетический вампир на диване с пультом',
    description: 'Дракула в плаще с высоким воротником, вальяжно развалившийся на диване с пультом от телевизора.',
    tags: ['вампир', 'персонажи', 'шоу', 'мем'],
  },
  '3KiEHfy2NnM-1211': {
    title: 'Гигантский таракан в комнате с телевизором',
    description: 'Огромный таракан посреди захламлённой японской квартиры рядом с телевизором и люстрой.',
    tags: ['япония', 'животные', 'тикток', 'схема'],
  },
  '3KiEHfy2NnM-1994': {
    title: 'Стримерша за столом с тараканом в клетке',
    description: 'Девушка-тиктокерша за компьютерным столом, у которой прямо в клетке сидит питомец-таракан.',
    tags: ['япония', 'тикток', 'персонажи', 'животные'],
  },
  'XgKanaPyXQY-2155': {
    title: 'Троица карикатурных персонажей и птица',
    description: 'Три забавных персонажа рядом — человек в кепке, большая птица и зверёк справа.',
    tags: ['персонажи', 'животные', 'шоу'],
  },
  'YnkPZK42aUk-2638': {
    title: 'Классика Windows 10 Paint: медведь, олень-червь и крокодил с телефоном',
    description: 'Винтажный рисунок из выпуска «Опасных связей» в классическом Windows 10 Paint: улыбающийся мишка, грустный олень в шапке и крокодил со смартфоном.',
    tags: ['опасные-связи', 'классика', 'животные', 'персонажи'],
  },
  'uKBhRQpGI94-1105': {
    title: 'Маг, гном и пещерный тролль',
    description: 'Фэнтезийная сцена в Paint с ролика Юлика: волшебник с посохом, бородатый гном и зубастый монстр в пещере.',
    tags: ['юлик', 'фэнтези', 'персонажи', 'монстры'],
  },
  'ZJAGVbx3S7U-1162': {
    title: 'Стол с микроскопическими человечками (Пятёрочка)',
    description: 'Изометрический рисунок комнаты и обеденного стола с крошечными персонажами вокруг него.',
    tags: ['юлик', 'пятёрочка', 'магазины', 'схема'],
  },
  'BfvghVYhTm0-700': {
    title: 'Античный храм с колоннами и гигантский дух (FixPrice)',
    description: 'Четыре античные колонны у входа в зал и возвышающееся над ними огромное бородатое существо.',
    tags: ['юлик', 'fixprice', 'магазины', 'персонажи'],
  },
  '2MRAxMZ-D1Y-5432': {
    title: 'Человек с крошечным шахтёром с киркой внутри',
    description: 'Символичный рисунок огромного силуэта в ауре, внутри груди которого сидит маленький человечек с киркой.',
    tags: ['юлик', 'персонажи', 'шоу', 'мем'],
  },
};

const existingById = new Map(gallery.videos.map((v) => [v.id, v]));
const keepImages = new Set();

// Preserve existing videos' images
for (const v of gallery.videos) {
  for (const d of v.drawings) keepImages.add(d.image);
}

let addedVideos = 0;
let addedDrawings = 0;

for (const m of Object.values(manifest)) {
  if (!m || m.error || existingById.has(m.id)) continue;
  const drawings = [];
  for (const d of m.drawings || []) {
    const meta = curated[d.id];
    if (!meta) continue;
    const fullImg = path.join(siteDir, d.image);
    if (!fs.existsSync(fullImg)) continue;
    keepImages.add(d.image);
    drawings.push({
      id: d.id,
      title: meta.title,
      description: meta.description,
      timestamp: d.timestamp,
      timestampText: d.timestampText,
      image: d.image,
      tags: meta.tags,
    });
    addedDrawings++;
  }
  if (drawings.length === 0) continue;

  const localThumb = `assets/thumbs/${m.id}.jpg`;
  const thumb = fs.existsSync(path.join(siteDir, localThumb))
    ? localThumb
    : `https://i.ytimg.com/vi/${m.id}/hqdefault.jpg`;

  gallery.videos.push({
    id: m.id,
    title: m.title.trim(),
    channel: m.channel,
    url: m.url,
    uploadDate: m.uploadDate,
    duration: m.duration,
    thumbnail: thumb,
    drawings,
  });
  addedVideos++;
}

// Sort newest videos first
gallery.videos.sort((a, b) => (b.uploadDate || '').localeCompare(a.uploadDate || ''));
gallery.meta.updatedAt = new Date().toISOString().slice(0, 10);

// Clean up any rejected/duplicate intermediate drawing files in site/assets/drawings
const drawingsRoot = path.join(siteDir, 'assets', 'drawings');
let removedUnused = 0;
for (const dir of fs.readdirSync(drawingsRoot)) {
  const fullDir = path.join(drawingsRoot, dir);
  if (!fs.statSync(fullDir).isDirectory()) continue;
  for (const file of fs.readdirSync(fullDir)) {
    const rel = `assets/drawings/${dir}/${file}`;
    if (!keepImages.has(rel)) {
      fs.unlinkSync(path.join(fullDir, file));
      removedUnused++;
    }
  }
}

const jsonText = JSON.stringify(gallery, null, 2) + '\n';
fs.writeFileSync(galleryPath, jsonText, 'utf8');
fs.writeFileSync(galleryJsPath, `window.GALLERY_DATA = ${jsonText.trimEnd()};\n`, 'utf8');

const totalDrawings = gallery.videos.reduce((s, v) => s + v.drawings.length, 0);
console.log(`Added ${addedVideos} videos (${addedDrawings} drawings) | Cleaned ${removedUnused} rejected frames`);
console.log(`Gallery total: ${gallery.videos.length} videos, ${totalDrawings} drawings`);
