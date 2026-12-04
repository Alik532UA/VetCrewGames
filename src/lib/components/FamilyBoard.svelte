<script lang="ts">
	import { fade, fly, slide } from 'svelte/transition';
	import { CheckCircle2, XCircle } from '@lucide/svelte';
	import { t, td, formatFont } from '#lib/i18n/index.ts';
	import type { FamilyView } from '#lib/controllers/familyGame.svelte.ts';
	import { revealScroll } from '#lib/utils/revealScroll.ts';
	import { fitCaption } from '#lib/utils/fitCaption.ts';
	import { motionMs } from '#lib/utils/transitions.ts';

	/**
	 * ДОШКА «Хто зайвий?»: підказка, картки тварин, розбір відповіді.
	 *
	 * ## Чому окремо від сторінки
	 *
	 * Сторінка тримає ще й навігацію, лічильник раундів і `GameOverCard` — усе,
	 * чого в спільній вікторині бути не мусить: там раунд один, а підсумок живе в
	 * кімнаті. Через відсутність такого поділу цю гру доти не можна було внести в
	 * `ONLINE_GAMES`; у маршруті лежало 374 рядки, з яких дошка — сімдесят сім.
	 *
	 * Це той самий поділ, що вже є в `MythCard`, `FeedingBoard` і `HabitatBoard`.
	 *
	 * ## Контролер ПРИХОДИТЬ, а не створюється тут
	 *
	 * У спільній грі він мусить народитися з ЗЕРНОМ раунду — інакше двоє гравців
	 * отримають різні набори тварин, і партія перестане бути спільною.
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
		/** Жива партія або минулий раунд для перегляду (`familyReview`). */
		game: FamilyView;
		/** Онлайн-раунд: своєї кнопки «Далі» тут немає. */
		hideNext?: boolean;
		/**
		 * ЛИШЕ РОЗБІР: правильна відповідь і пояснення, без карток — табло між раундами
		 * спільної вікторини (`QuizBoard`, `settled`).
		 */
		compact?: boolean;
	}

	let { game, hideNext = false, compact = false }: Props = $props();
</script>

{#if game.round}
	{#if !compact}
		<p
			class="prompt text-panel"
			transition:slide={{ duration: motionMs(300) }}
			data-testid="family-prompt-text"
		>
			{@html formatFont(t('family.prompt'))}
		</p>

		<!--
			ОБГОРТКА — КОНТЕЙНЕР для порогу стовпців нижче (`.cards-shell`). Власного кореня в дошки
			немає, а сітці потрібна ширина МІСЦЯ: та сама дошка стоїть і на сторінці гри, і в кімнаті
			вікторини.
		-->
		<div class="cards-shell" transition:slide={{ duration: motionMs(300) }}>
			{#key game.round.id}
				<div class="cards-grid" in:fade={{ duration: 300 }}>
					{#each game.round.cards as animal (animal.id)}
						{@const isAnswer = animal.id === game.round.oddAnimal.id}
						{@const isChosen = game.chosen?.id === animal.id}
						<button
							type="button"
							class="animal-card"
							class:animal-card--answer={game.answered && isAnswer}
							class:animal-card--wrong={game.answered && isChosen && !isAnswer}
							class:animal-card--dimmed={game.answered && !isAnswer && !isChosen}
							disabled={game.answered}
							onclick={() => game.choose(animal)}
							data-testid="family-animal-btn-{animal.id}"
						>
							<div class="animal-card__image-wrap">
								<img
									src={animal.image}
									alt={td(animal.nameKey)}
									class="animal-card__image"
									loading="lazy"
									width="300"
									height="400"
								/>
								{#if game.answered && (isAnswer || isChosen)}
									<div class="animal-card__mark" in:fade={{ duration: 200 }}>
										{#if isAnswer}
											<CheckCircle2 size={28} aria-hidden="true" />
										{:else}
											<XCircle size={28} aria-hidden="true" />
										{/if}
									</div>
								{/if}
								<span class="image-caption" use:fitCaption={td(animal.nameKey)}>
									{@html formatFont(td(animal.nameKey))}
								</span>
							</div>
						</button>
					{/each}
				</div>
			{/key}
		</div>
	{/if}

	{#if game.answered}
		<div class="result" use:revealScroll={!compact} transition:slide={{ duration: 350 }}>
			<!--
				Вибору НЕ БУЛО — у спільній вікторині час виходить і без нього: тоді лише
				правильна відповідь і пояснення, без «Неправильно» за відповідь, якої не давали.
			-->
			{#if game.chosen !== null}
				<div class="result__header" class:result__header--correct={game.isCorrect}>
					{#if game.isCorrect}
						<CheckCircle2 size={24} aria-hidden="true" />
						<span>{@html formatFont(t('family.correct'))}</span>
					{:else}
						<XCircle size={24} aria-hidden="true" />
						<span>{@html formatFont(t('family.incorrect'))}</span>
					{/if}
				</div>
			{/if}

			<!-- Без карток відповідь видно лише з цього рядка — тож у розборі він завжди. -->
			{#if !game.isCorrect || compact}
				<p class="result__answer">
					{@html formatFont(t('family.correctAnswerWas'))}
					<strong>{@html formatFont(td(game.round.oddAnimal.nameKey))}</strong>
				</p>
			{/if}

			<p class="result__explanation" data-testid="family-explanation-text">
				{@html formatFont(t(game.round.explanationKey as never))}
			</p>

			{#if !hideNext}
				<button
					type="button"
					class="btn-next"
					onclick={() => game.nextRound()}
					data-testid="family-next-btn"
					in:fly={{ y: 8, duration: 250 }}
				>
					{@html formatFont(t('common.next'))}
				</button>
			{/if}
		</div>
	{/if}
{/if}

<style>
	/* Рядок завдання — у півтора раза більший (прохання автора 2026-09-28: «назва та опис гри — маленький, x1.5»). */
	.prompt {
		margin: 0;
		text-align: center;
		font-size: calc(var(--font-size-md) * 1.5);
		color: var(--color-text);
	}
	/*
	 * `minmax(0, 1fr)`, а не `1fr`: гола `1fr` не дає колонці стати вужчою за
	 * власний вміст, і на екрані 320px сітка розпирала б сторінку
	 * (FLUID-SIZING-v8 § 1).
	 *
	 * Ширина ряду обмежена ВИСОТОЮ, яку можемо віддати картинці. Це те саме
	 * правило § 2 «розмір від екрана», просто застосоване з іншого боку: при
	 * співвідношенні 3/4 ширина колонки = висота × 0,75, тож обмеживши ряд, ми
	 * обмежуємо і його висоту — і пояснення відповіді лишається на екрані.
	 *
	 * Без цього чотири картки на широкому моніторі просто виросли б у висоту й
	 * нічого б не виграли.
	 */
	.cards-grid {
		/*
		 * ВИСОТА КАРТИНКИ КАРТКИ — оголошена ТУТ, бо тут вона й вживається.
		 *
		 * Раніше вона стояла на `.game-page` у маршруті, тобто в іншому файлі. У
		 * рантаймі це працювало (предок), але означало, що дошка, вставлена деінде,
		 * тихо втрачає розміри: `var()` без запасного значення робить оголошення
		 * недійсним, і `max-width` зникає ЦІЛКОМ. У спільній вікторині це б і
		 * сталося — там предка `.game-page` немає.
		 *
		 * `svh`, а не `dvh`: динамічна висота на телефоні МІНЯЄТЬСЯ, коли ховається
		 * адресний рядок, і розкладка повзе разом із нею.
		 */
		--card-image-h: clamp(110px, 26svh, 260px);

		--columns: 2;

		display: grid;
		grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
		gap: var(--space-md);
		width: 100%;
		max-width: calc(
			var(--columns) * (var(--card-image-h) * 3 / 4) + (var(--columns) - 1) * var(--space-md)
		);
	}
	/*
	 * ЧОТИРИ В РЯД — ЛИШЕ ТАМ, ДЕ Є ШИРИНА (2026-09-27, прохання автора «95% порожнє»).
	 *
	 * Доти тут стояло безумовне `--columns: 4`, і на телефоні чотири картки ставали в один
	 * ряд по ~85px: заміряно на 390×844 — вміст закінчувався на 341px, а нижче було порожньо.
	 * Умова загубилася 2026-08-24 (`4401312`), коли дошку виносили зі сторінки в компонент:
	 * на сторінці ці правила стояли всередині `@media (min-width: 700px)`, а сюди приїхали без
	 * обгортки й з зайвим відступом, який наступна правка вирівняла.
	 *
	 * `@container`, а не `@media`: дошка стоїть і на сторінці гри, і в кімнаті вікторини, тож
	 * вирішує ширина місця (FLUID-SIZING § 7A). 37,5rem відтворює старий поріг: нижче 700px
	 * вікна сторінка має 560px (два стовпці), від 700px — щонайменше 665px (чотири).
	 */
	.cards-shell {
		container-type: inline-size;
		display: flex;
		justify-content: center;
		width: 100%;
	}
	@container (min-width: 37.5rem) {
		.cards-grid {
			--columns: 4;
		}
	}
	.result {
		max-width: 620px;
	}
	.animal-card {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--space-xs);
		min-width: 0;
		padding: var(--space-sm);
		border: 3px solid transparent;
		border-radius: var(--radius-md);
		background: color-mix(in srgb, var(--color-bg-surface), transparent 25%);
		backdrop-filter: var(--blur-glass);
		box-shadow: var(--shadow-card);
		color: var(--color-text);
		font: inherit;
		cursor: pointer;
		transition:
			transform var(--transition-fast),
			border-color 0.35s ease,
			box-shadow 0.35s ease,
			opacity 0.35s ease;
	}
	.animal-card:not(:disabled):hover {
		transform: translateY(-3px);
		box-shadow: var(--shadow-glow-primary);
	}
	.animal-card:not(:disabled):active {
		transform: scale(0.98);
	}
	.animal-card:disabled {
		cursor: default;
	}
	.animal-card--answer {
		border-color: var(--color-success);
		box-shadow: var(--shadow-glow-success);
	}
	.animal-card--wrong {
		border-color: var(--color-error);
		box-shadow: var(--shadow-glow-error);
	}
	/* Не `visibility`: картки лишаються читабельними, просто відступають назад. */
	.animal-card--dimmed {
		opacity: 0.45;
	}
	/*
	 * Назва тварини — НА зображенні, спільним `.image-caption` (прохання автора 2026-09-28:
	 * «підпис тварини окремо внизу → одразу на зображенні внизу в контейнері … це допоможе
	 * заощадити місце для інших елементів, що є в онлайн-режимі»). Доти вона стояла рядком під
	 * картинкою й додавала кожній картці ~24px висоти.
	 */
	.animal-card__image-wrap {
		position: relative;
		container-type: inline-size;
		width: 100%;
		aspect-ratio: 3 / 4;
		border-radius: var(--radius-sm);
		overflow: hidden;
		border: 2px solid var(--color-bg-panel-dark);
	}
	.animal-card__image {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.animal-card__mark {
		position: absolute;
		top: var(--space-xs);
		right: var(--space-xs);
		display: flex;
		padding: 2px;
		border-radius: var(--radius-full);
		background: rgba(0, 0, 0, 0.55);
		color: #ffffff;
	}
	.animal-card--answer .animal-card__mark {
		color: var(--color-success);
	}
	.animal-card--wrong .animal-card__mark {
		color: var(--color-error);
	}
	.result {
		width: 100%;
		display: flex;
		flex-direction: column;
		gap: var(--space-sm);
		padding: var(--space-md);
		border-radius: var(--radius-md);
		background: color-mix(in srgb, var(--color-bg-surface), transparent 15%);
		backdrop-filter: var(--blur-glass);
		box-shadow: var(--shadow-card);
	}
	.result__header {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: var(--space-sm);
		font-size: var(--font-size-xl);
		font-weight: var(--font-weight-bold);
		color: var(--color-error);
	}
	.result__header--correct {
		color: var(--color-success);
	}
	.result__answer {
		margin: 0;
		text-align: center;
		color: var(--color-text);
	}
	.result__explanation {
		margin: 0;
		font-size: var(--font-size-md);
		line-height: 1.5;
		color: var(--color-text);
		background: color-mix(in srgb, var(--color-bg-panel), transparent 90%);
		padding: var(--space-md);
		border-radius: var(--radius-md);
		border-left: 4px solid var(--color-accent);
	}
	.btn-next {
		padding: var(--space-md);
		background: var(--color-accent);
		color: var(--color-text-on-accent);
		border-radius: var(--radius-md);
		border: none;
		font: inherit;
		font-weight: var(--font-weight-bold);
		cursor: pointer;
		transition: all var(--transition-fast);
		box-shadow: 0 4px 0 color-mix(in srgb, var(--color-accent), black 30%);
	}
	.btn-next:hover {
		transform: translateY(-2px);
		background: var(--color-accent-hover);
	}
</style>
