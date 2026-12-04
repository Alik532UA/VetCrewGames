<script lang="ts">
	import { Expand, Shrink } from '@lucide/svelte';
	import { settings } from '#lib/services/settings.svelte.ts';
	import {
		buttonAction,
		canFullscreen,
		fullscreen,
		isStandalone
	} from '#lib/services/fullscreen.svelte.ts';
	import { logService } from '#lib/services/logService.svelte.ts';
	import HeaderControls from './HeaderControls.svelte';
	import HeaderNav from './HeaderNav.svelte';
	// Без `formatPlain`: підписи нижче — `aria-label`, а не текст на екрані.
	// `formatPlain` міняє кириличну «і» на латинську «i», щоб літера була у
	// шрифті inglobal, — це правильно для того, що МАЛЮЄТЬСЯ, і неправильно
	// для того, що ЧИТАЄ скрінрідер: «Змiнити» з латинською i вимовляється як
	// покруч. Той самий висновок уже записаний у +layout.svelte для <title>.
	import { t, formatFont } from '#lib/i18n/index.ts';
	import type { TranslationKey } from '#lib/i18n/translations/uk.ts';
	import { onMount, untrack } from 'svelte';
	import { fade } from 'svelte/transition';

	interface Props {
		titleKey?: TranslationKey;
		showBack?: boolean;
	}

	// `let {…}: Props = $props()`, а не `$props<Props>()`: форма з типовим
	// аргументом була в ранніх прев'ю Svelte 5 і з релізу не підтримується —
	// тип там мовчки ігнорується (SVELTE-UI-v8 § 1.1).
	let { titleKey, showBack = true }: Props = $props();

	const activeTitleKey = $derived(titleKey || settings.headerTitleKey || 'app.title');

	let lastScore = $state(settings.score);
	let isPulsing = $state(false);
	// Ефект тут законний: він не обчислює похідне значення, а запускає ЗОВНІШНІЙ
	// таймер у відповідь на подію (SVELTE-CORE-v8 § 2.1). `untrack` для читання
	// `lastScore` обов'язковий: без нього запис у нього ж робить ефект залежним
	// від власного результату, і його доводиться проганяти вдруге, щоб він
	// заспокоївся. Cleanup знімає таймер — інакше швидкі влучання поспіль
	// гасили б підсвітку одне одному (§ 2.2).
	$effect(() => {
		const score = settings.score;
		const previous = untrack(() => lastScore);
		lastScore = score;
		if (score <= previous) return;

		isPulsing = true;
		const timeoutId = setTimeout(() => {
			isPulsing = false;
		}, 600);
		return () => clearTimeout(timeoutId);
	});

	// Мова сторінки поїхала в `HeaderNav` разом із посиланнями, які її вживають:
	// «назад» і «додому» ведуть у меню ТІЄЇ САМОЇ мови, і знати її має той, хто
	// будує адресу.
	/**
	 * Натиск відкриває ВІКНО, а не вмикає повний екран одразу: застосунок не встановлено
	 * (`buttonAction`). Відомо лише в браузері, тож до монтування — «ні».
	 */
	let offers = $state(false);
	let offerOpen = $state(false);

	onMount(() => {
		offers = !isStandalone();
		return fullscreen.watch();
	});

	/**
	 * Вікно вантажиться ЛИШЕ на натиск (`features/fullscreenOffer.ts`): кореневий layout,
	 * де стоїть шапка, на межі бюджету.
	 */
	function pressFullscreen(event: MouseEvent) {
		const action = buttonAction({
			active: fullscreen.active,
			can: canFullscreen(),
			installed: isStandalone()
		});
		if (action !== 'offer' && action !== 'blocked') {
			fullscreen.toggle();
			return;
		}
		const trigger = event.currentTarget as HTMLElement;
		import('#lib/features/fullscreenOffer.ts')
			.then(({ openFullscreenOffer }) =>
				openFullscreenOffer({
					mode: action === 'offer' ? 'choice' : 'blocked',
					trigger,
					onchange: (open) => {
						offerOpen = open;
					},
					// Передаються, а не імпортуються вікном: причина — у `features/fullscreenOffer.ts`.
					onfullscreen: () => fullscreen.toggle(),
					fullscreenIcon: Expand
				})
			)
			.catch((error: unknown) => {
				logService.warn('ui', 'fullscreen offer not shown', { reason: String(error) });
			});
	}
</script>

<header class="game-header fill">
	<div class="game-header__inner">
		<HeaderNav {showBack} {activeTitleKey} />

		<div class="game-header__center">
			<div class="title-with-score">
				<div class="game-title-wrapper">
					{#key activeTitleKey}
						<h1
							class="game-title"
							in:fade={{ duration: 300, delay: 150 }}
							out:fade={{ duration: 150 }}
						>
							{@html formatFont(t(activeTitleKey as TranslationKey))}
						</h1>
					{/key}
				</div>
				<div
					class="global-score"
					class:is-pulsing={isPulsing}
					role="status"
					aria-label={t('header.score')}
					data-testid="header-score-value"
				>
					<!-- Декоративний: те саме число нижче текстом (ACCESSIBILITY-v8 § 4.5). -->
					<svg class="score-circle" viewBox="0 0 36 36" aria-hidden="true" focusable="false">
						<path
							class="circle-bg"
							d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
						/>
						<path
							class="circle-fill"
							stroke-dasharray="{(settings.score % 100) * 1}, 100"
							d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
						/>
					</svg>
					<span class="score-value">{settings.score}</span>
				</div>
			</div>
		</div>

		<div class="game-header__right">
			<HeaderControls />

			<!--
				КНОПКА Є СКРІЗЬ, КРІМ ВСТАНОВЛЕНОГО ЗАСТОСУНКУ, ЩО НЕ ВМІЄ ПОВНОГО ЕКРАНА
				(прохання автора 2026-09-29). Там, де не встановлено, натиск відкриває вікно:
				вибір «у цьому браузері / встановити», а на iPhone — пояснення й кроки
				(`buttonAction`). Ховає її клас `no-fullscreen`, який ставить скрипт першого
				кадру в `app.html`, — до гідрації, тож кнопка не блимає, а шапка не стрибає.
				`aria-controls` немає навмисно: вікна в DOM немає, доки його не відкрили.
			-->
			<button
				type="button"
				class="header-btn fullscreen-btn"
				onclick={pressFullscreen}
				aria-haspopup={offers && !fullscreen.active ? 'dialog' : undefined}
				aria-expanded={offers && !fullscreen.active ? offerOpen : undefined}
				aria-label={t(fullscreen.active ? 'header.exitFullscreen' : 'header.toggleFullscreen')}
				aria-keyshortcuts={settings.shortcutsEnabled ? 'F' : undefined}
				data-testid="header-fullscreen-btn"
			>
				<!--
					СТРІЛКИ, а не кути — на прохання автора, за взірцем `DigitalWorkshop`.
					Там стоять `arrows-maximize` / `arrows-minimize` із Tabler: чотири
					діагональні стрілки в кути й ті самі стрілки всередину.

					`Expand` / `Shrink` — той самий малюнок у бібліотеці, яку проєкт уже
					вживає. Копіювати SVG із сусіднього проєкту було б гірше двічі: зайві
					байти в чанку кореневого layout (шапка стоїть на кожній сторінці, і
					бюджет там вичерпаний) і другий спосіб малювати значки — поруч із
					`lucide`, яким намальовано решту шапки.

					Кути (`Maximize` / `Minimize`) читалися як «рамка», а не як дія: у них
					немає напрямку, тобто вони не кажуть, куди саме поїде екран.
				-->
				{#if fullscreen.active}
					<Shrink size={20} />
				{:else}
					<Expand size={20} />
				{/if}
			</button>
		</div>
	</div>
</header>

<style>
	.game-header {
		width: 100vw;
		margin-left: calc(-50vw + 50%);
		background-color: color-mix(in srgb, var(--color-bg-panel-dark), transparent 25%);
		backdrop-filter: var(--blur-glass);
		padding: var(--space-sm) var(--space-md);
		display: flex;
		justify-content: center;
		z-index: 100;
		position: sticky;
		top: 0;
		flex-shrink: 0;
		transition: background-color var(--transition-normal);
		animation: blur-in 3s ease both;
	}

	:global([dir='rtl']) .game-header {
		margin-left: 0;
		margin-right: calc(-50vw + 50%);
	}

	.game-header__inner {
		width: 100%;
		/* 1200px на телефонній одиниці; росте разом із кнопками, щоб ряд не збивався до середини. */
		max-width: calc(var(--fill-u) * 75);
		display: grid;
		/*
		 * `minmax(0, 1fr)`, а не `1fr`: `1fr` — це `minmax(auto, 1fr)`, тобто
		 * підлога в min-content заголовка (FLUID-SIZING-v8 § 1). Тут вона нічого
		 * не ламала лише тому, що середня колонка й так стискається до нуля;
		 * нуль записаний прямо, щоб наступний заголовок без `min-width: 0` не
		 * розсунув шапку мовчки.
		 */
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: center;
		gap: var(--space-md);
	}

	/*
	 * РЯД, У ЯКОМУ Є КОМУ ПОСТУПИТИСЯ (FLUID-SIZING-v8 § 7).
	 *
	 * Сім кнопок по 36px — дві ліворуч, п'ять праворуч — займають рівно стільки,
	 * скільки дає 320 CSS px, і НІ ПІКСЕЛЯ БІЛЬШЕ. Заміряно на зібраному сайті
	 * (Playwright, вікно 320×640, `/account/`): колонки `76px 16px 196px` при
	 * 304 доступних, тобто запасу — 16px, і весь він у середній колонці, яку
	 * забирає перший же довший заголовок.
	 *
	 * Нижче цієї ширини запасу немає взагалі: на 280px ті самі 76 + 196 і
	 * проміжок 8 не вміщаються в 264, і сторінка віддає 16px ГОРИЗОНТАЛЬНОЇ
	 * ПРОКРУТКИ — заміряно на тринадцяти сторінках із чотирнадцяти, остання
	 * кнопка ряду виїжджає за екран.
	 *
	 * Поступитися доти не було кому: обидві групи — флекс-ряди без переносу, а
	 * колонка `auto` не стискається нижче min-content. Це рівно § 7: «у
	 * флекс-рядку не може бути `flex-shrink: 0` на ВСІХ дітях — поступитися нема
	 * кому, і рядок віддає горизонтальну прокрутку».
	 *
	 * Перенос ряду — те, що § 7 приписує другим кроком (стиснути шрифт →
	 * перенести рядок → трикрапка). Зменшити кнопки не можна: 36px — уже
	 * домовлений мінімум цього щільного ряду (`tests/touch-targets.spec.ts`).
	 *
	 * Ціна нульова там, де все й так вміщається. Заміряно з переносом і без
	 * нього в тому самому вікні: на 320px обидва варіанти дають ті самі
	 * `76px 16px 196px`, ту саму висоту шапки 44px і нуль прокрутки — тобто
	 * вище 296px не змінюється НІЧОГО. На 280px шапка стає 84px замість
	 * горизонтальної прокрутки всієї сторінки.
	 *
	 * Критерій, про який ідеться, — WCAG 2.2 AA 1.4.10 Reflow, і 320 CSS px у
	 * ньому не про рідкісний телефон: ту саму ширину дає 1280px під 400% зумом.
	 * Тримає це `tests/reflow.spec.ts`.
	 */
	.game-header__right {
		display: flex;
		align-items: center;
		gap: var(--space-xs);
		flex-wrap: wrap;
		justify-content: flex-end;
	}

	.game-header__center {
		display: flex;
		justify-content: center;
		min-width: 0;
	}

	.title-with-score {
		display: flex;
		align-items: center;
		gap: var(--space-sm);
		min-width: 0;
	}

	.game-title-wrapper {
		display: grid;
		grid-template-areas: 'title';
		align-items: center;
		min-width: 0;
	}

	.game-title {
		grid-area: title;
		font-size: var(--font-size-md);
		font-weight: var(--font-weight-bold);
		/*
		 * `var(--color-text-on-panel)`, а не зашитий `#ffffff`.
		 *
		 * Тло цієї смуги — `--color-bg-panel-dark`, і воно СВІТЛЕ у двох темах із
		 * чотирьох: `#598f3a` у light-green, `#4d94ff` у winter. Білий текст на
		 * них не проходить 4.5:1, і саме це знайшов перший прогін axe 2026-08-23
		 * (`color-contrast`, serious, 3 вузли на головній).
		 *
		 * Чому цього не бачив наявний `src/contrast.test.ts`: він звіряє ПАРИ
		 * змінних тем між собою, а зашитий у компоненті колір змінною не є —
		 * тобто випадає з його поля зору за визначенням. Рівно та третина
		 * порушень, задля якої й потрібен axe поверх юніт-перевірки.
		 *
		 * `--color-text-on-panel` існує в усіх чотирьох темах і вже підібраний
		 * під контраст: у light-green це `#13371b` із коментарем про 4.25:1
		 * проти потрібних 4.5, тобто його вже одного разу правили саме за цим
		 * критерієм.
		 */
		color: var(--color-text-on-panel);
		margin: 0;
		text-align: center;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.global-score {
		position: relative;
		/* Ті самі 2,25 одиниці, що в кнопок ряду (`.header-btn`): кільце стоїть урівень із ними. */
		height: calc(var(--fill-u) * 2.25);
		aspect-ratio: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
		transition: transform 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);
	}

	.global-score.is-pulsing {
		transform: scale(1.2);
	}

	.score-circle {
		position: absolute;
		width: 90%;
		height: 90%;
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%) rotate(-90deg);
	}

	/*
	 * Обводка кільця — з теми, тим самим правилом, що й `.game-title` вище.
	 *
	 * Гейт `tests/contrast-runtime.spec.ts` цих двох рядків НЕ ТРИМАЄ і не може:
	 * він міряє `color` (ним lucide малює значки через `currentColor`), а не
	 * `stroke`, вписаний літералом, — інакше кожна ілюстрація проєкту давала б
	 * хибні дефекти. Тобто виправлено руками, за тим самим міркуванням, що й
	 * сусідній `.score-value`, який гейт таки заміряв: 2.71:1 у light-green і
	 * 2.29:1 у winter при потрібних 4.5.
	 */
	.circle-bg {
		fill: none;
		stroke: color-mix(in srgb, var(--color-text-on-panel), transparent 85%);
		stroke-width: 3.5;
	}

	.circle-fill {
		fill: none;
		stroke: var(--color-text-on-panel);
		stroke-width: 3.5;
		stroke-linecap: round;
		transition: stroke-dasharray 0.5s ease;
	}

	.score-value {
		font-size: calc(var(--fill-u) * 0.6875);
		font-weight: 900;
		color: var(--color-text-on-panel);
		z-index: 1;
	}

	/*
	 * `.header-btn` тут НЕМАЄ навмисно — вона в `global.css`.
	 *
	 * Ту саму кнопку малює й `LanguageMenu`, окремий компонент; зі `<style>`
	 * цього файлу вона до нього не доходила, і перемикач мови стояв у шапці
	 * голою кнопкою браузера.
	 */

	/*
	 * Кнопки «на весь екран» немає лише у встановленому застосунку, який повного екрана не
	 * вміє (iPhone з початкового екрана): клас на `<html>` ставить скрипт першого кадру в
	 * `app.html`, ще до гідрації.
	 */
	:global(html.no-fullscreen) .fullscreen-btn {
		display: none;
	}

	@media (max-width: 768px) {
		.game-title {
			font-size: var(--font-size-sm);
		}
		.global-score {
			display: none;
		}
		.game-header {
			padding: var(--space-xs) var(--space-sm);
		}
		.game-header__inner {
			gap: var(--space-sm);
		}
	}
</style>
