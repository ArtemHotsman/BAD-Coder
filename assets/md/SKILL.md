# SKILL.md — Технічні стандарти та патерни реалізації «BAD-Coder»

Цей файл описує конкретні технічні патерни, які повинні застосовуватися при розширенні та підтримці проєкту **BAD-Coder**.

## 1. Патерн роботи з `localStorage` (`storage.js`)

Будь-яке звернення до сховища браузера ізольоване. Прямі виклики `localStorage.getItem` або `localStorage.setItem` у `script.js` заборонені.

```
const PREFIX = "badCoder_";

function saveData(key, value) {
  localStorage.setItem(PREFIX + key, JSON.stringify(value));
}

function loadData(key, defaultValue) {
  const raw = localStorage.getItem(PREFIX + key);
  if (raw === null) return defaultValue;
  try {
    return JSON.parse(raw);
  } catch {
    return defaultValue;
  }
}

```

### Схема ключів бази даних

* `badCoder_activeTab` (`string`) — активна вкладка меню (`"profile"`, `"catalog"`, `"loadout"`, `"arena"`, `"records"`).

* `badCoder_profile` (`object | null`) — `{ nickname, stack, color, caffeine, motto }`.

* `badCoder_aiCatalog` (`Array<Object>`) — масив супротивників `{ id, name, category, difficulty, reward }`.

* `badCoder_tools` (`Array<Object>`) — арсенал утиліт гравця `{ id, name, bonus, level }`.

* `badCoder_activeSlots` (`Array<number>`) — масив `id` екіпірованих утиліт (макс. 3).

* `badCoder_tokens` (`number`) — поточний баланс токенів.

* `badCoder_leaderboard` (`Array<Object>`) — топ-10 результатів `{ name, mode, score, date }`.

* `badCoder_achievements` (`Array<string>`) — список розблокованих досягнень.

* `badCoder_settings` (`object`) — `{ theme, difficulty }`.

## 2. Патерн попереднього завантаження та рендеру PNG-спрайтів (`assets/`)

Усі 19 спрайтів завантажуються у кеш `SPRITES` при старті застосунку. Для збереження піксельної чіткості використовується `ctx.imageSmoothingEnabled = false`:

```
const SPRITE_FILES = [
  "p1_down", "p1_up", "p1_left", "p1_right",
  "gpt_down", "gpt_up", "gpt_left", "gpt_right",
  "copilot_down", "copilot_up", "copilot_left", "copilot_right",
  "boss_claude", "enemy_copilot",
  "firewall_1",
  "wall_server_1", "wall_server_2", "wall_server_3", "wall_server_4",
  "token_blue", "token_orange"
];

const SPRITES = {};

function preloadSprites() {
  SPRITE_FILES.forEach((name) => {
    const img = new Image();
    img.src = `assets/${name}.png`;
    SPRITES[name] = img;
  });
}

function drawSprite(ctx, name, x, y, w, h, fallbackFn) {
  ctx.imageSmoothingEnabled = false;
  const img = SPRITES[name];
  if (img && img.complete && img.naturalWidth > 0) {
    ctx.drawImage(img, x, y, w, h);
  } else if (fallbackFn) {
    fallbackFn();
  }
}

```

### Вибір напрямку спрайта (`getDirectionSuffix`)

```
function getDirectionSuffix(dx, dy) {
  if (Math.abs(dx) > Math.abs(dy)) {
    return dx < 0 ? "left" : "right";
  }
  return dy < 0 ? "up" : "down";
}

```

## 3. Патерн управління станами та життєвим циклом гри

* **Дельта часу (`dt`):** Усі переміщення ворогів, таймери та частинки розраховуються через `dt = Math.min(0.05, (timestamp - lastTime) / 1000)` для незалежності швидкості гри від частоти оновлення монітора (60Hz / 144Hz).

* **Очищення ресурсів:**

  * При виході з вкладки «Арена» або натисканні «Зупинити» викликається `stopGame()`, яка виконує `cancelAnimationFrame(game.rafId)` та `document.removeEventListener("keydown", handleGameKeyDown)`.

  * Масив частинок очищується на кожному кадрі через `game.particles = game.particles.filter(p => p.life > 0)`.

## 4. Чекліст обов'язкових конструкцій JS (для захисту ЛР №12)

* **Валідація форм:** `trim()`, перевірка великої першої літери через `slice(0, 1).toUpperCase()`, регулярні вирази, лічильник символів `textarea`.

* **Методи масивів:**

  * `filter` + `includes` — пошук і фільтрація у каталозі ШІ.

  * `reduce` — підрахунок загального пулу токенів та середньої складності в каталозі.

  * `find` — вибір активного боса за `id`.

  * `map` + `{ ...item }` — імутабельне оновлення запису в каталозі та рівня утиліт при крафті.

  * `sort((a, b) => b.score - a.score)` — формування Топ-10 рекордів.

* **DOM та Події:**

  * Делегування кліків на батьківському контейнері через `e.target.closest(...)` та `dataset`.

  * HTML5 Drag & Drop API (`dragstart`, `dragover`, `dragleave`, `drop` з `dataTransfer`).

  * Гарячі клавіші через `event.code` та модифікатор `event.shiftKey`.