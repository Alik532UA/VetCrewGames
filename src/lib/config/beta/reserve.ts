import type { BetaTab } from '../betaChecks';

/**
 * Заповідник — партія, що триває, а не раунд. Звідси й характер перевірок:
 * майже все тут про те, чи витримує стан час, перезавантаження й другу ділянку.
 *
 * Найважливіші пункти — про підписи змін показників. Показник, що змінився без
 * причини, неможливо ні перевірити, ні оскаржити: людина бачить «-235» і не має
 * жодного способу дізнатися, за що.
 */
export const reserveTab: BetaTab = {
	id: 'reserve',
	title: { uk: 'Заповідник', en: 'The reserve' },
	routes: ['reserve/forest', 'reserve/tundra', 'reserve/savanna', 'reserve/rainforest'],
	checks: [
		{
			id: 'reserve_1',
			category: { uk: 'Початок партії', en: 'Starting out' },
			text: {
				uk: 'Виберіть ділянку. Заповідник мусить будуватися зі смужкою поступу, яка рухається, — а не завмирати на кілька секунд без жодної ознаки життя.',
				en: 'Pick a site. The reserve must build with a progress bar that moves — not freeze for a few seconds with no sign of life.'
			},
			coverage: 'manual'
		},
		{
			id: 'reserve_2',
			category: { uk: 'Початок партії', en: 'Starting out' },
			text: {
				uk: 'Відкрийте дві різні ділянки, скажімо ліс і савану. Гроші, «Користь планеті» й репутація спільні для всього фонду, а тварини, вольєри й персонал — у кожної ділянки свої: тварини лісу не мусять зʼявитися в савані.',
				en: 'Open two different sites, say the forest and the savanna. Money, «Good for the planet» and reputation are shared by the whole fund, while animals, enclosures and staff belong to each site: forest animals must not show up in the savanna.'
			},
			steps: {
				uk: [
					'Зайдіть у першу ділянку заповідника (наприклад, ліс), побудуйте вольєр і прийміть тварину.',
					'Перейдіть на вибір ділянки («назад» у шапці) й відкрийте іншу ділянку (наприклад, савану).',
					'Звірте, що бюджет і «Користь планеті» лишилися тими самими, а вольєрів і тварин із лісу в савані немає.'
				],
				en: [
					'Open one reserve site (such as the forest), build an enclosure and take in an animal.',
					'Go back to site selection and open another site (such as the savanna).',
					'Confirm the budget and «Good for the planet» remain shared while enclosures and animals stay separate.'
				]
			},
			coverage: 'manual',
			negative: true
		},
		{
			id: 'reserve_3',
			category: { uk: 'Тварини й вольєри', en: 'Animals and enclosures' },
			text: {
				uk: 'Придивіться до тварин у вольєрах: у них мусять бути голова, лапи й хвіст, і різні види мусять бути різними на вигляд — не однаковими капсулами.',
				en: 'Look closely at the animals in the enclosures: they must have a head, legs and a tail, and different species must look different — not like identical capsules.'
			},
			coverage: 'manual'
		},
		{
			id: 'reserve_4',
			category: { uk: 'Тварини й вольєри', en: 'Animals and enclosures' },
			text: {
				uk: 'Порівняйте, скільки місця у вольєрі займають слон, орел і їжак. Різниця мусить бути помітна на око, і жодна тварина не мусить губитися точкою у своєму вольєрі.',
				en: 'Compare how much of an enclosure an elephant, an eagle and a hedgehog take up. The difference must be visible to the eye, and no animal may shrink to a dot inside its own enclosure.'
			},
			coverage: 'covered',
			test: 'src/lib/components/reserve/anatomy.test.ts'
		},
		{
			id: 'reserve_5',
			category: { uk: 'Тварини й вольєри', en: 'Animals and enclosures' },
			text: {
				uk: 'Натисніть на тварину. Її вікно мусить відкритися ПОВЕРХ нижньої смуги й мінікарти, і його мусить бути чим закрити.',
				en: 'Click an animal. Its window must open ON TOP of the bottom bar and the minimap, and there must be a way to close it.'
			},
			coverage: 'manual',
			testid: 'reserve-animal-*-btn'
		},
		{
			id: 'reserve_6',
			category: { uk: 'Тварини й вольєри', en: 'Animals and enclosures' },
			text: {
				uk: 'Натисніть на ПОРОЖНІЙ вольєр. Мусить відкритися вікно самого вольєра — з його станом і кнопками — а не вікно тварини й не нічого.',
				en: 'Click an EMPTY enclosure. The enclosure window must open — with its condition and its buttons — not an animal window and not nothing at all.'
			},
			coverage: 'manual',
			testid: 'reserve-enclosure-*-btn'
		},
		{
			id: 'reserve_7',
			category: { uk: 'Показники й гроші', en: 'Numbers and money' },
			text: {
				uk: 'Натисніть на показник у шапці, щоб побачити історію. Кожен рядок мусить називати ПРИЧИНУ: зарплату, корм, ремонт — а не просто число.',
				en: 'Click a number in the header to see its history. Every row must name a REASON — wages, feed, repairs — not just an amount.'
			},
			coverage: 'covered',
			test: 'src/lib/reserve/ledger.test.ts',
			testid: 'reserve-*-history-btn'
		},
		{
			id: 'reserve_8',
			category: { uk: 'Показники й гроші', en: 'Numbers and money' },
			text: {
				uk: 'Складіть суми в історії показника. Вони мусять дати саму зміну показника, а рядка «Інше» з великою сумою в списку бути не мусить.',
				en: 'Add up the amounts in a numbers history. They must equal the change in that number, and there must be no «Other» row carrying a large amount.'
			},
			coverage: 'covered',
			test: 'src/lib/reserve/ledger.test.ts',
			negative: true
		},
		{
			id: 'reserve_9',
			category: { uk: 'Показники й гроші', en: 'Numbers and money' },
			text: {
				uk: 'Наведіть курсор на відкрите вікно історії й потримайте. Воно не мусить закриватися саме, поки курсор усередині.',
				en: 'Move the cursor onto an open history window and hold it there. The window must not close by itself while the cursor is inside.'
			},
			coverage: 'manual',
			negative: true
		},
		{
			id: 'reserve_10',
			category: { uk: 'Показники й гроші', en: 'Numbers and money' },
			text: {
				uk: 'Лишіть тварині незакриту потребу на кілька днів і наймайте персонал. Стрес мусить лишатися помітним: жодна кількість працівників не опускає його до нуля, поки потреба відкрита.',
				en: 'Leave an animal with an unmet need for a few days and keep hiring staff. Stress must stay visible: no amount of staff brings it to zero while the need is open.'
			},
			coverage: 'covered',
			test: 'src/lib/reserve/care.test.ts',
			negative: true
		},
		{
			id: 'reserve_11',
			category: { uk: 'Збереження', en: 'Saving' },
			text: {
				uk: 'Перезавантажте сторінку посеред партії. Тварини, гроші й номер дня мусять лишитися ті самі.',
				en: 'Reload the page in the middle of a game. The animals, the money and the day number must stay the same.'
			},
			coverage: 'covered',
			test: 'src/lib/reserve/save.test.ts'
		},
		{
			id: 'reserve_12',
			category: { uk: 'Збереження', en: 'Saving' },
			text: {
				uk: 'Двічі натисніть «Почати всі заново» (перший натиск лише питає «Точно стерти всі заповідники?»), тоді перезавантажте сторінку. Гроші мусять бути початковими, а вольєри порожніми — стара партія не мусить повернутися.',
				en: 'Press «Start them all over» twice (the first press only asks «Really erase every reserve?»), then reload the page. The money must be back to its starting amount and the enclosures empty — the old game must not come back.'
			},
			steps: {
				uk: [
					'Зробіть кілька змін у заповіднику (побудуйте вольєр або найміть працівника).',
					'Натисніть «Почати всі заново» один раз і переконайтеся, що зʼявилося підтвердження «Точно стерти всі заповідники?».',
					'Натисніть підтвердження вдруге, потім перезавантажте сторінку браузера й перевірте початковий стан.'
				],
				en: [
					'Make a few progress changes in a reserve (build an enclosure or hire staff).',
					'Press «Start them all over» once and verify it asks «Really erase every reserve?».',
					'Press again to confirm, reload the page, and verify initial budget and empty enclosures.'
				]
			},
			coverage: 'covered',
			test: 'src/lib/controllers/reserve.svelte.test.ts',
			testid: 'reserve-startover-btn',
			negative: true
		},
		{
			id: 'reserve_13',
			category: { uk: 'Мінікарта й камера', en: 'Minimap and camera' },
			text: {
				uk: 'Відкрийте мінікарту, тоді натисніть на тварину. Вікно тварини мусить бути поверх мінікарти, і мінікарту мусить бути чим закрити.',
				en: 'Open the minimap, then click an animal. The animal window must sit above the minimap, and there must be a way to close the minimap.'
			},
			steps: {
				uk: [
					'Відкрийте панель «Мінікарта» в заповіднику.',
					'Натисніть на тварину у вольєрі на карті.',
					'Перевірте, що вікно тварини лежить поверх мінікарти, а мінікарту можна закрити кнопкою закриття.'
				],
				en: [
					'Open the «Minimap» panel in the reserve.',
					'Click an animal in an enclosure on the map.',
					'Verify the animal window sits above the minimap and the minimap has a close button.'
				]
			},
			coverage: 'manual',
			testid: 'reserve-minimap-panel'
		},
		{
			id: 'reserve_14',
			category: { uk: 'Мінікарта й камера', en: 'Minimap and camera' },
			text: {
				uk: 'На телефоні поводіть по заповіднику пальцем і зведіть двома пальцями. Сцена мусить рухатися й масштабуватися, а сторінка під нею — не прокручуватися.',
				en: 'On a phone drag across the reserve with one finger and pinch with two. The scene must pan and zoom while the page underneath must not scroll.'
			},
			coverage: 'manual',
			negative: true
		},
		{
			id: 'reserve_15',
			category: { uk: 'Сповіщення подій', en: 'Event notifications' },
			text: {
				uk: 'Візьміть врятовану тварину без ветеринара й пустіть час на ×5. Коли здоровʼя дійде нуля, ЗВЕРХУ ПРАВОРУЧ мусить прийти сповіщення «Тварина померла від хвороби» — тварина не має зникати молча. Найміть ветеринара до іншої: коли вилікується, мусить прийти «Тварина одужала».',
				en: 'Take a rescued animal without a vet and run time at ×5. When health reaches zero a notification «An animal died of illness» must appear TOP RIGHT — the animal must not vanish silently. Hire a vet for another one: when it recovers, «An animal has recovered» must appear.'
			},
			steps: {
				uk: [
					'Не наймаючи ветеринара, внизу в панелі «Мешканці» натисніть «Прийняти тварину» → «Забрати з біди».',
					'На нижній панелі швидкості ввімкніть ×5 і дочекайтеся зниження здоровʼя до нуля — перевірте сповіщення «Тварина померла від хвороби.» згори праворуч.',
					'У панелі «Персонал» найміть ветеринара й прийміть іншу врятовану тварину: дочекайтеся сповіщення «Тварина одужала.».'
				],
				en: [
					'Without hiring a vet, open «Residents» → «Take in an animal» → «Rescue from danger» (or similar rescued animal).',
					'Switch time speed to ×5 and wait for health to hit zero — verify «An animal died of illness.» top right.',
					'In «Staff» hire a vet, rescue another animal, and verify «An animal has recovered.» upon healing.'
				]
			},
			coverage: 'manual',
			testid: 'reserve-card-health'
		},
		{
			id: 'reserve_16',
			category: { uk: 'Сповіщення подій', en: 'Event notifications' },
			text: {
				uk: 'Дочекайтеся браконьєрів і НЕ відповідайте на вікно. Коли терпіння вийде, мусить прийти окреме сповіщення про те, що тварину забрали, бо ви не відповіли, — а не тиша. Сповіщення НЕ мусить накривати показники зверху.',
				en: 'Wait for poachers and do NOT answer the window. When their patience runs out a separate notification must say the animal was taken because you did not answer — not silence. The notification must NOT cover the stats at the top.'
			},
			negative: true,
			coverage: 'manual',
			testid: 'reserve-hud-header'
		},
		{
			id: 'reserve_17',
			category: { uk: 'Вибір без працівника', en: 'Choice without a worker' },
			text: {
				uk: 'Візьміть врятовану тварину й НЕ наймайте лікаря. Коли її здоровʼя впаде нижче половини, мусить зʼявитися вікно з трьома кнопками — найняти, зробити самому, нічого не робити — і час мусить СТАТИ, поки вікно відкрите.',
				en: 'Take a rescued animal and do NOT hire a vet. When its health drops below half, a window with three buttons must appear — hire, do it yourself, do nothing — and time must STOP while the window is open.'
			},
			steps: {
				uk: [
					'Побудуйте вольєр («Вольєри» → «Побудувати вольєр»), але ветеринара в «Персонал» не наймайте.',
					'У панелі «Мешканці» виберіть «Прийняти тварину» → «Забрати з біди».',
					'Дочекайтеся зниження здоровʼя нижче половини: відкриється вікно «Потрібен лікар» із трьома кнопками, а лічильник днів зупиниться.'
				],
				en: [
					'Build an enclosure without hiring a vet in «Staff».',
					'In «Residents» press «Take in» and pick a rescued animal.',
					'Let health fall below half: «A vet is needed» opens with three choices and time pauses.'
				]
			},
			coverage: 'manual',
			testid: 'reserve-care-panel'
		},
		{
			id: 'reserve_18',
			category: { uk: 'Вибір без працівника', en: 'Choice without a worker' },
			text: {
				uk: 'Натисніть «Зробити самому»: мусить запуститися перевірка на пʼять раундів — над дошкою смуга з пʼяти позначок, під нею рядок «Балів». Кожен раунд — ІНША міні-гра, і після кожної відповіді мусить зʼявитися розбір із кнопкою «Далі», а не одразу наступне питання. Наберіть понад 70% балів — здоровʼя тварини мусить підрости так само, як від дня роботи лікаря. Наберіть менше — день витрачено, здоровʼя не змінилося.',
				en: 'Press “Do it yourself”: a five-round trial must start — a five-segment bar above the board and a “Points” line below it. Every round is a DIFFERENT mini-game, and after each answer the review with a “Next” button must appear instead of the next question straight away. Score over 70% of points — the animal’s health must rise as much as from one day of a vet. Score less — the day is spent and health does not change.'
			},
			steps: {
				uk: [
					'У вікні «Потрібен лікар» або «Потрібен доглядач» натисніть «Зробити самому».',
					'Пройдіть 5 раундів різних міні-ігор, щоразу натискаючи «Далі» після розбору відповіді.',
					'Перевірте результат із понад 70% балів («Ви впоралися самі.») й окремо з менше ніж 70% («Не вийшло — день витрачено даремно.»).'
				],
				en: [
					'In «A vet is needed» or «A keeper is needed», press «Do it yourself».',
					'Complete 5 different mini-game rounds, pressing «Next» after each review.',
					'Test both scoring over 70% («You managed it yourself.») and under 70% («It did not work — the day was spent for nothing.»).'
				]
			},
			coverage: 'manual',
			testid: 'reserve-trial-panel'
		},
		{
			id: 'reserve_19',
			category: { uk: 'Вибір без працівника', en: 'Choice without a worker' },
			text: {
				uk: 'Натисніть «Нічого не робити». Наступного дня про ЦЮ САМУ тварину питати НЕ мусить — витримка пʼять діб, щоб питання не стало щоденним. Про іншу тварину спитати може.',
				en: 'Press “Do nothing”. The next day it must NOT ask about THAT SAME animal — there is a five-day cooldown so the question does not become daily. It may ask about another animal.'
			},
			negative: true,
			coverage: 'manual',
			testid: 'reserve-care-ignore-btn'
		},
		{
			id: 'reserve_20',
			category: { uk: 'Браконьєри', en: 'Poachers' },
			text: {
				uk: 'Коли прийдуть браконьєри, виберіть «Вийти самому». Замість списку тактик мусить відкритися та сама перевірка на пʼять раундів із пʼятьох різних міні-ігор: понад 70% балів — тварина лишається, менше — її забирають. Кнопка мусить бути доступна без грошей і без рейнджера.',
				en: 'When poachers come, choose “Go out yourself”. Instead of the tactic list the same five-round trial of five different mini-games must open: over 70% of points keeps the animal, less loses it. The button must be available without money and without a ranger.'
			},
			coverage: 'manual',
			testid: 'reserve-trial-panel'
		},
		{
			id: 'reserve_21',
			category: { uk: 'Вольєри', en: 'Enclosures' },
			text: {
				uk: 'Побудуйте три вольєри поспіль — простий, добрий і відмінний — і наблизьте камеру. Паркани мусять виглядати ПО-РІЗНОМУ: простий низький і сірий, добрий із свіжої деревини, відмінний вищий, світло-сірий, із трьома жердинами й накривками на стовпчиках. Дочекайтеся зносу відмінного нижче 60% — його паркан мусить стати таким, як у доброго.',
				en: 'Build three enclosures in a row — simple, good and excellent — and zoom the camera in. The fences must look DIFFERENT: the simple one low and grey, the good one fresh wood, the excellent one taller, light grey, with three rails and caps on the posts. Let the excellent one wear below 60% — its fence must become the same as the good one’s.'
			},
			steps: {
				uk: [
					'Відкрийте панель «Вольєри» внизу та натисніть «Побудувати вольєр», розмістивши перший вольєр на карті (якість «Проста»).',
					'Побудуйте ще два вольєри й у вікні кожного натисніть «Підняти якість» один раз (до «Добра») та двічі (до «Відмінна»).',
					'Наблизьте камеру, порівняйте три паркани й дайте «Відмінна» зноситися нижче 60% міцності.'
				],
				en: [
					'Open «Enclosures» on the bottom bar and place a basic enclosure via «Build enclosure».',
					'Build two more enclosures and click «Upgrade quality» once for Good and twice for Excellent.',
					'Zoom in to compare all three fences, then let the Excellent enclosure wear below 60% condition.'
				]
			},
			coverage: 'manual'
		},
		{
			id: 'reserve_22',
			category: { uk: 'Керування часом', en: 'Time controls' },
			text: {
				uk: 'Керування часом мусить стояти ЗНИЗУ ПРАВОРУЧ, а сповіщення — ЗВЕРХУ ПРАВОРУЧ. Натисніть клавішу ліворуч від одиниці — час мусить спинитися; далі 1, 2, 3 — звичайна, подвійна й пʼятикратна. Ті самі цифри на допоміжному блоці мусять діяти так само. Під кожною кнопкою підписана її клавіша.',
				en: 'Time controls must sit at the BOTTOM RIGHT and notifications at the TOP RIGHT. Press the key left of the digit one — time must stop; then 1, 2, 3 for normal, double and five times. The same digits on the numeric keypad must work too. Each button shows its key underneath.'
			},
			coverage: 'manual',
			testid: 'reserve-speed-toolbar'
		},
		{
			id: 'reserve_23',
			category: { uk: 'Керування часом', en: 'Time controls' },
			text: {
				uk: 'ЗАРАЗ НЕ ПЕРЕВІРЯЄТЬСЯ: вимикача гарячих клавіш у шапці немає, його сховано рішенням автора 2026-09-27. Коли його повернуть: зніміть галочку — цифри 1, 2, 3 і клавіша паузи мусять перестати діяти, а підписи клавіш під кнопками зникнути. Самі кнопки мусять і далі працювати мишкою.',
				en: 'NOT CHECKED FOR NOW: the header has no shortcut switch, it was hidden by the author on 2026-09-27. Once it is back: turn it off — the digits 1, 2, 3 and the pause key must stop working and the key labels under the buttons must disappear. The buttons themselves must still work with the mouse.'
			},
			negative: true,
			coverage: 'manual',
			testid: 'header-shortcuts-toggle'
		},
		{
			id: 'reserve_24',
			category: { uk: 'Життя у вольєрі', en: 'Life in the enclosure' },
			text: {
				uk: 'Наблизьте камеру до вольєра з твариною. Вона мусить ХОДИТИ по вольєру й спинятися, а не стояти в центрі; над нею — дві смужки (здоровʼя й стрес) на 30% прозорості, а при наведенні мишею або після тапу — на повну. Купіть водойму й укриття: тварина мусить іноді заходити у воду (сідає нижче) і в укриття (тіло зникає, смужки лишаються).',
				en: 'Zoom the camera to an enclosure with an animal. It must WALK around and stop, not stand in the centre; above it two bars (health and stress) at 30% opacity, and on mouse hover or after a tap — at full. Buy a pond and a shelter: the animal must sometimes go into the water (it sits lower) and into the shelter (the body disappears, the bars stay).'
			},
			steps: {
				uk: [
					'Наблизьте камеру до вольєра з твариною й подивіться на рух та смужки над нею у спокої і при наведенні.',
					'Натисніть на вольєр і купіть для нього «Водойма» та «Укриття».',
					'Спостерігайте кілька днів, як тварина заходить у воду та ховається в укриття.'
				],
				en: [
					'Zoom the camera into an occupied enclosure and observe movement plus the 30% / 100% stat bars.',
					'Click the enclosure and buy «Pond» and «Shelter».',
					'Watch over several days as the animal steps into the pond and hides inside the shelter.'
				]
			},
			coverage: 'manual'
		},
		{
			id: 'reserve_25',
			category: { uk: 'Життя у вольєрі', en: 'Life in the enclosure' },
			text: {
				uk: 'Поставте час на паузу. Тварина мусить ЗАМЕРЗНУТИ на місці — не смикатися й не продовжувати йти. Увімкніть ×1 — рух мусить піти далі. Це не косметика: рух означає постійне малювання сцени, і на паузі воно мусить спинятися.',
				en: 'Pause time. The animal must FREEZE in place — no twitching, no continuing to walk. Switch to ×1 — the motion must resume. This is not cosmetic: motion means the scene renders continuously, and on pause that must stop.'
			},
			negative: true,
			coverage: 'manual',
			testid: 'reserve-speed-toolbar'
		},
		{
			id: 'reserve_26',
			category: { uk: 'Завдання', en: 'Tasks' },
			text: {
				uk: 'Підніміть репутацію вище 85 і дочекайтеся нової пропозиції спонсора. Завдання «підняти репутацію на 15» прийти НЕ мусить: стеля репутації 100, і при 88 таке завдання неможливо ні виконати, ні просунути. Мусить прийти інше — про тварин.',
				en: 'Raise reputation above 85 and wait for a new sponsor offer. A “raise reputation by 15” task must NOT arrive: the reputation ceiling is 100, so at 88 such a task can neither be completed nor advanced. A different one — about animals — must arrive instead.'
			},
			negative: true,
			coverage: 'manual',
			testid: 'reserve-no-contracts-text'
		},
		{
			id: 'reserve_27',
			category: { uk: 'Завдання', en: 'Tasks' },
			text: {
				uk: 'Рядок завдання про репутацію мусить показувати АБСОЛЮТНІ числа — «88 / 95», тобто «зараз / потрібно», — а не приріст «0 / 15». Завдання про тварин лишаються приростом: «0 / 3» означає трьох НОВИХ.',
				en: 'The reputation task row must show ABSOLUTE numbers — “88 / 95”, that is “now / needed” — not the increment “0 / 15”. Animal tasks stay incremental: “0 / 3” means three NEW ones.'
			},
			coverage: 'manual',
			testid: 'reserve-sheet-panel'
		}
	]
};
