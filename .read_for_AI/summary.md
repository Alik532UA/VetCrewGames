# Довідник структури та модулів: VetCrewGames

Цей файл призначений для швидкої навігації AI-агентів кодовою базою VetCrewGames.

## 1. Карта директорій

```
src/
├── app.d.ts                 # Глобальні типи
├── app.html                 # Головний HTML-каркас із CSP
├── ci.test.ts               # Інваріанти конфігурацій CI/CD
├── security.test.ts         # Інваріанти безпеки (CSP, відсутність eval, захист сховища)
├── project-context.test.ts  # Верифікація фактів PROJECT-CONTEXT.md
├── lib/
│   ├── components/          # Загальні UI-компоненти (кнопки, картки, бейджі, модалки)
│   ├── config/              # Конфігурації ігор та середовища
│   ├── controllers/         # Svelte 5 контролери ігрових сесій та лобі
│   ├── errors/              # Типізовані доменні помилки
│   ├── i18n/                # Багатомовність (uk, en, de, nl)
│   ├── net/                 # Мережевий шар Firebase RTDB (rtdbRoom, localRoom, seek, lobby)
│   ├── reserve/             # 3D-рушій заповідника на базі Three.js / Threlte
│   ├── services/            # Глобальні сервіси (Settings, Storage, LogService, Audio)
│   └── styles/              # Теми оформлення та токени CSS
└── routes/
    └── [[lang=lang]]/       # Локалізовані маршрути застосунку
        ├── pairs/           # Гра «Знайди пару» (локальна + онлайн)
        ├── quiz/            # Гра «Вікторина» (локальна + онлайн)
        ├── reserve/         # 3D Заповідник (ліс, савана, тундра, тропіки)
        ├── game-family/     # «Знайди родину»
        ├── game-feeding/    # «Що їмо?» (годування тварин)
        ├── game-habitat/    # «Де живем?» (ареали)
        ├── game-memory/     # «Пам'ять слідів»
        ├── game-mythbusters/# «Міфи та правда»
        └── online/          # Мультиплеєрне лобі та пошук суперників
```

## 2. Ключові сервіси та контролери

- **`Settings` (`src/lib/services/settings.svelte.ts`)**: Svelte 5 Runes синглтон. Відповідає за тему, гучність, поточну мову, стан акаунта.
- **`Storage` (`src/lib/services/storage.ts`)**: Безпечний фасад веб-сховища з префіксом `vetcrewgames_`.
- **`LogService` (`src/lib/services/logService.svelte.ts`)**: Логер із автоматичним маскуванням PII.
- **`RoomSession` (`src/lib/controllers/roomSession.svelte.ts`)**: Контролер життєвого циклу онлайн-кімнати (приєднання, гра, реванш, дисконект).
- **`Transport` (`src/lib/net/`)**:
  - `localRoom.ts` — імітація кімнати в пам'яті для одиночної або локальної гри.
  - `rtdbRoom.ts` — реальна кімната у Firebase Realtime Database.
  - `lobby.ts` — перелік публічних кімнат із фільтрацією та лічильниками.
  - `seek.ts` — автоматичний підбір суперників через чергу.
