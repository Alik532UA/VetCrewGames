<script lang="ts">
	import { tick } from 'svelte';
	import { t, formatFont } from '#lib/i18n/index.ts';
	import YouTag from '#lib/components/ui/YouTag.svelte';
	import Flag from '#lib/components/ui/Flag.svelte';
	import Avatar from '#lib/components/ui/Avatar.svelte';
	import GameDialog from '#lib/components/ui/GameDialog.svelte';
	import type { CrossGameLinks } from '#lib/utils/crossGame.ts';
	import type { PairsMatch } from '#lib/controllers/pairsMatch.svelte.ts';
	import { fitLobbyScale } from '#lib/utils/fitLobbyScale.ts';

	/**
	 * ПІДСУМОК СПІЛЬНОЇ «ЗНАЙДИ ПАРУ» — вікном поверх карток (прохання автора 2026-09-28).
	 *
	 * ## Що було не так
	 *
	 * Підсумок стояв рядком над табло й дошкою: заголовок, кнопки різних розмірів і рахунок
	 * гравців — три блоки, що ділили екран із картками. Автор назвав це «дивний скомканий не
	 * структурований UX» і попросив: картки — на тлі, а результати й кнопки — у вікні поверх
	 * них, результати над кнопками.
	 *
	 * ## Як тепер
	 *
	 * Вікно (`ui/GameDialog`, те саме, що «Чекаємо» у вікторині): як скінчилася партія, хто
	 * скільки пар зібрав — від більшого рахунку, — скільки було ходів, а під ними дії. Картки
	 * лишаються під підкладкою.
	 *
	 * «ПОДИВИТИСЯ НА КАРТКИ» (відповідь автора A): після партії на картки дивляться — «а де ж
	 * була та друга сова», — і вікно поверх них не мусить цьому заважати. Воно ховається, а
	 * кнопка «Підсумок» внизу повертає його. Сховане стосується лише ЦІЄЇ партії: реванш
	 * приходить із новим зерном, і його підсумок знову показується вікном.
	 */
	interface Props {
		match: PairsMatch;
		/** Хто я: позначка «ви» у своєму рядку. */
		me: string;
		/** Нова партія; `undefined` — я не господар або пари немає. */
		onRematch?: () => void;
		/** Закрити кімнату й піти туди (`to`) — «Головне меню» господаря. Лише господар. */
		onClose?: (to?: string) => void;
		/** Вийти з кімнати й піти в меню («Головне меню» гостя). */
		onLeave?: (to?: string) => void;
		/** Я дивився — і хочу грати наступну. `undefined` — я вже гравець. */
		onPlayNext?: () => void;
		/** Чи я господар: лише він створює кімнату іншої гри. */
		amHost?: boolean;
		/** Адреси переїзду в другу гру (будує сторінка). */
		cross: CrossGameLinks;
	}

	let { match, me, onRematch, onClose, onLeave, onPlayNext, amHost = false, cross }: Props =
		$props();

	/** Скільки пар зібрав кожен: рахунок живе в правилах, не в кімнаті. */
	const scoreOf = (uid: string) => match.game.players.find((p) => p.id === uid)?.score ?? 0;
	const memberOf = (uid: string) => match.members.find((m) => m.uid === uid);

	/** Хто переміг. `null` — нічия. Відповідь дає матч: те саме число йде в нагороди. */
	const winner = $derived(match.players.find((player) => player.uid === match.winnerUid) ?? null);

	/** Від більшого рахунку до меншого; рівні — у порядку складу (сортування стабільне). */
	const ranked = $derived([...match.players].sort((a, b) => scoreOf(b.uid) - scoreOf(a.uid)));

	/** Для якої партії підсумок сховано, щоб роздивитися картки (за зерном). */
	let cardsFor = $state<number | null>(null);
	const showingCards = $derived(cardsFor === match.seed);

	let cardsButton = $state<HTMLButtonElement>();
	let resultButton = $state<HTMLButtonElement>();

	/*
	 * Фокус іде за кнопкою, що замінила натиснуту: інакше після натиску він падав би на
	 * `body`, і з клавіатури довелося б шукати дорогу назад від початку сторінки.
	 */
	async function showCards() {
		cardsFor = match.seed;
		await tick();
		resultButton?.focus();
	}

	async function showResult() {
		cardsFor = null;
		await tick();
		cardsButton?.focus();
	}
</script>

{#if showingCards}
	<button
		type="button"
		class="result__back fill"
		bind:this={resultButton}
		onclick={showResult}
		data-testid="pairs-show-result-btn"
	>
		{@html formatFont(t('pairs.showResult'))}
	</button>
{:else}
	<GameDialog testId="pairs-result-backdrop">
		<!--
			`role="status"`: кінець партії оголошує саме вікно — рядок черги над дошкою під час
			партії про це мовчить, щоб не казати того самого двічі.
		-->
		<section
			class="result text-panel fill fill-window"
			role="status"
			data-testid="pairs-result-panel"
			use:fitLobbyScale
		>
			<!--
				ЯК партія скінчилася — окремим рядком, і він тут не для повноти. «Перемога: Аня 4:2»
				над тим, хто пішов на другому ході, — правда про рахунок і неправда про партію.
			-->
			{#if match.endedBy !== null}
				<span class="result__hint" data-testid="pairs-ended-early-hint">
					{@html formatFont(t('pairs.endedEarly'))}
				</span>
			{/if}
			<!--
				«Перемога: Аня», а не «Аня перемогла»: імʼя тут вільний рядок, і роду ми не знаємо.
			-->
			<b class="result__title" data-testid="pairs-result-text">
				{#if winner}
					{@html formatFont(t('pairs.won'))}: {winner.name}{#if winner.uid === me} <YouTag />{/if}
				{:else}
					{@html formatFont(t('pairs.draw'))}
				{/if}
			</b>

			<!-- РЕЗУЛЬТАТИ НАД КНОПКАМИ — дослівно прохання автора. -->
			<ul class="result__players">
				{#each ranked as player (player.uid)}
					<li
						class="result__player"
						class:result__player--won={player.uid === match.winnerUid}
						data-testid="pairs-result-{player.uid}-item"
					>
						{#if player.uid === me}<YouTag />{/if}
						<Flag code={memberOf(player.uid)?.country} />
						<Avatar avatar={memberOf(player.uid)?.avatar} />
						<span class="result__name">{player.name}</span>
						<b class="result__score">{scoreOf(player.uid)}</b>
					</li>
				{/each}
			</ul>
			<span class="result__moves" data-testid="pairs-result-moves-value">
				{@html formatFont(t('memory.moves'))}: {match.game.moves}
			</span>

			<!--
				ДІЇ — стовпцем однакової ширини (прохання автора 2026-09-29, та сама схема, що в
				«Гру завершено» вікторини): «Зіграти ще» й «Зіграти у „Вікторину“» — акцентні,
				«Головне меню» — ні (для господаря воно ж закриває кімнату), а «Подивитися на картки» —
				останньою, бо вона нічого не міняє.

				Закриття — ОКРЕМО ВІД «Зіграти ще» (аудит 2026-09-25): господар без пари чує, чого
				бракує, а закрити (піти в меню) може завжди; гість чекає господаря.
			-->
			<div class="result__actions">
				{#if onRematch}
					<button
						type="button"
						class="btn-primary"
						onclick={onRematch}
						data-testid="pairs-rematch-btn"
					>
						{@html formatFont(t('pairs.rematch'))}
					</button>
				{:else if !cross.next && onClose}
					<span class="result__hint" data-testid="pairs-need-players-text">
						{@html formatFont(t('pairs.needPlayers'))}
					</span>
				{:else if !cross.next}
					<span class="result__hint">{@html formatFont(t('pairs.waitingHost'))}</span>
				{/if}
				{#if onPlayNext}
					<button
						type="button"
						class="btn-secondary"
						onclick={onPlayNext}
						data-testid="pairs-play-next-btn"
					>
						{@html formatFont(t('pairs.playNext'))}
					</button>
				{/if}
				<!--
					Посилання, а не кнопки: це навігація, і «відкрити в новій вкладці» мусить працювати.
					Господар створює кімнату іншої гри, решта переходить за оголошеним кодом.
				-->
				{#if cross.next}
					<p class="result__next-hint" data-testid="room-next-hint">
						{@html formatFont(t(cross.nextHint))}
					</p>
					<a href={cross.next} class="btn-primary" data-testid="room-next-link">
						{@html formatFont(t('room.goNext'))}
					</a>
				{:else if amHost}
					<a href={cross.create} class="btn-primary" data-testid="room-other-game-link">
						{@html formatFont(t(cross.createLabel))}
					</a>
				{/if}
				<!--
					«ГОЛОВНЕ МЕНЮ» ГОСПОДАРЯ ЗАКРИВАЄ КІМНАТУ (прохання автора 2026-09-29: «це те саме, що
					Закрити кімнату»): окремої кнопки закриття більше немає, і закрити можна й без пари.
					Гість просто йде.
				-->
				{#if onClose}
					<button
						type="button"
						class="btn-secondary"
						onclick={() => onClose(cross.menu)}
						data-testid="pairs-close-btn"
					>
						{@html formatFont(t('common.mainMenu'))}
					</button>
				{:else}
					<a
						href={cross.menu}
						class="btn-secondary"
						onclick={(e) => {
							if (onLeave) {
								e.preventDefault();
								onLeave(cross.menu);
							}
						}}
						data-testid="pairs-main-menu-link"
					>
						{@html formatFont(t('common.mainMenu'))}
					</a>
				{/if}
				<button
					type="button"
					class="result__cards"
					bind:this={cardsButton}
					onclick={showCards}
					data-testid="pairs-show-cards-btn"
				>
					{@html formatFont(t('pairs.showCards'))}
				</button>
			</div>
		</section>
	</GameDialog>
{/if}

<style>
	.result {
		--lobby-scale: 1;
		--lobby-cta-scale: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: calc(var(--space-md) * var(--lobby-scale, 1));
		padding: calc(var(--space-lg) * var(--lobby-scale, 1));
		overflow-y: auto;
		text-align: center;
	}

	.result__title {
		font-size: calc(var(--font-size-2xl) * min(var(--lobby-scale, 1), 1.2));
	}

	.result__hint {
		font-size: calc(var(--font-size-sm) * var(--lobby-scale, 1));
		opacity: 0.75;
	}

	.result__players {
		display: flex;
		flex-direction: column;
		gap: calc(var(--space-sm) * var(--lobby-scale, 1));
		width: min(100%, calc(var(--fill-u) * 24));
		margin: 0;
		padding: 0;
		list-style: none;
		font-variant-numeric: tabular-nums;
	}

	/* Рядок гравця: позначки, імʼя, а рахунок — праворуч, щоб числа стояли стовпцем. */
	.result__player {
		display: flex;
		align-items: center;
		gap: var(--space-xs);
		padding: calc(var(--space-xs) * var(--lobby-scale, 1)) calc(var(--space-sm) * var(--lobby-scale, 1));
		border-radius: var(--radius-sm);
		background: var(--color-bg-card);
		font-size: calc(var(--font-size-md) * min(var(--lobby-scale, 1), 1.15));
		text-align: left;
	}

	/* Переможець — обводкою, як черга в таблі: колір тексту лишається тим самим (контраст). */
	.result__player--won {
		outline: 2px solid var(--color-accent);
		outline-offset: 1px;
	}

	.result__name {
		flex: 1;
		overflow-wrap: break-word;
	}

	.result__score {
		font-size: calc(var(--font-size-lg) * var(--lobby-scale, 1));
	}

	/* Ходи — одним числом під гравцями: це про партію, а не про когось із них. */
	.result__moves {
		font-size: calc(var(--font-size-md) * var(--lobby-scale, 1));
		font-variant-numeric: tabular-nums;
	}

	/*
	 * Дії однакової ширини й висоти — і текст посередині. Доти «Зіграти у „Вікторину“» була
	 * посиланням із класом кнопки без `display`, і в рядку поруч із вищими кнопками її текст
	 * прилипав до верху (знімок автора 2026-09-28).
	 */
	.result__actions {
		display: flex;
		flex-direction: column;
		gap: calc(var(--space-sm) * var(--lobby-scale, 1));
		width: min(100%, calc(var(--fill-u) * 24));
	}

	/*
	 * `font: inherit` — бо `.btn-secondary` шрифту не задає, і `<button>` брав дрібний шрифт
	 * браузера, а `<a>` поруч — шрифт панелі: «Закрити кімнату» стояла дрібніше за «Зіграти у
	 * „Вікторину“». Головна дія лишається більшою й жирною — окремим правилом нижче.
	 */
	.result__actions > * {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		box-sizing: border-box;
		min-height: calc(max(44px, calc(var(--fill-u) * 2.75)) * var(--lobby-scale, 1));
		padding: 0 var(--space-md);
		border-radius: var(--radius-sm);
		font: inherit;
		font-size: calc(var(--font-size-md) * var(--lobby-scale, 1));
		text-align: center;
		text-decoration: none;
	}

	.result__actions > .result__next-hint {
		min-height: 0;
		margin: 0;
		padding: 0;
		font-size: calc(var(--font-size-sm) * var(--lobby-scale, 1));
		line-height: 1.35;
		color: var(--color-text);
	}

	.result__actions > .btn-primary {
		max-width: none;
		min-height: calc(max(48px, calc(var(--fill-u) * 3)) * var(--lobby-cta-scale, 1));
		font-size: calc(var(--font-size-lg) * var(--lobby-cta-scale, 1));
		font-weight: var(--font-weight-bold);
	}

	/* «Подивитися на картки» — тихіша за решту: вона нічого не міняє в кімнаті. */
	.result__cards {
		border: 1px solid color-mix(in srgb, var(--color-text-on-panel), transparent 70%);
		border-radius: var(--radius-sm);
		background: transparent;
		color: inherit;
		font: inherit;
		cursor: pointer;
	}

	/*
	 * «ПІДСУМОК» — поки дивляться на картки. Знизу посередині, над дошкою й під шапкою
	 * (`GameHeader`, 100), як смуга «Забрати хід»: картки під нею не зсуваються.
	 */
	.result__back {
		position: fixed;
		bottom: calc(env(safe-area-inset-bottom, 0px) + var(--space-md));
		left: 50%;
		z-index: 90;
		min-height: max(44px, calc(var(--fill-u) * 2.75));
		padding: 0 var(--space-lg);
		border: 1px solid var(--color-accent);
		border-radius: var(--radius-sm);
		background: var(--color-accent);
		color: var(--color-text-on-accent);
		font: inherit;
		font-weight: var(--font-weight-bold);
		transform: translateX(-50%);
		cursor: pointer;
	}

	/*
	 * НА МОБІЛЬНОМУ (<600px): вікно підсумку займає ~95% екрана.
	 * Списку гравців дається вертикальний простір (зручні більші рядки), а дії закріплені внизу під пальцем.
	 */
	@container (max-width: 599px) {
		.result {
			width: 100%;
			max-height: 100%;
			padding: calc(var(--space-md) * var(--lobby-scale, 1));
		}

		.result__players {
			width: 100%;
		}

		.result__player {
			padding: calc(var(--space-sm) * var(--lobby-scale, 1)) calc(var(--space-md) * var(--lobby-scale, 1));
		}

		.result__actions {
			width: 100%;
		}
	}
</style>
