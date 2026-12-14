import type { BetaTab } from '../betaChecks';

/**
 * Спільна партія «Знайди пару» — найсвіжіший і найкрихкіший код у проєкті.
 *
 * Тут найбільше пунктів `manual`, і не через лінощі: половина цих перевірок
 * вимагає ДВОХ пристроїв і двох живих людей. Автотест ганяє двох учасників в
 * одному процесі — це доводить правила, але не доводить ні мережі, ні того, що
 * обидва бачать однакову дошку на різних екранах.
 */
export const onlineTab: BetaTab = {
	id: 'online',
	title: { uk: 'Знайди пару разом', en: 'Memory together' },
	routes: ['pairs/online'],
	checks: [
		{
			id: 'online_1',
			category: { uk: 'Зайти в кімнату', en: 'Getting into a room' },
			text: {
				uk: 'Створіть кімнату «Знайди пару» на одному пристрої й зайдіть у неї з другого за кодом кімнати (цифри). Обидва мусять побачити ОДНАКОВУ розкладку карток.',
				en: 'Create a «Find a pair» room on one device and join it from another with the room code (digits). Both must see the SAME card layout.'
			},
			steps: {
				uk: [
					'На першому пристрої відкрийте «Грати онлайн» → «Створити кімнату» → «Знайди пару» та перепишіть код кімнати.',
					'На другому пристрої відкрийте «Грати онлайн» → «Підключитися», введіть цифри коду й натисніть «Підключитися».',
					'На першому пристрої натисніть «Почати гру» та звірте порядок карток на обох екранах.'
				],
				en: [
					'On device 1 open «Play online» → «Create a room» → «Find a pair» and copy the room code.',
					'On device 2 open «Play online» → «Join», enter the digits and press «Join».',
					'Press «Start the game» on device 1 and verify both screens show the exact same card layout.'
				]
			},
			coverage: 'manual',
			testid: 'online-create-pairs-btn'
		},
		{
			id: 'online_2',
			category: { uk: 'Зайти в кімнату', en: 'Getting into a room' },
			text: {
				uk: 'Скопіюйте адресу з кодом кімнати й відкрийте її на другому пристрої. Мусить зʼявитися «Вас запросили в кімнату»; натисніть «Зайти» — і кімната мусить відкритися без введення коду руками.',
				en: 'Copy the address that carries the room code and open it on the second device. «You are invited to room» with the code must appear; press «Join» — and the room must open without typing the code by hand.'
			},
			steps: {
				uk: [
					'Створіть кімнату на першому пристрої й у лобі натисніть «Скопіювати посилання».',
					'Відкрийте скопійовану адресу на другому пристрої.',
					'Переконайтеся, що відкрилося вікно «Вас запросили в кімнату», і натисніть «Зайти».'
				],
				en: [
					'Create a room on device 1 and press «Copy link» in the lobby.',
					'Open the copied URL on device 2.',
					'Verify the «You are invited to room» modal appears and press «Join».'
				]
			},
			coverage: 'manual',
			testid: 'room-invite-join-btn'
		},
		{
			id: 'online_3',
			category: { uk: 'Зайти в кімнату', en: 'Getting into a room' },
			text: {
				uk: 'Перезавантажте сторінку посеред партії. Ви мусите повернутися в ту саму кімнату, з тим самим імʼям і на своє місце в черзі — дошка при цьому не мусить перероздатися.',
				en: 'Reload the page in the middle of a game. You must come back to the same room, with the same name and your own place in the turn order — and the board must not be re-dealt.'
			},
			coverage: 'manual',
			negative: true
		},
		{
			id: 'online_4',
			category: { uk: 'Черга ходів', en: 'Whose turn it is' },
			text: {
				uk: 'Коли черга не ваша, натисніть пʼять різних карток. Жодна не мусить відкритися, і лічильник ходів не мусить змінитися.',
				en: 'When it is not your turn, click five different cards. None of them may open, and the move counter must not change.'
			},
			coverage: 'covered',
			test: 'src/lib/controllers/pairsMatch.svelte.test.ts',
			testid: 'pairs-card-btn-*',
			negative: true
		},
		{
			id: 'online_5',
			category: { uk: 'Черга ходів', en: 'Whose turn it is' },
			text: {
				uk: 'Відкрийте дві різні картки й, не чекаючи, поки вони закриються, натисніть третю. Третя НЕ мусить відкриватися: клік лише закриває дві попередні й передає хід.',
				en: 'Open two different cards and, without waiting for them to close, click a third one. The third must NOT open: the click only closes the previous two and passes the turn.'
			},
			coverage: 'covered',
			test: 'src/lib/controllers/pairsMatch.svelte.test.ts',
			testid: 'pairs-card-btn-*',
			negative: true
		},
		{
			id: 'online_6',
			category: { uk: 'Черга ходів', en: 'Whose turn it is' },
			text: {
				uk: 'Натисніть ту саму картку одночасно на обох пристроях. Хід мусить зарахуватися один раз, і дошки мусять лишитися однаковими.',
				en: 'Click the same card on both devices at the same time. The move must count once, and the two boards must stay identical.'
			},
			coverage: 'covered',
			test: 'src/lib/controllers/pairsMatch.svelte.test.ts',
			testid: 'pairs-card-btn-*'
		},
		{
			id: 'online_7',
			category: { uk: 'Глядач', en: 'Spectator' },
			text: {
				uk: 'Зайдіть у кімнату глядачем із третього пристрою. Дошку й чужі ходи мусить бути видно, але від ваших кліків жодна картка не відкривається.',
				en: 'Join the room as a spectator from a third device. The board and the other players’ moves must be visible, but no card opens from your clicks.'
			},
			coverage: 'covered',
			test: 'src/lib/controllers/pairsMatch.svelte.test.ts',
			negative: true
		},
		{
			id: 'online_8',
			category: { uk: 'Глядач', en: 'Spectator' },
			text: {
				uk: 'Зайдіть глядачем посеред партії, коли частину пар уже знайдено. Ви мусите побачити дошку в тому самому стані, що й гравці, а не порожню.',
				en: 'Join as a spectator in the middle of a game, when some pairs are already found. You must see the board in the same state as the players, not an empty one.'
			},
			coverage: 'covered',
			test: 'src/lib/controllers/pairsMatch.svelte.test.ts'
		},
		{
			id: 'online_9',
			category: { uk: 'Господар кімнати', en: 'The host' },
			text: {
				uk: 'Кнопка «Зіграти ще» й «Головне меню», яке закриває кімнату, мусять бути лише в господаря кімнати — спершу це той, хто її створив, але ведення може перейти до іншого. Другий гравець замість них бачить «Головне меню» простим посиланням, що кімнати не закриває.',
				en: 'The «Play again» button and the «Main menu» that closes the room must belong only to the room’s host — at first whoever created it, but the lead can pass to someone else. The other player instead sees «Main menu» as a plain link that does not close the room.'
			},
			coverage: 'manual',
			negative: true
		},
		{
			id: 'online_10',
			category: { uk: 'Господар кімнати', en: 'The host' },
			text: {
				uk: 'Господар натискає «Зіграти ще» після кінця партії. На обох пристроях мусить зʼявитися нова розкладка, а рахунок — почати з нуля.',
				en: 'The host presses «Play again» after the game ends. A new layout must appear on both devices and the score must start from zero.'
			},
			coverage: 'manual'
		},
		{
			id: 'online_11',
			category: { uk: 'Господар кімнати', en: 'The host' },
			text: {
				uk: 'Господар натискає «Головне меню» в підсумку. Він мусить опинитися в головному меню, другий гравець — вийти з партії, а спроба зайти за тим самим кодом — сказати, що кімнати немає.',
				en: 'The host presses «Main menu» in the result. The host must land in the main menu, the other player must leave the game, and trying the same code again must say the room is gone.'
			},
			coverage: 'manual'
		},
		{
			id: 'online_12',
			category: { uk: 'Коли щось не так', en: 'When something breaks' },
			text: {
				uk: 'Закрийте вкладку в другого гравця. Його імʼя в списку мусить збліднути за кілька секунд — а не лишитися таким, ніби він досі тут.',
				en: 'Close the tab on the other player. Their name in the list must fade within a few seconds instead of staying as if they were still there.'
			},
			coverage: 'manual',
			negative: true
		},
		{
			id: 'online_13',
			category: { uk: 'Коли щось не так', en: 'When something breaks' },
			text: {
				uk: 'Хай один пристрій відкриє сайт із давньої версії (не оновлюючи сторінку тиждень) і спробує зайти в кімнату. Мусить бути зрозуміла відмова, а не інша дошка в того самого коду.',
				en: 'Have one device open an old version of the site (a page left unreloaded for a week) and try to join the room. There must be a clear refusal, not a different board under the same code.'
			},
			coverage: 'manual',
			negative: true
		},
		{
			id: 'online_14',
			category: { uk: 'Коли щось не так', en: 'When something breaks' },
			text: {
				uk: 'Наприкінці партії підсумок мусить називати переможця тим імʼям, яке людина ввела, і без дієслова, що вгадує її стать.',
				en: 'At the end the summary must name the winner with the name the person typed, and without a verb that guesses their gender.'
			},
			coverage: 'manual'
		},
		{
			id: 'online_15',
			category: { uk: 'Коли щось не так', en: 'When something breaks' },
			text: {
				uk: 'Утрьох: посеред партії третій іде зі сторінки гри на головну й у смузі «Вас чекають у грі» тисне «Вийти з кімнати». У двох інших дошка не мусить перероздатися, зібрані пари мусять лишитися на місці, вибулий — у табло зі своїм імʼям, а його черга мусить пропускатися одразу.',
				en: 'With three players: in the middle of a game the third one goes from the game page to the home page and presses “Leave the room” in the “You are expected in the game” bar. The other two must not get a re-dealt board, the collected pairs must stay, the one who left must stay on the scoreboard under their name, and their turn must be skipped at once.'
			},
			steps: {
				uk: [
					'Почніть партію «Знайди пару» на трьох пристроях і відкрийте кілька пар.',
					'На третьому пристрої натисніть значок будиночка в шапці, щоб перейти на головну сторінку.',
					'У смузі на головній натисніть «Вийти з кімнати».',
					'На перших двох пристроях перевірте, що відкриті пари лишилися на дошці, третій гравець є в табло, а хід не переходить до нього.'
				],
				en: [
					'Start a three-player «Find a pair» match and collect a couple of pairs.',
					'On device 3 click the home link in the header to leave for the home page.',
					'In the awaiting-room strip on home press «Leave the room».',
					'On devices 1 and 2 verify the board stays intact, player 3 remains on the scoreboard, and turns skip them immediately.'
				]
			},
			coverage: 'covered',
			test: 'src/lib/controllers/pairsMatch.svelte.test.ts',
			negative: true
		},
		{
			id: 'online_16',
			category: { uk: 'Коли щось не так', en: 'When something breaks' },
			text: {
				uk: 'Той, хто посеред партії закрив вкладку (не тиснучи «Вийти з кімнати»), заходить у ту саму кімнату за кодом ще раз. Він мусить повернутися ГРАВЦЕМ на своє місце в черзі, а не глядачем.',
				en: 'The one who closed the tab in the middle of a game (without pressing “Leave the room”) joins the same room with the code again. They must come back as a PLAYER in their own place in the turn order, not as a spectator.'
			},
			coverage: 'covered',
			test: 'src/lib/controllers/roomSession.svelte.test.ts'
		},
		{
			id: 'online_17',
			category: { uk: 'Зайти в кімнату', en: 'Getting into a room' },
			text: {
				uk: 'Автоматичний пошук: коли вас звело й іде відлік до старту, другий гравець закриває вкладку. Відлік мусить зупинитися, а партія — не початися з тим, кого вже немає. Після реваншу, від якого суперник пішов, господар мусить побачити «Потрібні щонайменше двоє гравців.», а не почати гру сам із собою.',
				en: 'Automatic search: once you are matched and the countdown runs, the second player closes the tab. The countdown must stop, and the game must not start with someone who is gone. On a rematch after the opponent left, the host must see “At least two players are needed.” instead of starting a game alone.'
			},
			coverage: 'covered',
			test: 'src/lib/controllers/roomSession.svelte.test.ts',
			negative: true
		},
		{
			/*
			 * ПІШОВ НАЗОВСІМ — ХІД `leave` (аудит 2026-09-24). Правила черги перевіряє
			 * `pairsMatch.svelte.test.ts`, запис — емулятор; руками лишається дорога
			 * людини: смуга «Вас чекають» на іншій сторінці й її кнопка.
			 */
			id: 'online_18',
			category: { uk: 'Коли щось не так', en: 'When something breaks' },
			text: {
				uk: 'Партія на трьох: один гравець іде зі сторінки гри на головну й у смузі «Вас чекають у грі» натискає «Вийти з кімнати». У решти його черга мусить більше НЕ приходити: хід одразу переходить до наступного, без півтори хвилини чекання й без «Забрати хід».',
				en: 'A game of three: one player goes from the game page to the main page and presses “Leave the room” in the “You are expected in the game” bar. The others must NOT get that player’s turn any more: the move passes to the next one at once, with no ninety-second wait and no “Take the turn”.'
			},
			coverage: 'manual',
			testid: 'awaited-room-leave-btn'
		},
		{
			/*
			 * СІТКУ ВИБИРАЄ НАЙМЕНШИЙ ЕКРАН (рішення автора 2026-09-26). Правило вибору й
			 * запис одним рядком доводять юніт-тести й контракт над емулятором; руками —
			 * справжні два пристрої.
			 */
			id: 'online_19',
			category: { uk: 'Дошка', en: 'The board' },
			text: {
				uk: 'Створіть кімнату з компʼютера, а зайдіть у неї з телефона. Після старту в ОБОХ дошка мусить бути телефонна — чотири колонки й пʼять рядів, — і на телефоні всі картки видно без прокрутки. Кімната лише з компʼютерів — сім колонок.',
				en: 'Create a room on a computer and join it from a phone. After the start BOTH must get the phone board — four columns and five rows — and on the phone every card is visible without scrolling. A room of computers only gets seven columns.'
			},
			coverage: 'manual',
			testid: 'pairs-deck-container'
		},
		{
			/*
			 * АВАТАРКА У ФОРМІ ВХОДУ (прохання автора 2026-09-26). Відкриття, підписи й пару
			 * тримає юніт-тест `AvatarChooser`; руками — що вибір доходить до шапки й кімнати.
			 */
			id: 'online_20',
			category: { uk: 'Зайти в кімнату', en: 'Getting into a room' },
			text: {
				uk: 'На сторінці переліку кімнат натисніть плитку між прапором та іменем і виберіть інший колір і значок. Плитка в шапці мусить змінитися одразу, а в лобі нової кімнати біля вашого імені мусить стояти саме вона. Тут можна вибрати будь-яку пару: кімнати ще немає, тож і зайнятих немає.',
				en: 'On the room list page press the tile between the flag and the name and pick another colour and icon. The tile in the header must change at once, and in the lobby of a new room exactly that tile must stand next to your name. Any pair can be picked here: there is no room yet, so nothing is taken.'
			},
			steps: {
				uk: [
					'На сторінці «Грати онлайн» натисніть плитку аватарки між прапором та іменем.',
					'Виберіть інший колір і значок у вікні «Змінити аватарку» та натисніть «Готово».',
					'Перевірте, що аватарка в шапці оновилася одразу.',
					'Натисніть «Створити кімнату» й переконайтеся, що в лобі біля вашого імені стоїть та сама плитка.'
				],
				en: [
					'On «Play online» press the avatar tile between the flag and the name field.',
					'Choose a different colour and icon in «Change avatar» and press «Done».',
					'Confirm the header avatar tile updates immediately.',
					'Create a room and check the lobby displays the same avatar next to your name.'
				]
			},
			coverage: 'manual',
			testid: 'pairs-avatar-toggle-btn'
		},
		{
			/*
			 * ПЛИТКА ПІСЛЯ ПЕРЕЗАВАНТАЖЕННЯ ЦІЛА (скарга автора 2026-09-27: «змішані
			 * спотворені аватарки»). Причина й захист — `ui/DynamicIcon.svelte`; кожен значок
			 * кожної сторінки звіряє e2e `icon-hydration`.
			 */
			id: 'online_30',
			category: { uk: 'Зайти в кімнату', en: 'Getting into a room' },
			text: {
				uk: 'На сторінці «Грати онлайн» виберіть аватарку й перезавантажте сторінку. Плитка мусить показувати цілий значок, який ви вибрали, — без кружечків чи ліній від іншого значка. Повторіть із трьома різними значками.',
				en: 'On the «Play online» page pick an avatar and reload the page. The tile must show the whole icon you picked — with no circles or lines from another icon. Repeat with three different icons.'
			},
			coverage: 'covered',
			test: 'tests/icon-hydration.spec.ts',
			testid: 'pairs-avatar-toggle-btn',
			negative: true
		},
		{
			/*
			 * ОКРЕМЕ ВІКНО, А НЕ РЯДОК ПІД ІМЕНЕМ (скарга автора 2026-09-27: вибір
			 * розгортався нижче краю телефона, і його доводилося шукати прокруткою).
			 * Розкладку, `Escape`, тло й фокус міряє e2e `hub-windows`.
			 */
			id: 'online_31',
			category: { uk: 'Зайти в кімнату', en: 'Getting into a room' },
			text: {
				uk: 'На телефоні на сторінці «Грати онлайн» натисніть плитку аватарки біля імені. Посередині екрана мусить відкритися вікно «Змінити аватарку», у якому ВЕСЬ вибір — плитка, кольори, значки й «Готово» — видно без прокрутки. Вибір кольору чи значка вікна не закриває; «Готово», Escape і дотик повз вікно — закривають.',
				en: 'On a phone, on the «Play online» page press the avatar tile next to the name. A «Change avatar» window must open in the middle of the screen, with ALL of the choice — the tile, the colours, the icons and «Done» — visible without scrolling. Picking a colour or an icon does not close the window; «Done», Escape and a tap outside the window do.'
			},
			coverage: 'covered',
			test: 'tests/hub-windows.spec.ts',
			testid: 'pairs-avatar-toggle-btn'
		},
		{
			/*
			 * ОДНА ПАРА НА КІМНАТУ (рішення автора 2026-09-26). Правило заміни доводять
			 * юніт-тести (`utils/roomAvatars`, сесія над `LocalRoom`); руками — два пристрої.
			 */
			id: 'online_21',
			category: { uk: 'Зайти в кімнату', en: 'Getting into a room' },
			text: {
				uk: 'Удвох на двох пристроях виберіть на сторінці «Грати онлайн» ОДНАКОВУ аватарку — той самий значок і колір — і зайдіть в одну кімнату. Хто зайшов другим, мусить отримати іншу плитку й коротке пояснення; у того, хто зайшов першим, аватарка лишається своя. На обох екранах біля кожного імені мусить стояти та сама плитка, що й на іншому.',
				en: 'Two people on two devices pick the SAME avatar on the «Play online» page — the same icon and colour — and enter one room. Whoever entered second must get another tile and a short explanation; the one who entered first keeps their own. On both screens every name must have the same tile as on the other screen.'
			},
			steps: {
				uk: [
					'На обох пристроях на сторінці «Грати онлайн» натисніть плитку аватарки й виберіть однакові колір і значок → «Готово».',
					'На першому пристрої створіть кімнату й увійдіть у лобі.',
					'На другому пристрої підключіться до тієї самої кімнати за кодом або посиланням.',
					'Перевірте пояснення про заміну в другого гравця й звірте плитки біля імен на обох екранах.'
				],
				en: [
					'On both devices open «Play online», press the avatar tile, pick the same colour and icon, and press «Done».',
					'Create a room on device 1 to enter its lobby.',
					'Join the same room from device 2.',
					'Verify device 2 receives an automatic replacement notice and both lobbies show identical tiles per player.'
				]
			},
			coverage: 'manual',
			testid: 'pairs-member-*-item'
		},
		{
			/*
			 * ВИПАДКОВУ МІНЯЮТЬ МОВЧКИ (рішення автора 2026-09-27, 9-A): пояснення — лише
			 * тому, хто аватарку вибирав. Збіг двох випадкових руками не підлаштувати, тож
			 * доводить це сесія над `LocalRoom`.
			 */
			id: 'online_27',
			category: { uk: 'Зайти в кімнату', en: 'Getting into a room' },
			text: {
				uk: 'Зайдіть у кімнату з аватаркою, якої ви не вибирали (новий гравець), коли таку саму пару вже тримає хтось інший. Плитка мусить змінитися на вільну, але пояснення «вашу аватарку замінено» НЕ мусить зʼявитися: ви її не вибирали.',
				en: 'Enter a room with an avatar you did not pick (a new player) while someone else already holds the same pair. The tile must change to a free one, but the «your avatar was replaced» note must NOT appear: you did not pick it.'
			},
			negative: true,
			coverage: 'covered',
			test: 'src/lib/controllers/roomSession.svelte.test.ts',
			testid: 'pairs-member-*-item'
		},
		{
			/*
			 * БЕЗ ПОВТОРІВ ЗНАЧКА Й КОЛЬОРУ, АКАУНТ — ПЕРШИЙ (рішення автора 2026-09-27, 9-A і
			 * 10-A). Правило доводять `utils/roomAvatars` і правила бази (`check:rules`);
			 * руками — справжній акаунт і справжній анонім.
			 */
			id: 'online_28',
			category: { uk: 'Зайти в кімнату', en: 'Getting into a room' },
			text: {
				uk: 'На першому пристрої ввійдіть в акаунт і виберіть кота будь-якого кольору; на другому, без акаунта, виберіть кота іншого кольору. Зайдіть в одну кімнату в будь-якому порядку. Кіт мусить лишитися в того, хто з акаунтом, а в другого — інший значок і інший колір; однакових значків чи кольорів у складі НЕ мусить бути.',
				en: 'On the first device sign in and pick a cat of any colour; on the second, without an account, pick a cat of another colour. Enter one room in any order. The cat must stay with the one who has an account, and the other must get another icon and another colour; there must be NO repeated icons or colours in the list.'
			},
			negative: true,
			coverage: 'manual',
			testid: 'pairs-member-*-item'
		},
		{
			// «Посеред партії ніколи» (9-A) — доводить конверт кімнати.
			id: 'online_29',
			category: { uk: 'Зайти в кімнату', en: 'Getting into a room' },
			text: {
				uk: 'Зайдіть у вікторину, що вже йде, з тією самою аватаркою, що в когось зі складу. Посеред партії плитки НЕ мусять мінятися ні у вас, ні в нього.',
				en: 'Join a quiz that is already running with the same avatar as someone in the list. Mid-game the tiles must NOT change — neither yours nor theirs.'
			},
			negative: true,
			coverage: 'covered',
			test: 'src/lib/utils/roomEnvelope.test.ts',
			testid: 'pairs-member-*-item'
		},
		{
			id: 'online_22',
			category: { uk: 'Зайти в кімнату', en: 'Getting into a room' },
			text: {
				uk: 'У лобі натисніть плитку біля «Ваша аватарка» під складом. Кольори й значки, які вже тримають інші, мусять бути приглушені й не натискатися, а скрінрідер мусить називати, хто їх тримає. Вибір вільної мусить одразу змінити плитку біля вашого імені — і на екрані іншого гравця теж.',
				en: 'In the lobby press the tile next to «Your avatar» under the list. Colours and icons other people already hold must be dimmed and not pressable, and a screen reader must say who holds them. Picking a free one must change the tile next to your name at once — on the other player’s screen too.'
			},
			coverage: 'manual',
			testid: 'lobby-avatar-toggle-btn',
			negative: true
		},
		{
			/*
			 * ВІКНО «ВАС ЗАПРОСИЛИ» (рішення автора 2026-09-26). Кому його показувати, доводить
			 * юніт-тест `roomInvite`; руками — справжній QR-код і справжній телефон.
			 */
			id: 'online_23',
			category: { uk: 'Зайти в кімнату', en: 'Getting into a room' },
			text: {
				uk: 'Відскануйте QR-код лобі телефоном, на якому ви ще не заходили в цю кімнату. Мусить відкритися вікно «Вас запросили в кімнату» з кодом: імʼя, прапор і аватарка (зайняті в кімнаті — не вибрати) і кнопка «Зайти». Лише після неї ви в лобі — з тим підписом, який вибрали. Оновіть сторінку вже в кімнаті: вікна більше немає, ви повертаєтеся самі.',
				en: 'Scan the lobby QR code with a phone that has never joined this room. A «You are invited to room» window with the code must open: name, flag and avatar (the ones taken in the room cannot be picked) and a «Join» button. Only after it you are in the lobby — with the signature you picked. Reload the page once inside: the window is gone, you come back by yourself.'
			},
			steps: {
				uk: [
					'Створіть кімнату на першому пристрої; у лобі покажіть QR-код (або натисніть «Показати QR-код»).',
					'Відскануйте QR-код камерою телефона, який іще не заходив у цю кімнату.',
					'У вікні «Вас запросили в кімнату» виберіть імʼя, прапор і вільну аватарку, потім натисніть «Зайти».',
					'Опинившись у лобі, оновіть сторінку й переконайтеся, що вікно запрошення більше не показується.'
				],
				en: [
					'Create a room on device 1 and show the lobby QR code.',
					'Scan the QR code with a phone that has not joined the room.',
					'In «You are invited to room», pick your name, flag, and an available avatar, then press «Join».',
					'Once in the lobby, reload the page and verify the invite dialog does not reappear.'
				]
			},
			coverage: 'manual',
			testid: 'room-invite-join-btn'
		},
		{
			/*
			 * ЖУРНАЛ ЛИШЕ В ПАРТІЇ (A2, аудит 2026-09-26). Правила й відмови доводять гейт
			 * правил і контракт; руками — справжня передача ведення на двох пристроях.
			 */
			id: 'online_24',
			category: { uk: 'Господар кімнати', en: 'The host' },
			text: {
				uk: 'Створіть кімнату «Знайди пару», зайдіть у неї з другого пристрою, а на першому закрийте вкладку й зачекайте ~20 с: другий мусить підхопити ведення. Тоді почніть партію з другого — вона мусить початися без жодного повідомлення про помилку, а дошка — бути свіжою, без відкритих карток.',
				en: 'Create a «Find a pair» room, join it from a second device, then close the tab on the first one and wait ~20 s: the second must take over the lead. Then start the game from the second — it must start without any error message, and the board must be fresh, with no open cards.'
			},
			steps: {
				uk: [
					'Створіть кімнату «Знайди пару» на першому пристрої й зайдіть у неї з другого.',
					'Закрийте вкладку на першому пристрої й зачекайте близько 20 секунд, поки другий отримає сповіщення про передачу ведення.',
					'Натисніть «Почати гру» на другому пристрої й перевірте, що дошка свіжа й без помилок.'
				],
				en: [
					'Create a «Find a pair» room on device 1 and join from device 2.',
					'Close the tab on device 1 and wait ~20 seconds until device 2 becomes host.',
					'Press «Start the game» on device 2 and confirm a clean board opens with no error toast.'
				]
			},
			coverage: 'manual',
			testid: 'pairs-start-btn'
		},
		{
			id: 'online_25',
			category: { uk: 'Господар кімнати', en: 'The host' },
			text: {
				uk: 'Дограйте партію, у якій ведення перехопив гість, і почніть реванш із його пристрою. Реванш мусить початися на обох пристроях з новою дошкою — і без жодного повідомлення про помилку ні на тому, ні на іншому.',
				en: 'Finish a game in which a guest took over the lead, and start the rematch from their device. The rematch must start on both devices with a new board — and with no error message on either of them.'
			},
			coverage: 'manual',
			negative: true
		},
		{
			/*
			 * ВІКНО ВИКЛАДКИ (сьомий аудит, R7.1). Правило смуги доводить тест `reloadBanner`; руками —
			 * справжня викладка під відкритою партією.
			 */
			id: 'online_26',
			category: { uk: 'Зайти в кімнату', en: 'Getting into a room' },
			text: {
				uk: 'Грайте партію, поки виходить нова версія сайту (або почніть її до викладки й грайте ще ~5 хв після). Посеред партії смуги «Вийшла нова версія гри» бути не мусить — партія йде далі; після фіналу й у лобі смуга мусить зʼявитися.',
				en: 'Play a game while a new version of the site goes out (or start it before the deploy and keep playing for ~5 min after). Mid-game there must be no «A new version of the game is out» strip — the game goes on; after the final and in the lobby the strip must appear.'
			},
			coverage: 'manual',
			testid: 'net-lost-text',
			negative: true
		},
		{
			/*
			 * ПІДСУМОК ВІКНОМ ПОВЕРХ КАРТОК (прохання автора 2026-09-28, відповідь A). Порядок блоків,
			 * «Подивитися на картки» й реванш перевіряє `OnlineRoom.test.ts`; як воно виглядає на
			 * телефоні й чи видно картки під вікном — лише очима.
			 */
			id: 'online_32',
			category: { uk: 'Дошка', en: 'The board' },
			text: {
				uk: 'Дограйте партію на двох пристроях. Підсумок мусить зʼявитися вікном поверх карток: «Перемога: …» або «Нічия», під ним гравці з рахунком (переможець першим і в обводці) і «Ходів», а ще нижче — кнопки однакової ширини. Картки мусять вгадуватися під вікном. «Подивитися на картки» мусить сховати вікно, а кнопка «Підсумок» унизу — повернути. Після «Зіграти ще» підсумок нової партії знову мусить бути вікном.',
				en: 'Finish a game on two devices. The result must appear as a window over the cards: «Winner: …» or «A draw», the players with their scores below it (the winner first and outlined) and «Moves», and the buttons of equal width under all that. The cards must be guessable under the window. «Look at the cards» must hide the window, and the «Results» button at the bottom must bring it back. After «Play again» the next game’s result must again be a window.'
			},
			steps: {
				uk: [
					'Дограйте партію «Знайди пару» на двох пристроях до відкриття всіх пар.',
					'Огляньте вікно підсумку поверх дошки карток.',
					'Натисніть «Подивитися на картки», потім унизу натисніть «Підсумок».',
					'На пристрої господаря натисніть «Зіграти ще», дограйте нову партію й переконайтеся, що вікно підсумку зʼявляється знову.'
				],
				en: [
					'Finish a two-device «Find a pair» match until every pair is found.',
					'Inspect the results overlay above the card board.',
					'Press «Look at the cards», then press «Results» at the bottom.',
					'On the host device press «Play again», complete the rematch, and check the results overlay opens again.'
				]
			},
			coverage: 'manual',
			testid: 'pairs-show-cards-btn'
		}
	]
};
