<script lang="ts">
	import { Users } from '@lucide/svelte';
	import { t, formatFont } from '#lib/i18n/index.ts';
	import type { LobbyRoom } from '#lib/net/lobby.ts';
	import type { ResumeRoom } from '#lib/controllers/lobbyFeed.svelte.ts';
	import Flag from '#lib/components/ui/Flag.svelte';
	import Avatar from '#lib/components/ui/Avatar.svelte';
	import type { TranslationKey } from '#lib/i18n/translations/uk.ts';

	/**
	 * Перелік відкритих кімнат — у другому стовпці хабу «Грати онлайн», ОБИДВІ ГРИ РАЗОМ, і в
	 * кожному рядку — чия це гра (рішення автора 2026-09-26, 6-A). Доти перелік був на
	 * сторінці кожної гри окремо, і кімнати другої гри з неї видно не було.
	 *
	 * ## Навіщо
	 *
	 * Доти зайти в спільну партію можна було ЛИШЕ за пʼятилітерним кодом, який
	 * хтось мусив продиктувати. Тобто гра з незнайомцем була неможлива в принципі
	 * — і не через недогляд: код кімнати і є її пароль, тому правила бази прямо
	 * забороняють перелічувати `rooms`. Ціна й механіка окремої гілки описані в
	 * `net/lobby.ts`; тут — лише те, що видно.
	 *
	 * ## Компонент не знає мережі
	 *
	 * Він отримує масив і кличе те, що дали. Тому список перевіряється без бази, а
	 * сторінка лишається єдиним місцем, яке знає про Firebase.
	 *
	 * ## КІМНАТИ ДРУЗІВ УГОРІ СПИСКУ
	 *
	 * Доти цього не було, і не через недогляд: друзі — це два акаунти, взаємно
	 * підписані один на одного, а акаунтів у грі не було ЗОВСІМ. Анонімний `uid`
	 * живе доки живе сховище браузера, тож ні підписатися, ні впізнати того
	 * самого гравця наступного дня було нічим.
	 *
	 * Тепер акаунти є (`net/account.ts`, `net/follows.ts`), і закріплення стало
	 * можливим: сюда приходить перелік `uid` друзів, а рядок кімнати вже несе
	 * `hostUid`. Порожній перелік означає «друзів немає або акаунта немає» — і в
	 * обох випадках список виглядає так, як виглядав доти.
	 */
	interface Props {
		rooms: LobbyRoom[];
		/**
		 * Мої партії, які вже йдуть, — ЗАКРІПЛЕНІ над списком.
		 *
		 * Джерело інше, ніж у `rooms`, і це головне тут: перелік читається з
		 * `lobby`, спільної гілки, а ці — з приватного індексу `myRooms/{uid}`.
		 * Тому закріплений рядок не розкриває нікому нічого: у ньому лежить код,
		 * який я й так знаю, бо це моя кімната.
		 *
		 * У `lobby` розпочатих партій немає навмисно (див. `net/lobby.ts`), і саме
		 * тому вернутися в свою було нічим: код жив лише в адресі й губився разом
		 * із вкладкою.
		 */
		resume: ResumeRoom[];
		/**
		 * `uid` друзів — їхні кімнати стоять ОКРЕМОЮ групою зверху.
		 *
		 * Група, а не просто інший порядок: «кімнати друзів» — це відповідь на
		 * інше питання, ніж «які кімнати відкриті». Перемішані з рештою вони
		 * вимагали б порівнювати кожен рядок із пам’яттю про те, хто друг.
		 */
		friends: readonly string[];
		/**
		 * Чи лишилося щось за межею запиту.
		 *
		 * Не «усього N»: запит обмежений правилом бази, тож повної кількості не знає
		 * навіть клієнт (див. `net/lobby.ts`). На питання «чи все я бачу» цього
		 * досить, а числа, якого ніхто не знає, тут не вигадується.
		 */
		hasMore: boolean;
		/** Перелік не читається (правила не викладені). Показуємо чому, а не порожнечу. */
		unavailable: boolean;
		/** Поки триває вхід, кнопки не приймають повторних натискань. */
		busy: boolean;
		/** Зайти — з грою рядка: у кімнату веде сторінка САМЕ її гри. */
		onEnter: (code: string, gameId: string) => void;
		/**
		 * Закрити свою кімнату, у якій уже нікого немає. `undefined` — кнопки немає.
		 *
		 * Показується лише господареві й лише поки кімната ЩЕ СВІЖА (до п'яти
		 * хвилин тиші): доти людина пам'ятає, що це за партія. Далі рядок зникає сам,
		 * і питати вже нема про що.
		 */
		onClose?: (code: string, gameId: string) => void;
	}

	let { rooms, resume, friends, hasMore, unavailable, busy, onEnter, onClose }: Props = $props();

	/*
	 * Дві групи з одного масиву, і порядок усередині кожної НЕ міняється:
	 * перелік приїжджає впорядкованим за свіжістю (`net/lobby.ts`), і
	 * пересортувати його тут означало б дві різні відповіді на «яка кімната
	 * найновіша» на одному екрані.
	 */
	/** Чия гра — підписом у рядку; невідома гра (новіша збірка) лишається без підпису. */
	const GAME_NAME: Record<string, TranslationKey> = {
		quiz: 'menu.quiz',
		pairs: 'menu.game.memory'
	};

	const friendly = $derived(rooms.filter((room) => friends.includes(room.hostUid)));
	const others = $derived(rooms.filter((room) => !friends.includes(room.hostUid)));

	/*
	 * Обрізку видно РЯДКОМ, а не мовчки (NO-SILENT-CAPS).
	 *
	 * Список без цього рядка читався б як «це всі кімнати», і людина, яка не
	 * знайшла потрібну, вирішила б, що її немає. Тепер це `hasMore` із мережевого
	 * шару — обчислювати тут нічого.
	 */
</script>

<section class="rooms">
	<h2 class="rooms__title">{@html formatFont(t('pairs.rooms'))}</h2>

	<!--
		ШВИДКОЇ ГРИ ТУТ БІЛЬШЕ НЕМА — її місце заступив «Автоматичний пошук», перша
		дорога хабу (`online/SearchWindow`). Причина в тому, що він не є одним із
		рівноправних варіантів: вона робить те саме, що всі блоки разом, тільки без
		вибору. Усередині панелі зі списком він читався б як «спосіб зайти в
		кімнату зі списку», хоч він і чекатиме, коли списку немає.
	-->
	<!--
		ЗАКРІПЛЕНІ ЗВЕРХУ — і поза `{#if unavailable}`.

		Це не косметика порядку: недоступний перелік і своя розпочата партія — різні
		джерела. `lobby` міг не прочитатися (правила, мережа), а індекс `myRooms`
		прочитався — і рядок «вернутися в партію» мусить бути там, бо саме тоді він
		найпотрібніший: список порожній, а гра йде.
	-->
	{#if resume.length > 0}
		<ul class="rooms__list rooms__list--resume" data-testid="online-resume-list">
			{#each resume as room (room.code)}
				<li class="rooms__item rooms__item--resume" data-testid="online-resume-{room.code}-item">
					<span class="rooms__who">
						<!--
							КОД У САМОМУ РЯДКУ, а не лише в локаторі: три партії підряд
							виглядали однаково, і вибрати «ту саму» було неможливо — тільки
							вгадати.
						-->
						<span class="rooms__host">
							<span>{@html formatFont(t('pairs.resume'))}</span>
							<span class="rooms__code">#{room.code}</span>
						</span>
						<span class="rooms__players">
							{#if GAME_NAME[room.gameId]}
								<span class="rooms__game">{@html formatFont(t(GAME_NAME[room.gameId]))}</span>
							{/if}
							<span class="rooms__status">{@html formatFont(t('pairs.resumeHint'))}</span>
						</span>
					</span>
					<!--
						Стан кімнати звірено РАЗ, коли перелік читався (`LobbyFeed.load`,
						серверним часом). Годинник тут не потрібен: перелік своїх партій не
						оновлюється сам, і тикати таймером заради кнопки, що зникла б на очах, —
						розряджений акумулятор і нічого більше.
					-->
					<span class="rooms__actions">
						{#if onClose && room.amHost && room.life === 'idle'}
							<button
								type="button"
								class="rooms__close btn-secondary"
								onclick={() => onClose(room.code, room.gameId)}
								aria-label="{t('pairs.closeRoom')}: {room.code}"
								data-testid="online-resume-{room.code}-close-btn"
							>
								{@html formatFont(t('pairs.closeRoom'))}
							</button>
						{/if}
						<button
							type="button"
							class="rooms__enter btn-accent"
							onclick={() => onEnter(room.code, room.gameId)}
							aria-disabled={busy}
							aria-label="{t('pairs.resume')}: {room.code}"
							data-testid="online-resume-{room.code}-btn"
						>
							{@html formatFont(t('pairs.resumeOne'))}
						</button>
					</span>
				</li>
			{/each}
		</ul>
	{/if}

	{#if unavailable}
		<p class="rooms__hint" data-testid="online-rooms-unavailable-hint">
			{@html formatFont(t('pairs.roomsUnavailable'))}
		</p>
	{:else if rooms.length === 0}
		<div class="rooms__empty-state">
			<p class="rooms__empty" data-testid="online-rooms-empty-hint">
				{@html formatFont(t('pairs.noRooms'))}
			</p>
			<p class="rooms__hint">{@html formatFont(t('pairs.noRoomsHint'))}</p>
		</div>
	{:else}
		<!--
			ДВІ ГРУПИ, а не інший порядок в одному списку.
		
			«Кімнати друзів» — відповідь на інше питання, ніж «які кімнати відкриті».
			Перемішані з рештою, вони вимагали б порівнювати кожен рядок із памʼяттю
			про те, хто друг; окремою групою з підписом це видно з одного погляду.
		
			Імʼя господаря показується БЕЗ коду кімнати. Код і так лежить у ключі
			запису, тобто його вже видно кожному, хто читає перелік; але показувати
			його рядком означало б запрошувати переписати код замість натиснути
			кнопку. Прапор стоїть ПЕРЕД імʼям: рядки скануються очима зліва, і прапор
			видно з одного погляду, а імʼя треба прочитати.
		-->
		{#snippet roomRow(room: LobbyRoom)}
			<li class="rooms__item" data-testid="online-room-{room.code}-item">
				<span class="rooms__who">
					<span class="rooms__host">
						<Flag code={room.hostCountry} />
						<Avatar avatar={room.hostAvatar} />
						{room.hostName}
					</span>
					<span class="rooms__players">
						{#if GAME_NAME[room.gameId]}
							<span class="rooms__game" data-testid="online-room-{room.code}-game-text">
								{@html formatFont(t(GAME_NAME[room.gameId]))}
							</span>
						{/if}
						<span class="rooms__count">
							<Users size={14} aria-hidden="true" />
							{@html formatFont(t('pairs.players'))}: {room.players}
						</span>
					</span>
				</span>
				<button
					type="button"
					class="rooms__enter btn-secondary"
					onclick={() => onEnter(room.code, room.gameId)}
					aria-disabled={busy}
					aria-label="{t('pairs.enter')}: {room.hostName}"
					data-testid="online-room-{room.code}-btn"
				>
					{@html formatFont(t('pairs.enter'))}
				</button>
			</li>
		{/snippet}

		{#if friendly.length > 0}
			<h3 class="rooms__group">{@html formatFont(t('pairs.friendsRooms'))}</h3>
			<ul class="rooms__list" data-testid="online-friend-rooms-list">
				{#each friendly as room (room.code)}
					{@render roomRow(room)}
				{/each}
			</ul>
		{/if}

		{#if others.length > 0}
			<ul class="rooms__list" data-testid="online-rooms-list">
				{#each others as room (room.code)}
					{@render roomRow(room)}
				{/each}
			</ul>
		{/if}

		{#if hasMore}
			<p class="rooms__hint" data-testid="online-rooms-trimmed-hint">
				{@html formatFont(t('pairs.shownNewest'))}: {rooms.length}
			</p>
		{/if}
	{/if}
</section>

<style>
	/* Код — тим самим кольором панелі (для контрасту >4.5:1 у всіх темах), але звичайним накресленням,
	   щоб не сперечатися із заголовком. */
	.rooms__code {
		font-weight: var(--font-weight-normal);
		font-variant-numeric: tabular-nums;
		color: var(--color-text-on-panel);
	}

	/*
	 * «Закрити» навмисно тихіша за «Повернутися»: це дія на випадок «я туди більше
	 * не піду», і вона не мусить конкурувати з тією, по яку сюди прийшли.
	 */
	.rooms__close {
		flex-shrink: 0;
		min-height: max(44px, calc(var(--fill-u) * 2.5));
		padding: 0 var(--space-sm);
		border-radius: var(--radius-sm);
		font: inherit;
		font-size: var(--font-size-sm);
	}

	.rooms__actions {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: var(--space-xs);
		flex-shrink: 0;
	}

	.rooms {
		display: flex;
		flex-direction: column;
		gap: var(--space-sm);
	}

	/* Підпис групи: дрібніший за заголовок списку, але тим самим кольором. */
	.rooms__group {
		margin: var(--space-xs) 0 0;
		font-size: var(--font-size-xs);
		font-weight: var(--font-weight-bold);
		color: var(--color-text-on-panel);
		text-transform: uppercase;
	}

	.rooms__title {
		margin: 0;
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-bold);
		color: var(--color-text-on-panel);
		text-transform: uppercase;
	}

	/*
	 * Підказки — КЕГЛЕМ, а не прозорістю.
	 *
	 * `opacity` на тексті цієї панелі опускає пару під 4.5:1, і жодне значення
	 * прозорості її не рятує: заміряно `tests/contrast-runtime.spec.ts`. Те саме
	 * міркування записане в `online/SearchWindow` і в `reserve/BiomePicker`.
	 */
	.rooms__hint {
		margin: 0;
		font-size: var(--font-size-xs);
		color: var(--color-text-on-panel);
	}

	.rooms__empty-state {
		display: flex;
		flex-direction: column;
		gap: var(--space-xs);
	}

	.rooms__list--resume + .rooms__empty-state {
		margin-top: var(--space-xs);
	}

	.rooms__empty {
		margin: 0;
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-bold);
		color: var(--color-text-on-panel);
	}

	.rooms__list {
		display: flex;
		flex-direction: column;
		gap: var(--space-xs);
		margin: 0;
		padding: 0;
		list-style: none;
		/*
		 * Список гортається САМ, а не розтягує сторінку.
		 *
		 * Стеля в `net/lobby.ts` — 20 записів, і двадцять рядків по 44px дають 880px,
		 * тобто більше за вікно телефона. Без цієї межі форма входу переставала
		 * вміщатися, а кнопка «створити кімнату» виїжджала за екран — саме тому межа
		 * тут, а не «на майбутнє».
		 */
		max-height: 40svh;
		overflow-y: auto;
	}

	/*
	 * РЯДОК — ДОВІДКА, А НЕ КНОПКА (прохання автора 2026-09-27: «контейнери з інформацією
	 * відрізняються від кнопок»). Доти рядок мав тло кнопок (`--color-bg-card`), і «Зайти»
	 * на ньому зливалося з ним. Тепер рядок — лише легкий відтінок панелі, а кнопка в
	 * ньому — `.btn-secondary` зі своїм тлом і краєм.
	 */
	.rooms__item {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-sm);
		min-height: 44px;
		padding: var(--space-sm) calc(var(--fill-u) * 0.75);
		border-radius: var(--radius-sm);
		background: color-mix(in srgb, var(--color-text-on-panel), transparent 92%);
		color: var(--color-text-on-panel);
	}

	.rooms__who {
		display: flex;
		flex-direction: column;
		gap: 4px;
		/* Довге імʼя стискається, а не розпирає рядок і не виштовхує кнопку. */
		flex: 1;
		min-width: 0;
	}

	.rooms__host {
		display: flex;
		align-items: center;
		gap: 6px;
		font-weight: var(--font-weight-bold);
		font-size: var(--font-size-sm);
		line-height: 1.25;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.rooms__item--resume .rooms__host {
		flex-wrap: wrap;
		overflow: visible;
		white-space: normal;
	}

	.rooms__players {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px 8px;
		font-size: var(--font-size-xs);
		font-variant-numeric: tabular-nums;
		line-height: 1.35;
	}

	/* Назва гри — компактна пігулка (за взірцем `PlayerBadge`), щоб не зливалася з текстом статусу. */
	.rooms__game {
		display: inline-flex;
		align-items: center;
		padding: 1px 8px;
		border-radius: var(--radius-sm);
		background: color-mix(in srgb, var(--color-text-on-panel), transparent 90%);
		border: 1px solid color-mix(in srgb, var(--color-text-on-panel), transparent 74%);
		font-weight: var(--font-weight-bold);
		line-height: 1.35;
		/* «Знайди пару» — одна назва: у вузькому стовпці вона не мусить ламатися по слову. */
		white-space: nowrap;
	}

	.rooms__count {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		white-space: nowrap;
	}

	.rooms__status {
		line-height: 1.35;
	}

	/* «Зайти» — кнопкою (`.btn-secondary`), своя ж партія — акцентом (`.btn-accent`). */
	.rooms__enter {
		flex-shrink: 0;
		min-height: max(44px, calc(var(--fill-u) * 2.5));
		padding: 0 var(--space-md);
		border-radius: var(--radius-sm);
		font: inherit;
		font-weight: var(--font-weight-bold);
		font-size: var(--font-size-sm);
	}

	/*
	 * ЗАКРІПЛЕНЕ НЕ ГОРТАЄТЬСЯ. Базовий клас має стелю висоти й прокрутку — для
	 * двадцяти чужих кімнат це правильно, для власної партії ні: рядок, у який
	 * треба вернутися, не має права поїхати під межу разом із рештою.
	 */
	.rooms__list--resume {
		max-height: none;
		overflow: visible;
	}

	/*
	 * Рамка, а не інше тло: підмішати в тло рядка акцент означало б завести пару «текст
	 * на тлі», якої гейт контрасту ще не бачив, і завести її в чотирьох темах одночасно.
	 * Рамка виділяє рядок, не торкаючись цієї пари.
	 */
	.rooms__item--resume {
		border: 2px solid var(--color-accent);
	}
</style>
