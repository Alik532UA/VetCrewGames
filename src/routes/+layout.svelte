<script lang="ts">
	import '#lib/styles/global.css';
	import '#lib/styles/animations.css';
	import { t, formatFont, ensureLocaleLoaded } from '#lib/i18n/index.ts';
	import { logService } from '#lib/services/logService.svelte.ts';
	import { settings } from '#lib/services/settings.svelte.ts';
	import { scrollbar } from '#lib/controllers/scrollbar.svelte.ts';
	import PageScrollbar from '#lib/components/PageScrollbar.svelte';
	import Toast from '#lib/components/Toast.svelte';
	import A11yAnnouncer from '#lib/components/ui/A11yAnnouncer.svelte';
	import ScrollbarContextMenu from '#lib/components/ScrollbarContextMenu.svelte';
	import ServiceBadge from '#lib/components/ServiceBadge.svelte';
	import GameHeader from '#lib/components/GameHeader.svelte';
	import ErrorFallback from '#lib/components/ErrorFallback.svelte';
	import { onMount } from 'svelte';
	import { asset } from '$app/paths';
	import { STORAGE_PREFIX } from '#lib/services/storagePrefix.ts';
	import { storage } from '#lib/services/storage.ts';
	import { themeFirstFrame } from '#lib/config/themes.ts';
	import { ogLocale } from '#lib/i18n/languages.ts';
	import { page, updated } from '$app/state';
	import { afterNavigate, beforeNavigate, goto } from '$app/navigation';
	import { freshLoad } from '#lib/utils/staleBuild.ts';
	import { finishHydration } from '#lib/services/hydration.svelte.ts';
	import { trackPageView } from '#lib/services/analytics.ts';
	import { trackClicks } from '#lib/services/clickTrail.ts';
	import { webVitals } from '#lib/controllers/webVitals.svelte.ts';
	import { fly } from 'svelte/transition';
	import {
		INDEXED_LANGUAGES,
		SITE_BASE,
		SITE_ORIGIN,
		DEFAULT_LANGUAGE,
		isHiddenRoute,
		isLanguage,
		langPath,
		langUrl,
		languageFromParam,
		routeRestFromId
	} from '#lib/i18n/routing.ts';

	let { children } = $props();

	/**
	 * Ідентифікатор `<main>` — ОДНОЮ константою на три місця: посилання «до
	 * вмісту», сам елемент і переїзд фокуса після переходу. Написаний рядком
	 * тричі, він розійшовся б мовчки: посилання вело б у нікуди, а фокус нікуди
	 * не переїжджав — і обидві поломки видно лише клавіатурою.
	 */
	const MAIN_ID = 'main-content';

	/**
	 * Смуга «вас чекають у грі» — уся за одним динамічним імпортом.
	 *
	 * Тут лишається рівно виклик: кореневий layout вантажить кожен відвідувач, і
	 * компонент із контролером перевищували його бюджет (заміряно: 121,1 КБ проти
	 * 120). Причина ваги — не сам компонент, а помічник Svelte для змінних
	 * компонентів, який тягне за собою `{#if Cmp}<Cmp />{/if}`. Тому смуга
	 * монтується сама, у `features/awaitedBanner`.
	 */
	const checkAwaited = () =>
		void import('#lib/features/awaitedBanner.ts').then((m) => m.showAwaitedRoom());

	/**
	 * Мова сторінки береться з АДРЕСИ, і присвоюється тут — у layout, ДО рендеру
	 * дітей (SVELTE-CORE-v8 § 5.1, I18N-v8 § 5.1).
	 *
	 * Це не перестраховка: prerender генерує сторінки послідовно в одному
	 * процесі, а `settings` — модульний синглтон. Присвоєння в компоненті
	 * СТОРІНКИ спрацювало б на один рендер пізніше, ніж читає layout, і в
	 * `build/` мова з'їхала б на одну сторінку: `/en/` українською.
	 *
	 * Виклик стоїть у тілі `<script>`, а не в ефекті: на сервері ефекти не
	 * виконуються взагалі, а саме серверний рендер і потрапляє у файл.
	 */
	const routeLanguage = $derived(languageFromParam(page.params.lang));
	settings.applyRouteLocale(languageFromParam(page.params.lang));

	// Клієнтська навігація: layout не перемонтовується, тож тіло `<script>`
	// вдруге не виконається. `$effect.pre` — щоб мова змінилася ДО того, як
	// оновиться розмітка, інакше один кадр показує попередню.
	$effect.pre(() => {
		settings.applyRouteLocale(routeLanguage);
		void ensureLocaleLoaded(routeLanguage);
	});

	/** «Хвіст» адреси без мови — спільний для всіх мовних версій цієї сторінки. */
	const routeRest = $derived(routeRestFromId(page.route.id));

	// Deliberately not formatPlain: that swaps Cyrillic і for Latin i to work
	// around a font missing the glyph. Fine for text on screen, wrong for
	// anything a machine reads — a search engine would index "Безкоштовнi" with
	// a Latin i, which no Ukrainian query matches. The tab title is drawn in the
	// system font too, so it does not want the substitution either.
	let pageTitle = $derived(t('app.title'));
	let seoDescription = $derived(t('app.description'));
	// Абсолютні адреси — з явних констант, а не з `page.url`: під час prerender
	// origin дорівнює `sveltekit-prerender` (SEO-v8 § 1.2).
	let canonical = $derived(langUrl(routeLanguage, routeRest));
	/**
	 * Службова сторінка поза індексом.
	 *
	 * Виводиться з переліку в `routing.ts`, а не з умови на адресу тут: sitemap
	 * будується з ЗГЕНЕРОВАНИХ сторінок і бере ті, у яких є canonical. Тобто
	 * достатньо не малювати canonical — і сторінка не потрапить ні в sitemap, ні
	 * у взаємні hreflang, і жоден із трьох механізмів не доведеться правити
	 * окремо. `noindex` при цьому все одно ставиться явно: пошуковик приходить і
	 * без sitemap.
	 */
	let hidden = $derived(isHiddenRoute(routeRest));
	/**
	 * КАРТКА, А НЕ ЛОГОТИП, і це не про красу.
	 *
	 * Тут стояв `images/VetCrewGames_logo_v1.png` — 200×200, 3,2 КБ. Сторінка при
	 * цьому оголошує `twitter:card = summary_large_image`, а у великої картки є
	 * власна нижня межа розміру: 200×200 у неї НЕ проходить, і картка тихо
	 * вироджується у варіант без картинки взагалі. SEO-v9 § 4.2 вимагає
	 * ≥ 1200×630 саме тому.
	 *
	 * Найгірше в цьому дефекті — де його видно: у чужому месенджері, куди хтось
	 * кинув посилання. Тобто самому не побачити ніколи, а гейта доти не було.
	 *
	 * `og-cover.png` збирає `scripts/make-og-image.mjs` із того самого вектора,
	 * що й логотип, і КОМІТИТЬСЯ: інакше картка залежала б від наявності браузера
	 * Playwright на раннері. Розмір готового файлу звіряє `check-build.mjs`.
	 */
	let ogImage = $derived(`${SITE_ORIGIN}${SITE_BASE}/images/og-cover.png`);

	let jsonLd = $derived(
		JSON.stringify({
			'@context': 'https://schema.org',
			'@type': 'WebApplication',
			name: 'VetCrewGames',
			url: canonical,
			description: seoDescription,
			applicationCategory: 'GameApplication',
			operatingSystem: 'Any',
			image: ogImage,
			inLanguage: routeLanguage,
			author: {
				'@type': 'Organization',
				name: 'Vet Crew'
			}
		})
	);

	// Start RUM Core Web Vitals collection (OBSERVABILITY-v8 § 2.1)
	$effect(() => webVitals.start());

	/**
	 * НОВА ЗБІРКА — ПЕРЕХІД ПОВНИМ ЗАВАНТАЖЕННЯМ, а не через маршрутизатор.
	 *
	 * Тут лікується дефект, який автор побачив на проді: натиск «дім» зі сторінки
	 * результатів давав `404` на частину застосунку й слідом «Internal Error».
	 * Причина не в кнопці — сторінку відкрили до деплою. Кожна збірка перейменовує
	 * частини за хешем вмісту, тож перелік адрес у відкритій вкладці показує на
	 * файли, яких на сервері вже немає, і перший же перехід падає.
	 *
	 * `updated.current` каже, що на сервері вже інша версія (опитування вмикається
	 * `version.pollInterval` у `svelte.config.js`). Тоді перехід віддається браузеру:
	 * повне завантаження приносить свіжий перелік частин, і гравець просто
	 * опиняється там, куди йшов, — без екрана помилки.
	 *
	 * `willUnload` — це вже вихід зі сторінки (закрита вкладка, зовнішнє посилання):
	 * там нема чого підмінювати, а `location.href` посеред такого переходу лише
	 * скасував би те, що вже відбувається.
	 *
	 * Запасний шар — у `hooks.client.ts`: він ловить те, що прослизнуло між двома
	 * опитуваннями. Обидва потрібні, і жоден не покриває другого: цей прибирає
	 * помилку ДО появи, той рятує, коли вона вже сталася.
	 *
	 * Маршрутизатор СКАСОВУЄТЬСЯ, а сторінка береться свіжою (`freshLoad`): його перелік
	 * частин застарів, тож він лише впав би посеред переходу, а сторінка з кешу браузера
	 * (Pages тримає HTML десять хвилин) показувала б на ті самі зниклі частини.
	 */
	beforeNavigate((navigation) => {
		if (navigation.shallow && navigation.type === 'goto') return;
		if (!updated.current || navigation.willUnload || !navigation.to?.url) return;
		logService.info('app', 'new build — full navigation', { to: navigation.to.url.pathname });
		navigation.cancel();
		void freshLoad(navigation.to.url.href);
	});

	// Fires on the initial load too, so this covers the first view and each
	// client-side move between the games. trackPageView initialises analytics
	// itself, so there is no ordering to get wrong against onMount.
	afterNavigate(({ from, to, type, shallow }) => {
		if (shallow && type === 'goto') return;

		trackPageView();
		/*
		 * ПЕРЕХІД — У ЖУРНАЛ (прохання автора 2026-09-27): звіт із табло має адресу лише
		 * ТІЄЇ сторінки, де його скопіювали, і не каже, звідки людина туди прийшла. Шлях без
		 * параметрів — у них бувають коди кімнат, а для розбору збою досить сторінки.
		 */
		logService.info('app', 'navigate', { to: to?.url?.pathname ?? null, type });
		// Кімната, у якій на мене чекають, з'являється саме тоді, коли я пішов зі
		// сторінки онлайну — решта переходів індексу не чіпає.
		//
		// `url?.` — ДРУГИЙ `?.` НЕ ЗАЙВИЙ (2026-09-27). На першому показі сторінки БЕЗ
		// гідрації (фолбек `404.html` на GitHub Pages, маршрут із `ssr = false`) SvelteKit
		// кличе `start()` через `navigate({ type: 'enter' })`, і `from` там — не `null`, як
		// при гідрації, а обʼєкт із `url: null` (`create_navigation` бере `current.url`, якого
		// ще немає). З одним `?.` кожне бите посилання на Pages давало «Unhandled promise
		// rejection: Cannot read properties of null (reading 'pathname')». Тримає це
		// `src/structure.test.ts`.
		if (from?.url?.pathname.includes('/online')) checkAwaited();

		/*
		 * ФОКУС ПЕРЕЇЖДЖАЄ В НОВУ СТОРІНКУ (ACCESSIBILITY-v9 § 3).
		 *
		 * Перехід між сторінками тут клієнтський, тобто DOM підмінюється під
		 * фокусом. Посилання, на якому фокус стояв, зникає — і фокус падає на
		 * `body`. Наслідок бачить лише той, хто ходить клавіатурою або читалкою:
		 * читалка не оголошує нічого (сторінка «не змінилася»), а наступний Tab
		 * починається з початку документа, тобто знову з шапки. axe цього не
		 * бачить у принципі: він міряє знімок сторінки, а не поведінку фокуса
		 * після переходу.
		 *
		 * `type === 'enter'` пропускається: це перший показ сторінки, а не
		 * перехід, і забирати фокус у людини на завантаженні не можна — вона
		 * могла вже почати натискати.
		 *
		 * `preventScroll`: позицію прокрутки вже виставив маршрутизатор, і без
		 * цього прапорця фокус смикнув би її вдруге.
		 */
		if (type === 'enter') return;
		document.getElementById(MAIN_ID)?.focus({ preventScroll: true });
	});

	// Handle transition direction
	let transitionDirection = $state(1);
	let lastPath = page.url.pathname;

	/**
	 * Головна — це шлях без нічого, крім (можливого) мовного сегмента. Порівняння
	 * з голим `base` тут уже не годиться: `/VetCrewGames/en/` теж головна.
	 */
	function isHome(path: string) {
		// Головна — це шлях, у якому після (можливого) мовного сегмента вже нічого
		// немає. Порівняння з голим `base` тут не годиться: `…/en/` теж головна.
		return !/\/(game-[a-z-]+)\/?$/.test(path);
	}

	$effect.pre(() => {
		const currentPath = page.url.pathname;
		if (currentPath !== lastPath) {
			const wasHome = isHome(lastPath);
			const currentlyHome = isHome(currentPath);

			if (wasHome && !currentlyHome) {
				// Menu -> Game: Fly elements LEFT (in from Right, out to Left)
				transitionDirection = 1;
			} else if (!wasHome && currentlyHome) {
				// Game -> Menu: Fly elements RIGHT (in from Left, out to Right)
				transitionDirection = -1;
			} else {
				transitionDirection = 1;
			}
			lastPath = currentPath;
		}
	});

	/**
	 * Клас, що ховає нативну смугу, має рівно ОДНОГО власника — цей ефект.
	 *
	 * Якби його ставили й знімали самі малювальники, перемикання режиму давало б
	 * гонку: новий компонент клас додає, а прибиральник старого спрацьовує після
	 * нього й одразу знімає. На екрані видно дві смуги (SCROLLBAR-v8 § 2.3).
	 *
	 * SYNC: ті самі умови продубльовані в інлайн-скрипті `src/app.html` — інакше
	 * ніяк, скрипт першого кадру не може імпортувати контролер.
	 */
	$effect(() => {
		document.documentElement.classList.toggle('has-custom-scrollbar', scrollbar.hidesNative);
	});

	/*
	 * Гідрацію скінчено: ТУТ змонтоване вже все дерево. Значки, вибрані зі стану клієнта,
	 * після цього перестворюються з нуля й не несуть у собі вузлів пререндера
	 * (`ui/DynamicIcon.svelte`).
	 */
	onMount(finishHydration);

	onMount(() => checkAwaited());

	onMount(() => {
		// Підписка на системну тему. `settings` — module-level singleton, тож
		// $effect у ньому недоступний (effect_orphan), і життєвий цикл підписки
		// веде цей компонент: init() повертає cleanup, який іде в загальний
		// return нижче (SVELTE-CORE-v8 § 2.6).
		const stopThemeSync = settings.init();
		const onAppInstalled = () => storage.set('installed', 'true');
		window.addEventListener('appinstalled', onAppInstalled);

		/*
		 * Пріоритет вибору мови: СЕГМЕНТ АДРЕСИ → `?lang=` → збережений вибір →
		 * типова (I18N-v8 § 3.3). Голий шлях означає «вибору в адресі не
		 * зроблено», тож саме там — і ТІЛЬКИ там — читаються два наступні
		 * джерела.
		 *
		 * `?lang=` з'явився заради сусідніх сайтів автора: вони передають мову,
		 * якою відвідувач читав ТАМ (`src/lib/siblings.ts` — та сама таблиця у
		 * восьми репозиторіях). Українську вони можуть назвати лише параметром,
		 * бо `/VetCrewGames/uk/` тут свідомо не існує; решту називають шляхом, і
		 * ті сюди приходять уже готовим сегментом.
		 *
		 * Тому параметр стоїть ВИЩЕ за збережений вибір, а не нижче. Інакше
		 * відвідувач, який колись обрав тут англійську, приходив би з української
		 * сторінки сусіда — і його б перекидало на англійську, тобто рівно та
		 * втрата мови, проти якої все це й зроблено. Параметр у сховище не
		 * пишеться: він каже про ЦЕЙ перехід, а не про вибір на цьому сайті.
		 *
		 * `replaceState`, щоб «назад» не впиралося в нескінченний редирект, і
		 * `noScroll`, щоб сторінка не сіпнулася вгору. На мовній адресі не
		 * робиться нічого: інакше збережений вибір викидав би відвідувача зі
		 * сторінки, яку він щойно відкрив за посиланням.
		 *
		 * `searchParams` читається саме тут, в `onMount`: під час prerender
		 * звернення до нього кидає й валить збірку (AGENTS.md, локальні пастки).
		 */
		if (!page.params.lang) {
			const asked = page.url.searchParams.get('lang');
			const chosen = (isLanguage(asked) ? asked : null) ?? settings.savedLocale();
			if (chosen && chosen !== DEFAULT_LANGUAGE) {
				goto(langPath(chosen, routeRestFromId(page.route.id)), {
					replace: true,
					reset: false
				});
			}
		}

		// Глобальна сітка безпеки для unhandled promise rejections
		const onRejection = (event: PromiseRejectionEvent) => {
			logService.error('app', 'Unhandled promise rejection', { reason: String(event.reason) });
		};
		const onError = (event: ErrorEvent) => {
			if (event.message?.includes('ResizeObserver loop')) return;
			logService.error('app', 'Window error', {
				message: event.message,
				source: event.filename,
				line: event.lineno
			});
		};
		window.addEventListener('unhandledrejection', onRejection);
		window.addEventListener('error', onError);
		// Слід натисків — щоб звіт казав, ПІСЛЯ ЯКОЇ кнопки сталася помилка (`clickTrail.ts`).
		const stopClicks = trackClicks();
		return () => {
			stopThemeSync();
			stopClicks();
			window.removeEventListener('unhandledrejection', onRejection);
			window.removeEventListener('error', onError);
			window.removeEventListener('appinstalled', onAppInstalled);
		};
	});
</script>

<svelte:head>
	<link rel="icon" href={asset('favicon.svg')} />
	<meta name="theme-first-frame" content={themeFirstFrame(STORAGE_PREFIX)} />
	<meta name="scrollbar-first-frame" content={`${STORAGE_PREFIX}scrollbarMode`} />
	<title>{pageTitle}</title>
	<meta name="description" content={seoDescription} />

	{#if hidden}
		<meta name="robots" content="noindex, nofollow" />
	{:else}
		<meta
			name="robots"
			content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1"
		/>
		<link rel="canonical" href={canonical} />

		<!--
			hreflang: набір однаковий на всіх мовних версіях і взаємний, плюс
			`x-default` на типову мову (SEO-v8 § 2.2). Без цього дві мовні версії
			того самого вмісту конкурують одна з одною в індексі.
		-->
		{#each INDEXED_LANGUAGES as lang (lang)}
			<link rel="alternate" hreflang={lang} href={langUrl(lang, routeRest)} />
		{/each}
		<link rel="alternate" hreflang="x-default" href={langUrl(DEFAULT_LANGUAGE, routeRest)} />
	{/if}

	<meta property="og:type" content="website" />
	<meta property="og:url" content={canonical} />
	<meta property="og:title" content={pageTitle} />
	<meta property="og:description" content={seoDescription} />
	<meta property="og:image" content={ogImage} />
	<!--
		Розміри поруч із адресою (SEO-v9 § 4.2): без них краулер мусить спершу
		завантажити картинку, щоб дізнатися, чи вона годиться для великої картки, —
		і перший перегляд посилання часто показує картку без зображення.
	-->
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta property="og:image:alt" content={pageTitle} />
	<!-- Локаль — із таблиці мов (SEO-v8 § 4); умова на дві мови робила de/nl англійськими. -->
	<meta property="og:locale" content={ogLocale(routeLanguage)} />
	{#each INDEXED_LANGUAGES.filter((lang) => lang !== routeLanguage) as lang (lang)}
		<meta property="og:locale:alternate" content={ogLocale(lang)} />
	{/each}

	<!-- Twitter -->
	<meta property="twitter:card" content="summary_large_image" />
	<meta property="twitter:url" content={canonical} />
	<meta property="twitter:title" content={pageTitle} />
	<meta property="twitter:description" content={seoDescription} />
	<meta property="twitter:image" content={ogImage} />

	<!--
		Structured Data (SEO-v8 § 3.2).

		`</` + `script>` замість `<\/script>`: усередині шаблонного рядка екран
		зайвий, і `no-useless-escape` ловить його як ПОМИЛКУ — саме на цьому
		рядку конвеєр стояв. Розрив дає те саме, що давав би екран: у джерелі
		немає послідовності, яку парсер міг би прийняти за кінець тега.
	-->
	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
	{@html `<script type="application/ld+json">${jsonLd}</` + `script>`}
</svelte:head>

<div class="app-container">
	<a href="#{MAIN_ID}" class="skip-link">{@html formatFont(t('common.skipLink'))}</a>
	<GameHeader />

	<!--
		`tabindex="-1"` — не декорація, а те, без чого посилання «до вмісту» не
		працює. Заміряно у прев'ю зібраного сайту: `main.focus()` лишав
		`document.activeElement` на `body`, а клік по самому посиланню — так
		само. Тобто сторінка прокручувалася, а фокус лишався в шапці, і
		наступний Tab вів назад у шапку: обхід не обходив нічого (WCAG 2.4.1).

		`-1`, а не `0`: елемент має приймати фокус ПРОГРАМНО й не з'являтися в
		послідовності Tab — інакше в кожної сторінки була б зайва зупинка перед
		вмістом.
	-->
	<main class="app-shell" id={MAIN_ID} tabindex="-1">
		{#key page.url.pathname}
			<div
				class="page-transition-wrapper"
				use:scrollbar.register
				in:fly={{ x: 300 * transitionDirection, duration: 400, delay: 400 }}
				out:fly={{ x: -300 * transitionDirection, duration: 400 }}
			>
				<svelte:boundary
					onerror={(error) =>
						logService.error('app', 'Render boundary caught error', { error: String(error) })}
				>
					{@render children()}

					{#snippet failed(_, reset)}
						<ErrorFallback lang={routeLanguage} onretry={reset} />
					{/snippet}
				</svelte:boundary>
			</div>
		{/key}
	</main>
</div>

<!-- Службове табло: версія, лічильник помилок і збір звіту в одному елементі. -->
<ServiceBadge />

<Toast />
<A11yAnnouncer />

<!--
	«Вас чекають у грі» — поза сторінкою навмисно: сповіщення потрібне саме тоді,
	коли людина пішла зі сторінки партії. Тут же, поруч із тостом, бо це те саме
	місце в дереві: поверх усього й поза розміткою сторінок.

	САМА СМУГА ДОВАНТАЖУЄТЬСЯ. Кореневий layout стоїть рівно на бюджеті (120 КБ
	gzip зі стелі 110), і компонент із контролером його перевищили — заміряно
	`npm run check:build`: 121 проти 120. Тому тут лишилася тонка обв'язка, а
	смуга й контролер приїжджають лише тоді, коли кімната справді знайдена.
-->

<PageScrollbar />

<!-- Меню в корені: після перемикання на системну смуга зникає — разом із меню,
     якби воно було всередині неї. -->
<ScrollbarContextMenu />

<style>
	:global(body) {
		margin: 0;
	}

	.app-container {
		display: flex;
		flex-direction: column;
		height: 100dvh;
		width: 100%;
		overflow-x: hidden;
		box-sizing: border-box;
	}

	.app-shell {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		position: relative;
		width: 100%;
		min-height: 0;
	}

	.page-transition-wrapper {
		width: 100%;
		height: 100%;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-start;
		position: absolute;
		top: 0;
		left: 0;
		z-index: 1;
		overflow-y: auto;
	}
</style>
