<script lang="ts">
	import { slide } from 'svelte/transition';
	import { t, td, formatFont } from '#lib/i18n/index.ts';
	import type { HabitatView } from '#lib/controllers/habitatGame.svelte.ts';
	import type { HabitatMode } from '#lib/config/habitat-game.ts';
	import type { TranslationKey } from '#lib/i18n/translations/uk.ts';
	import { revealScroll } from '#lib/utils/revealScroll.ts';
	import { fitCaption } from '#lib/utils/fitCaption.ts';
	import { motionMs } from '#lib/utils/transitions.ts';
	import HabitatOptions from '#lib/components/HabitatOptions.svelte';

	/**
	 * ДОШКА «Де живем?»: тварина, питання, варіанти, розбір відповіді.
	 *
	 * ## Чому окремо від `HabitatRound`
	 *
	 * Та сторінка тримає ще й навігацію, лічильник раундів і `GameOverCard` —
	 * тобто все, чого в спільній вікторині бути не мусить: там раунд один, а
	 * підсумок спільний і живе в кімнаті.
	 *
	 * Це той самий поділ, що вже є в проєкті: `MythCard` і `FeedingBoard` теж
	 * приймають контролер і не знають ні про сторінку, ні про мережу. Саме через
	 * його відсутність «Де живем?» доти не можна було внести в `ONLINE_GAMES`.
	 *
	 * ## Контролер ПРИХОДИТЬ, а не створюється тут
	 *
	 * У спільній грі контролер мусить народитися з ЗЕРНОМ раунду — інакше двоє
	 * гравців отримають різних тварин, і партія перестане бути спільною. Створити
	 * його всередині означало б заховати цей вибір там, де його не видно.
	 */
	/**
	 * `hideNext` — ОНЛАЙН-РАУНД, у якому темп задає не гравець.
	 *
	 * У соло кнопка «Далі» лишається: вона і є темп, і саме за нею читають розбір.
	 * У кімнаті ж наступний раунд оголошує господар за спільним таймером, тож своя
	 * кнопка тут або нічого не робила б, або перескакувала б раунд у себе одного.
	 * Замість неї `QuizRound` ставить рядок «чекаємо на решту» — на те саме місце,
	 * щоб дошка не стрибала.
	 */
	interface Props {
		/** Жива партія або минулий раунд для перегляду (`habitatReview`). */
		game: HabitatView;
		mode: HabitatMode;
		/** Онлайн-раунд: своєї кнопки «Далі» тут немає. */
		hideNext?: boolean;
		/**
		 * ЛИШЕ РОЗБІР: назва тварини й правильна відповідь, без картинки й варіантів —
		 * табло між раундами спільної вікторини (`QuizBoard`, `settled`).
		 */
		compact?: boolean;
	}

	let { game, mode, hideNext = false, compact = false }: Props = $props();

	/** Підпис варіанта залежить від підрежиму: континент чи природна зона. */
	const optionKey = (option: string): TranslationKey =>
		(mode === 'continents'
			? `habitat.continent.${option}`
			: `habitat.biome.${option}`) as TranslationKey;
</script>

{#if game.round}
	{#if !compact}
		<div class="animal" transition:slide={{ duration: motionMs(300) }}>
			<!--
				Головне зображення раунду, тобто LCP: `eager`, а не `lazy`
				(PERFORMANCE-v8 § 3.1 — «типова помилка з добрих намірів»). Розмітку
				створює вже гідрований застосунок, тож у момент вставки зображення
				ЗАВЖДИ у видимій області, і `lazy` додавав лише перевірку перетину
				перед запитом — на кожному раунді, а не раз. `fetchpriority` діє
				слабше, ніж для статичного hero, але діє: за канал із ним конкурують
				шрифт і фонове зображення теми.
			-->
			<img
				src={game.round.animal.image}
				alt={td(game.round.animal.nameKey)}
				class="animal__image"
				loading="eager"
				fetchpriority="high"
				decoding="async"
				width="300"
				height="400"
			/>
			<span
				class="image-caption"
				use:fitCaption={td(game.round.animal.nameKey)}
				data-testid="habitat-animal-name-text"
			>
				{@html formatFont(td(game.round.animal.nameKey))}
			</span>
		</div>

		<div class="question text-panel" transition:slide={{ duration: motionMs(300) }}>
			<p class="question__prompt">
				{@html formatFont(
					t(mode === 'continents' ? 'habitat.prompt.continents' : 'habitat.prompt.biomes')
				)}
			</p>
			<p class="question__hint">{@html formatFont(t('habitat.hintMultiple'))}</p>
		</div>

		<!-- Обгортка — лише під перехід до розбору (`compact`): компонент його не отримає. -->
		<div class="options-wrap" transition:slide={{ duration: motionMs(300) }}>
			<HabitatOptions
				options={game.round.options}
				{mode}
				selected={game.selected}
				correct={game.round.correct}
				checked={game.checked}
				ontoggle={(option) => game.toggle(option)}
			/>
		</div>
	{/if}

	{#if !game.checked}
		<button
			type="button"
			class="btn-primary"
			disabled={!game.canCheck}
			onclick={() => game.check()}
			data-testid="habitat-check-btn"
		>
			{@html formatFont(t('habitat.check'))}
		</button>
	{:else}
		<div class="result" use:revealScroll={!compact} transition:slide={{ duration: 300 }}>
			{#if compact}
				<p class="result__animal">{@html formatFont(td(game.round.animal.nameKey))}</p>
			{/if}
			<!--
				Вибору НЕ БУЛО — у спільній вікторині час виходить і без нього. Тоді розбір
				показує лише правильну відповідь, а не «Неправильно» за відповідь, якої ніхто не
				давав. У соло такого стану немає: «Перевірити» без вибору не натиснеш.
			-->
			{#if game.selected.length > 0}
				<div
					class="result__header"
					class:result__header--correct={game.outcome === 'correct'}
					class:result__header--partial={game.outcome === 'partial'}
					data-testid="habitat-outcome-status"
				>
					{#if game.outcome === 'correct'}
						{@html formatFont(t('habitat.correct'))}
					{:else if game.outcome === 'partial'}
						{@html formatFont(t('habitat.partial'))}
					{:else}
						{@html formatFont(t('habitat.incorrect'))}
					{/if}
				</div>
			{/if}

			<p class="result__answer">
				{@html formatFont(t('habitat.correctAnswerWas'))}
				<strong>
					{@html formatFont(game.round.correct.map((option) => t(optionKey(option))).join(', '))}
				</strong>
			</p>

			{#if game.round.noteKey}
				<p class="result__note" data-testid="habitat-note-text">
					{@html formatFont(t(game.round.noteKey as TranslationKey))}
				</p>
			{/if}

			{#if !hideNext}
				<button
					type="button"
					class="btn-primary"
					onclick={() => game.nextRound()}
					data-testid="habitat-next-btn"
				>
					{@html formatFont(t('common.next'))}
				</button>
			{/if}
		</div>
	{/if}
{/if}

<style>
	/*
	 * Назва тварини — НА зображенні, спільним `.image-caption` (прохання автора 2026-09-28:
	 * «підпис тварини окремо внизу → одразу на зображенні внизу в контейнері … це допоможе
	 * заощадити місце для інших елементів, що є в онлайн-режимі»). Доти картинка й рядок назви
	 * під нею лежали на окремій панелі, і назва з відступами коштувала ~40px висоти.
	 */
	.animal {
		position: relative;
		container-type: inline-size;
		/* 20svh, а не 22: на 360×640 дев'ять більших варіантів без цього не вміщалися. */
		width: clamp(96px, 20svh, 168px);
		aspect-ratio: 3 / 4;
		border-radius: var(--radius-md);
		overflow: hidden;
		border: 2px solid var(--color-bg-panel-dark);
		box-shadow: var(--shadow-card);
	}
	.options-wrap {
		width: 100%;
	}
	.animal__image {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	/*
	 * Питання — на всю ширину сторінки, як ряд варіантів під ним (прохання автора 2026-09-28:
	 * «текст питання 70% ширини сторінки → 95%»). Доти панель брала ширину тексту.
	 */
	.question {
		width: 100%;
		box-sizing: border-box;
		text-align: center;
	}
	/* Рядок завдання — у півтора раза більший (прохання автора 2026-09-28: «назва та опис гри — маленький, x1.5»). */
	.question__prompt {
		margin: 0;
		font-size: calc(var(--font-size-md) * 1.5);
		font-weight: var(--font-weight-bold);
		color: var(--color-text);
	}
	.question__hint {
		margin: 0;
		font-size: calc(var(--font-size-xs) * 1.5);
		color: var(--color-text-muted);
	}
	.result {
		max-width: 460px;
	}
	.result {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--space-sm);
		width: 100%;
		padding: var(--space-md);
		border-radius: var(--radius-md);
		background: color-mix(in srgb, var(--color-bg-surface), transparent 15%);
		backdrop-filter: var(--blur-glass);
		box-shadow: var(--shadow-card);
	}
	.result__animal {
		margin: 0;
		font-size: var(--font-size-lg);
		font-weight: var(--font-weight-bold);
		color: var(--color-text);
	}
	.result__header {
		font-size: var(--font-size-xl);
		font-weight: var(--font-weight-bold);
		color: var(--color-error);
	}
	.result__header--correct {
		color: var(--color-success);
	}
	.result__header--partial {
		color: var(--color-warning);
	}
	.result__answer {
		margin: 0;
		text-align: center;
		color: var(--color-text);
	}
	.result__note {
		margin: 0;
		font-size: var(--font-size-sm);
		line-height: 1.5;
		color: var(--color-text);
		background: color-mix(in srgb, var(--color-bg-panel), transparent 90%);
		padding: var(--space-md);
		border-radius: var(--radius-md);
		border-left: 4px solid var(--color-accent);
	}
	/*
	 * На широкому екрані блоки НЕ розтягуються на всю ширину.
	 *
	 * Правило переїхало сюда разом із розміткою: у `HabitatRound` воно лишилося б
	 * мертвим селектором, бо самих класів там уже немає. `svelte-check` це й
	 * показав трьома попередженнями — саме той різновид, коли стиль виглядає
	 * робочим, а не діє.
	 */
	@media (min-width: 1000px) {
		.result {
			max-width: 460px;
		}
	}
</style>
