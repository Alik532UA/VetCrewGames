<script lang="ts">
	import { asset } from '$app/paths';
	import { CodeXml, Gamepad2 } from '@lucide/svelte';
	import UserRoundGroupIcon from '#lib/components/ui/UserRoundGroupIcon.svelte';
	import DynamicIcon from '#lib/components/ui/DynamicIcon.svelte';
	import { t, formatFont } from '#lib/i18n/index.ts';
	import { page } from '$app/state';
	import { langPath, languageFromParam } from '#lib/i18n/routing.ts';
	import { siblingUrl } from '#lib/siblings.ts';

	/**
	 * Головне меню — ЯК ГРАТИ: «Грати» й «Грати онлайн» (рішення автора 2026-09-26, 1-A).
	 *
	 * Доти тут стояли розділи ігор — «Вікторина» й «Знайди пару», — і в кожному ті самі
	 * два пункти, «грати» й «грати онлайн». Автор перевернув порядок: спершу спосіб, потім
	 * гра. Так онлайн-гра має ОДИН вхід на обидві гри (хаб), і код кімнати там не може
	 * виявитися «кімнатою іншої гри». Старі адреси розділів лишаються й переадресовують
	 * у «Грати» (`HIDDEN_ROUTES` у `i18n/routing.ts`). Нижче — історія попереднього
	 * рішення: вона пояснює, чому меню однакове в роботі й у продакшні.
	 *
	 * ## Меню однакові в роботі й у збірці для людей
	 *
	 * Меню було ДВА. У роботі — три розділи («Заповідник», «Вікторина», «Знайди
	 * пару»), у збірці для людей — плоский перелік із випадкової гри й шести ігор.
	 * Міркування було таке: режимів, які обіцяють розділи, ще немає, тож зайвий
	 * рівень вкладеності відводить від того, що працює.
	 *
	 * Воно застаріло, і автор сказав про це прямо: «в prod геть інше меню ніж в
	 * dev». Обіцянка розділів більше не порожня — спільна гра є і у вікторині, і в
	 * «Знайди пару», а вимкнений пункт «грати з друзями» прибрано (`ModeMenu`).
	 * Тримати два різні меню означало тримати два різні застосунки: те, що автор
	 * перевіряє руками, і те, що бачать люди.
	 *
	 * ## Різниці більше немає
	 *
	 * Останнім пунктом, якого не було в збірці для людей, був «Заповідник». Він
	 * переїхав у «Грати» (прохання автора 2026-09-27: «кнопка „Заповідник“ — в меню
	 * сторінки play»), тож головне меню тепер однакове в роботі й у продакшні
	 * дослівно. Умова «лише в роботі» поїхала разом із ним — див. `play/+page.svelte`.
	 *
	 * Адреси при цьому НЕ змінюються й не змінювалися: розділи лишаються за своїми
	 * URL і в продакшні. Прибирати маршрути означало б ламати посилання, які вже
	 * могли комусь піти.
	 *
	 * ## Куди поділася «Випадкова гра»
	 *
	 * Вона на місці, але на рівень глибше: «Грати» → «Вікторина». Випадкова гра
	 * пропонує пʼятірку вікторини, тобто живе всередині неї, а не над усіма іграми.
	 */
	const lang = $derived(languageFromParam(page.params.lang));

	/**
	 * Два зовнішні посилання, і мову несе лише одне з них.
	 *
	 * «Замовити сайт» веде в сусідній DigitalWorkshop, а той на голій адресі
	 * віддає українську — тобто читач англійської сторінки натискав
	 * англійський підпис і потрапляв на український сайт. Тепер адресу будує
	 * `siblingUrl()` із таблиці `src/lib/siblings.ts`: мову, яку сусід кладе в
	 * шлях, називає шлях (`/DigitalWorkshop/en/`), а його ТИПОВУ мову — `?lang=`,
	 * бо `/DigitalWorkshop/uk/` не існує з тієї самої причини, з якої тут не існує
	 * `/VetCrewGames/uk/`.
	 *
	 * Сайт ветеринарної команди на `sites.google.com` мов не має взагалі, тож
	 * передавати туди нема чого — і таблиця про нього нічого не знає.
	 */
	const links = $derived([
		{
			key: 'menu.link.vetcrew' as const,
			href: 'https://sites.google.com/view/vetcrew',
			/*
			 * ЛОГОТИП, а не значок (прохання автора 2026-09-27): посилання веде на сайт самої
			 * команди, і впізнають його за її знаком. Файл — з `adoptananimal`, зменшений до 96px.
			 */
			logo: '/images/logo/vetcrew.webp'
		},
		{
			key: 'menu.link.order' as const,
			href: siblingUrl('digitalworkshop', lang),
			icon: CodeXml
		}
	]);
	const logoSrc = (logo: string) => asset(logo as Parameters<typeof asset>[0]);
</script>

<div class="menu-page fill">
	<!--
		ПЛИТКИ ЗІ ЗНАЧКОМ (прохання автора 2026-09-27: «частина кнопок великі, в яких текст
		займає всього 10%»). Розмір плитки, значка й підпису — від однієї одиниці
		(`.menu-tiles` у global.css), тож на великому екрані плитка більша, а не порожніша.
	-->
	<nav class="menu-tiles">
		<a
			href={langPath(lang, 'play')}
			class="menu-btn menu-btn--game menu-tile anim-stagger-1"
			data-testid="menu-play-link"
		>
			<Gamepad2 class="menu-tile__icon" />
			<span>{@html formatFont(t('menu.play'))}</span>
		</a>

		<a
			href={langPath(lang, 'online')}
			class="menu-btn menu-btn--game menu-tile anim-stagger-2"
			data-testid="menu-online-link"
		>
			<UserRoundGroupIcon class="menu-tile__icon" />
			<span>{@html formatFont(t('menu.playOnline'))}</span>
		</a>

		<!--
			АКАУНТА ТУТ БІЛЬШЕ НЕМА — він переїхав у шапку, іконкою між мовою й
			повним екраном (`HeaderControls`).

			Причина рішення автора: акаунт потрібен там, де людина грає, а не лише
			на першому екрані. Аргумент, що стояв тут доти («у шапці живуть
			перемикачі вигляду»), і сам був слабкий: у шапці вже стоїть наскрізний
			рахунок.
		-->
	</nav>

	<div class="menu-links">
		{#each links as link (link.key)}
			<a href={link.href} class="menu-btn menu-btn--link" target="_blank" rel="noopener noreferrer">
				{#if link.logo}
					<img class="menu-link__logo" src={logoSrc(link.logo)} alt="" width="96" height="98" />
				{:else if link.icon}
					<DynamicIcon icon={link.icon} class="menu-link__icon" />
				{/if}
				<span>{@html formatFont(t(link.key))}</span>
			</a>
		{/each}
	</div>
</div>
