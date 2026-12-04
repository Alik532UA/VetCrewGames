<script lang="ts">
	import { WifiOff } from '@lucide/svelte';
	import { t, formatFont } from '#lib/i18n/index.ts';
	import MemoryCard from '#lib/components/MemoryCard.svelte';
	import MemoryDeck from '#lib/components/MemoryDeck.svelte';
	import YouTag from '#lib/components/ui/YouTag.svelte';
	import PlayerBadge from '#lib/components/ui/PlayerBadge.svelte';
	import Flag from '#lib/components/ui/Flag.svelte';
	import Avatar from '#lib/components/ui/Avatar.svelte';
	import TimerBar from '#lib/components/ui/TimerBar.svelte';
	import PairsResult from './PairsResult.svelte';
	import type { CrossGameLinks } from '#lib/utils/crossGame.ts';
	import type { PairsMatch } from '#lib/controllers/pairsMatch.svelte.ts';

	/**
	 * Спільна партія «Знайди пару»: табло, дошка й підпис «чия черга».
	 *
	 * Компонент нічого не вирішує — навіть пауза перед перегортанням належить
	 * матчу, бо оголошує її ходом той, чия черга. Тут лишається показ і дотик.
	 */
	interface Props {
		match: PairsMatch;
		/** Хто я: підсвітити свій рядок у таблі. */
		me: string;
		/** Хто зараз на звʼязку. Присутність — окрема гілка бази. */
		online: string[];
		/** Нова партія; `undefined` — я не господар, і роздавати не мені. */
		onRematch?: () => void;
		/** Закрити кімнату назовсім. Так само лише господар. */
		onClose?: (to?: string) => void;
		/** Вийти з кімнати й піти в меню («Головне меню» гостя). */
		onLeave?: (to?: string) => void;
		/**
		 * Я дивився — і хочу грати наступну. `undefined` — я вже гравець. Без цього
		 * глядач дограної партії лишався глядачем назавжди (аудит 2026-09-25).
		 */
		onPlayNext?: () => void;
		/**
		 * Забрати чергу в того, хто зник. `undefined` — ще не час або не мені.
		 *
		 * Кнопка з'являється лише коли межа очікування вийшла: доки суперник на
		 * звʼязку, нікого не підганяють.
		 */
		onYield?: () => void;
		/**
		 * Завершити партію, з якої суперник не вернувся. Умова та сама, що в
		 * `onYield`, — тож обидві кнопки зʼявляються разом, і людина вибирає, грати
		 * далі самій чи закінчити.
		 */
		onEnd?: () => void;
		/**
		 * Скільки лишилося ПОТОЧНОМУ ходові, у мілісекундах. `null` — ходу немає.
		 *
		 * Число приходить ГОТОВИМ, бо позначку часу знає контролер, а не екран.
		 * Рахується для будь-якого ходу, а не лише для чужого: смуга мусить іти в
		 * обох гравців, інакше вона зникає й зʼявляється на кожному ході.
		 */
		turnLeftMs?: number | null;
		/**
		 * НА ЯКІ КАРТКИ ДИВЛЯТЬСЯ ІНШІ: uid → індекс.
		 *
		 * Прохання автора: «наведення на картку — бачать усі в грі». Свого тут немає:
		 * його гравець і так бачить курсором.
		 */
		hovers?: Record<string, number>;
		/** Сказати кімнаті, на що я дивлюся. `null` — ні на що. */
		onpoint?: (card: number | null) => void;
		/** Чи я господар: лише він створює кімнату іншої гри. */
		amHost?: boolean;
		/**
		 * Адреси переїзду в другу гру. Будує їх сторінка, бо це навігація.
		 *
		 * Дошка про маршрути не знає навмисно: інакше компонент показу тягнув би
		 * `langPath` і перелік маршрутів, тобто знав би, де в проєкті лежать ігри.
		 */
		cross: CrossGameLinks;
	}

	let {
		match,
		me,
		online,
		onRematch,
		onClose,
		onLeave,
		onPlayNext,
		onYield,
		onEnd,
		turnLeftMs = null,
		hovers = {},
		onpoint,
		amHost = false,
		cross
	}: Props = $props();

	/**
	 * Індекси, на які дивляться інші. Множина, бо питання до неї — «а цей?».
	 *
	 * Хто саме дивиться, дошка не показує навмисно: у партії на двох це відомо
	 * без підпису, а підпис на картці закрив би саму картку.
	 */
	const pointedAt = $derived(new Set(Object.values(hovers)));

	/**
	 * Хто з гравців зник із гілки присутності.
	 *
	 * Себе тут не буде: власний запис живий доти, доки жива вкладка, — а якби він
	 * зник, цього екрана вже ніхто не бачив би.
	 */
	const away = $derived(match.players.filter((player) => !online.includes(player.uid)));

	/** Скільки пар зібрав кожен: рахунок живе в правилах, не в кімнаті. */
	const scoreOf = (uid: string) => match.game.players.find((p) => p.id === uid)?.score ?? 0;

	/**
	 * ЧУЖІ ПЛИТКИ ДРІБНІШІ (як у Вікторині, QuizScores):
	 * поточний гравець 100%, решта гравців на 12% менші (`OTHER_TILE = 0.88`).
	 */
	const OTHER_TILE = 0.88;
	const iPlay = $derived(match.players.some((player) => player.uid === me));
	const tileScale = (uid: string) => (iPlay && uid !== me ? OTHER_TILE : 1);
	const weight = $derived(match.players.reduce((sum, player) => sum + tileScale(player.uid), 0));
</script>

<div class="board">
	<!--
		Підпис черги — головне, що людина шукає очима в спільній грі. Тому окремим
		ЧЕРГА БІЛЬШЕ НЕ ПИШЕТЬСЯ СЛОВАМИ НА ЕКРАНІ — але лишається для скрінрідера.

		Прохання автора: «навіщо "Хід: Сердитий Вовк", якщо видно, хто ходить…
		контейнер зайвий». Він має рацію про ОКО: обводка в таблі показує того, хто
		ходить, точніше за підпис — вона стоїть на самому гравці, а не називає його
		імʼя вдруге.

		Але скрінрідеру обводка не каже нічого, і колір теж (WCAG 1.4.1). Тому рядок
		лишився в розмітці під `.visually-hidden`: на екрані його немає, у живому
		регіоні він є, і зміна черги оголошується так само, як доти. Прибрати його
		цілком означало б зробити гру для незрячих нечитною — а це не те, про що
		просив автор.

		`formatFont` тут НЕ застосовується: він міняє кириличну «і» на латинську,
		щоб літера була у шрифті, — а це потрібно тому, що МАЛЮЄТЬСЯ. Те, що читає
		машина, від такої підміни вимовляється покручем (див. AGENTS.md).

		Гілки «партія скінчилася» тут немає, і це попереднє прохання автора: вікно
		підсумку (`PairsResult`) каже «Нічия» й показує кнопку «Зіграти ще», тобто містить
		те саме з подробицями. Разом із гілкою туди переїхав і `role="status"`.
	-->
	{#if !match.over}
		<p class="visually-hidden" role="status" data-testid="pairs-turn-status">
			{#if match.myTurn}
				{t('pairs.yourTurn')}
			{:else}
				{t('pairs.waitingFor')}: {match.actor?.name ?? '—'}
			{/if}
		</p>
	{/if}

	<!--
		СМУГА ЧАСУ ХОДУ — та сама, що у вікторині (`ui/TimerBar.svelte`).

		Прохання автора: «краще додай таймер, який вже реалізований в вікторині».
		Замінює вона рядок «Забрати хід можна за 0:43», який стояв окремою панеллю й
		зʼявлявся на початку кожного чужого ходу: «гра постійно стрибає через рядок».

		Смуга йде на КОЖНОМУ ході, а не лише на чужому, і це головне рішення тут.
		Показувати її тільки тоді, коли можна забрати чергу, означало б повернути те
		саме стрибання, просто тонше на шість пікселів. Заодно вона правдива: межа
		стосується й мого ходу — просто діяти за нею може суперник, а не я.
	-->
	{#snippet timer()}
		<TimerBar
			leftMs={turnLeftMs ?? 0}
			limitMs={match.turnLimitMs}
			label={t('pairs.turnTimer')}
			testId="pairs-turn-progress"
		/>
	{/snippet}

	<!--
		ПІДСУМОК — ВІКНОМ ПОВЕРХ КАРТОК (`PairsResult`, прохання автора 2026-09-28): картки
		лишаються на місці під підкладкою, бо після партії на них дивляться — «а де ж була та
		друга сова», — і вікно можна сховати, щоб роздивитися їх.
	-->
	{#if match.over}
		<PairsResult {match} {me} {onRematch} {onClose} {onLeave} {onPlayNext} {amHost} {cross} />
	{/if}

	<!--
		КОЖЕН ГРАВЕЦЬ — У СВОЄМУ КОНТЕЙНЕРІ, і рахунок ходів теж.

		Прохання автора: «кожен гравець в окремому графічному контейнері (і Ходів
		теж), щоб візуально виглядало окремо». Доти всі троє лежали в одній панелі
		(`board__score.text-panel`), тобто рядок читався як одне речення: «Спритний
		Яструб (ви): 7 Величезний Синій Кит: 7 Ходів: 26». Де закінчується один
		гравець і починається другий, доводилося визначати по двокрапках.

		Сам рядок фону більше не має — його мають плитки. Тло на тлі дало б шов на
		межі й нічого більше.
	-->
	<div class="board__top">
		<div class="board__score scores-shell">
			<div class="scores-list" style:--count={match.players.length} style:--weight={weight}>
				{#each match.players as player (player.uid)}
					<!--
						ПОЗНАЧКИ ПОПЕРЕДУ, а не в хвості рядка.

						Прохання автора дослівно: «статуси треба ставити на початку» — замість
						«Плавна Манта: 0 (немає звʼязку)» очікується «(немає звʼязку) Плавна
						Манта: 0». Причина не в смаку: у хвості позначка стоїть ПІСЛЯ рахунку,
						тобто щоб дізнатися стан гравця, доводиться дочитати плитку до кінця, а
						на вузькому екрані ще й після переносу. Попереду вона читається як мітка
						рядка — так само, як мітка теки стоїть перед назвою, а не після.

						Побічний виграш: `role="status"` на самій плитці. Доти «суперник зник»
						оголошувала панель застою, і саме той рядок прибрано як дубль; тепер
						оголошує плитка, у якій пілюля зʼявляється. Регіон живе з монтування, тож
						поява пілюлі — саме та зміна, яку скрінрідер читає (регіон, створений
						РАЗОМ із вмістом, не оголошує нічого).
					-->
					{@const isAway = !online.includes(player.uid) || match.left.includes(player.uid)}
					<span
						class="board__player text-panel"
						class:board__player--turn={player.uid === match.actor?.id}
						class:board__player--other={tileScale(player.uid) !== 1}
						class:board__player--away={isAway}
						role="status"
						data-testid="pairs-player-{player.uid}-status"
					>
						{#if player.uid === me}<YouTag />{/if}
						<!--
							СТАН СЛОВАМИ, а не лише стилем.

							Доти «немає звʼязку» передавалося перекресленням і прозорістю — тобто
							скрінрідер не отримував нічого, а очима це читалося як «видалено» або
							«недоступно», хоч людина могла просто зайти в тунель. Тепер причина
							написана, а стиль лишається підказкою, а не єдиним джерелом.
						-->
						{#if isAway}
							<PlayerBadge tone="away">{@html formatFont(t('pairs.away'))}</PlayerBadge>
							<span class="board__away-icon" aria-hidden="true">
								<WifiOff size={12} />
							</span>
						{/if}
						<Flag code={match.members.find((m) => m.uid === player.uid)?.country} />
						<Avatar avatar={match.members.find((m) => m.uid === player.uid)?.avatar} />
						<!--
							ІМʼЯ, ДВОКРАПКА Й РАХУНОК — на компʼютері всі разом,
							на мобільному імʼя приховано для екрана, лишається рахунок біля аватарки.
						-->
						<span class="board__who">
							<span class="board__name">{player.name}</span>
							<span class="board__sep">: </span>
							<b class="board__score-val">{scoreOf(player.uid)}</b>
						</span>
					</span>
				{/each}
			</div>
		</div>
		<span class="board__moves text-panel" data-testid="pairs-moves-value">
			{@html formatFont(t('memory.moves'))}: {match.game.moves}
		</span>
	</div>

	<!--
		ДОШКА — УСЯ НА ЕКРАНІ (`MemoryDeck`, прохання автора 2026-09-26), а смуга часу
		ходу — над нею й рівно в її ширину: смуга на `width: 100%` йшла б від краю до
		краю над дошкою в півтора рази вужчою й читалася б як смужка сторінки, а не як
		час цієї партії. Тепер обидві рахуються від тієї самої коробки. Колонки — з
		КІМНАТИ, а не з екрана: сітка, яку перебудовує ширина вікна, стирає запамʼятане.
	-->
	<MemoryDeck
		cols={match.game.cols}
		count={match.game.slots.length}
		testId="pairs-deck-container"
		above={turnLeftMs !== null ? timer : undefined}
		reserveAbove={!match.over}
	>
		{#each match.game.slots as slot, index (slot.card.id)}
			<MemoryCard
				{slot}
				position={index + 1}
				disabled={!match.myTurn || match.over}
				waiting={!match.myTurn}
				pointed={pointedAt.has(index)}
				onpoint={(over) => onpoint?.(over ? index : null)}
				onflip={() => match.flip(index)}
				testId="pairs-card-btn-{slot.card.id}"
			/>
		{/each}
	</MemoryDeck>

	<!--
		«ЗАБРАТИ ХІД» — КНОПКА, А НЕ АВТОМАТИКА, і ця панель тільки про неї.

		Присутність гасне сама, і вона НЕ лежить у журналі ходів, отже не має права
		змінювати стан партії: інакше дошки розійшлися б залежно від того, чий сокет
		обірвався першим. Тому діяти замість того, хто стоїть, — це хід, який робить
		людина й однаково перевіряють усі.

		ДВІ ЗМІНИ, І ОБИДВІ ПРОТИ СТРИБАННЯ ДОШКИ.

		Перша — умова показу. Тут стояло «межа застосовна», тобто панель зʼявлялася
		на початку КОЖНОГО чужого ходу з відліком «Забрати хід можна за 1:02», і
		зникала на кожному своєму. Автор сказав: «гра постійно стрибає через рядок» і
		«навіщо взагалі ця інформація з самого початку ходу?». Ні для чого:
		дізнаватися про межу на першій секунді ходу нема потреби. Тепер умова — сама
		ДІЯ (`onYield`), тобто панель є лише тоді, коли є що натиснути. Час, що
		спливає, показує смуга вище, і вона з місця не рухається.

		Друга — місце. Панель стоїть ПІД дошкою, а не над нею: зʼявляючись зверху,
		вона зсувала вниз усі картки, тобто людина цілила в картку, а тицяла в іншу.
		Знизу її поява нічого не зсуває.
	-->
	{#if !match.over && onYield}
		<div class="board__stall text-panel" role="status" data-testid="pairs-stall-panel">
			{#if away.length === 0}
				<!--
					Присутність є, а ходу немає: людина сидить у вкладці й не грає. Пілюлі
					«немає звʼязку» в таблі в цьому разі НЕМА (вона від присутності), тож
					причину каже панель — інакше дві кнопки стояли б без пояснення.
				-->
				<span data-testid="pairs-stall-idle-text">
					{@html formatFont(t('pairs.opponentGone'))}
				</span>
			{/if}

			<button type="button" class="chip" onclick={onYield} data-testid="pairs-yield-btn">
				{@html formatFont(t('pairs.takeTurn'))}
			</button>
			{#if onEnd}
				<button type="button" class="chip" onclick={onEnd} data-testid="pairs-end-btn">
					{@html formatFont(t('pairs.endMatch'))}
				</button>
			{/if}
		</div>
	{/if}
</div>

<style>
	/*
	 * Дошка займає ЗАЛИШОК висоти сторінки: розмір карток рахує `MemoryDeck` від
	 * своєї коробки, тож тут лише те, щоб коробці було звідки тягнутися.
	 */
	.board {
		position: relative;
		display: flex;
		flex: 1;
		flex-direction: column;
		align-items: center;
		gap: var(--space-sm);
		width: 100%;
		min-height: 0;
		container-type: inline-size;
	}

	/*
	 * «ЗАБРАТИ ХІД» — НАКЛАДКОЮ ВНИЗУ, а не рядком під дошкою (прохання автора: її
	 * поява нічого не мусить зсувати). Під дошкою вона тепер забирала б висоту в
	 * коробки, і картки меншали б саме тоді, коли панель зʼявилась. Накладка ж
	 * стоїть лише на ЧУЖОМУ ході, коли свої картки однаково не перевертаються.
	 */
	.board__stall {
		position: absolute;
		inset-inline: 0;
		bottom: 0;
		z-index: 1;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: var(--space-sm);
		width: fit-content;
		margin-inline: auto;
		font-size: var(--font-size-sm);
	}

	.chip {
		min-height: 44px;
		padding: 0 var(--space-md);
		border-radius: var(--radius-sm);
		background: var(--color-bg-card);
		color: inherit;
		font: inherit;
		cursor: pointer;
	}

	/*
	 * Сам рядок — лише розкладка: фон мають плитки всередині. Проміжок менший за
	 * доти (`--space-md` → `--space-sm`): межу тепер тримає не порожнє місце, а
	 * край плитки, і від великого проміжку рядок просто розповзався.
	 */
	.board__top {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: var(--space-sm);
		width: 100%;
	}

	.board__score {
		display: contents;
	}

	.scores-list {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		/* Плюс 4px по краях — щоб обводка активного гравця (`outline` + `offset` = 3px) не різалася й не тулилася до сусіда. */
		gap: calc(var(--space-sm) + var(--space-xs));
		padding: 4px;
		font-variant-numeric: tabular-nums;
	}

	/* Чия черга — видно й тут: підпис вище відповідає на питання, табло показує рахунок. */
	/* Прапор і підпис в один рядок: без цього прапор злітає на базову лінію. */
	.board__player {
		--k: 1;
		display: inline-flex;
		align-items: center;
		gap: calc(5px * var(--k));
		padding: calc(4px * var(--k)) calc(var(--space-sm) * var(--k));
		border-radius: var(--radius-sm);
		font-size: calc(var(--font-size-sm) * var(--k));
		--avatar-box: calc(22px * var(--k));
	}

	.board__player--other {
		--k: 0.88;
	}

	.board__player :global(.flag) {
		width: auto;
		height: calc(14px * var(--k));
	}

	.board__who {
		display: inline;
	}

	.board__name,
	.board__sep,
	.board__score-val {
		display: inline;
	}

	/*
	 * ЧИЯ ЧЕРГА — ОБВОДКА, А НЕ КОЛІР ТЕКСТУ.
	 *
	 * Прохання автора: «колір тексту не міняти, а робити обводку гравця, що
	 * ходить».
	 */
	.board__player--turn {
		font-weight: var(--font-weight-bold);
		outline: 2px solid var(--color-accent);
		outline-offset: 1px;
	}

	/*
	 * Звʼязок обірвався. Не «вийшов»: людина могла просто зайти в тунель.
	 */
	.board__player--away {
		opacity: 0.55;
	}

	/* На широкому екрані статус показує бейдж «немає звʼязку», на телефоні — цей значок. */
	.board__away-icon {
		display: none;
		align-items: center;
		flex-shrink: 0;
	}

	.board__moves {
		display: inline-flex;
		align-items: center;
		padding: 4px var(--space-sm);
	}

	/*
	 * НА МОБІЛЬНОМУ / ВУЗЬКОМУ ЕКРАНІ (до 560px, як у Вікторині):
	 * один горизонтальний рядок, без розривів на 4 окремі рядки.
	 * Ім'я приховане для екрана (залишене для скрінрідера),
	 * видно [Прапор] [Аватар] [Рахунок].
	 */
	@container (max-width: 559px) {
		.board__top {
			flex-direction: column;
			gap: 4px;
		}

		.scores-shell {
			display: block;
			width: 100%;
			max-width: 100%;
			overflow-x: auto;
		}

		.scores-list {
			flex-wrap: nowrap;
			justify-content: safe center;
			gap: calc(var(--space-sm) + var(--space-xs));
		}

		.board__player {
			--a: clamp(18px, calc((100vw - 40px) / var(--weight) / 3), 32px);
			flex-shrink: 0;
			padding: calc(var(--a) * 0.16 * var(--k)) calc(var(--a) * 0.28 * var(--k));
			gap: calc(var(--a) * 0.2 * var(--k));
			--avatar-box: calc(var(--a) * var(--k));
		}

		.board__player :global(.flag) {
			height: calc(var(--a) * 0.64 * var(--k));
		}

		.board__name,
		.board__sep,
		.board__player :global(.badge) {
			position: absolute;
			width: 1px;
			height: 1px;
			margin: -1px;
			padding: 0;
			overflow: hidden;
			clip: rect(0 0 0 0);
			white-space: nowrap;
			border: 0;
		}

		.board__score-val {
			font-size: calc(var(--a) * 0.75 * var(--k));
			font-weight: var(--font-weight-bold);
		}

		.board__away-icon {
			display: inline-flex;
		}

		.board__moves {
			font-size: var(--font-size-xs);
			padding: 2px var(--space-sm);
		}
	}
</style>
