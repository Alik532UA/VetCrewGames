<script lang="ts">
	import type { Snippet } from 'svelte';
	import { t, formatFont } from '#lib/i18n/index.ts';
	import type { TranslationKey } from '#lib/i18n/translations/uk.ts';
	import type { Member, Role } from '#lib/net/roomTypes.ts';
	import SegmentedChoice from '#lib/components/ui/SegmentedChoice.svelte';
	import YouTag from '#lib/components/ui/YouTag.svelte';
	import LobbyBanner from './LobbyBanner.svelte';
	import LobbyInvite from './LobbyInvite.svelte';
	import Flag from '#lib/components/ui/Flag.svelte';
	import Avatar from '#lib/components/ui/Avatar.svelte';
	import AvatarChooser from '#lib/components/ui/AvatarChooser.svelte';
	import { takenAvatars } from '#lib/utils/roomAvatars.ts';
	import { fitLobbyScale } from '#lib/utils/fitLobbyScale.ts';

	/**
	 * Лобі кімнати: код, склад, роль і кнопка «почати».
	 *
	 * Роль вибирається ДО початку партії й після нього вже не міняється: склад
	 * гравців входить у роздачу колоди, тож перехід із глядача в гравці посеред
	 * партії означав би нову роздачу — і стер би все, що всі запамʼятали.
	 *
	 * ## ТРИ ПАНЕЛІ, а не стовпчик окремих плашок
	 *
	 *   1. Запросити        — код кімнати й QR: як сюди потрапляють інші
	 *   2. Хто тут і старт  — склад, моя роль, статус, режим початку, «Почати»
	 *   3. Налаштування     — те, що передала гра сніпетом (`settings`)
	 *
	 * Доти лобі було ОДНИМ стовпцем на 26rem, і скарга автора про нього та сама,
	 * що колись про форму входу: «все в один стовпець і є скрол, хоча по боках є
	 * вільне місце». На знімку автора (1863×996) набір ігор вікторини й швидкість
	 * лежали нижче межі екрана — тобто господар, щоб налаштувати кімнату, гортав
	 * повз кнопку «Почати», а щоб почати, гортав назад.
	 *
	 * Групи ті самі, що й питання людини в лобі: «як покликати інших», «хто вже
	 * тут і чи можна починати», «у що граємо». Кожна — окрема панель із власним
	 * тлом, як блоки хабу «Грати онлайн» (`online/OnlineHub`): у широкому вікні вони стають
	 * стовпцями, у вузькому — стосом у тому самому порядку.
	 *
	 * Заразом панелі закрили дефект, якого гейт не бачив: підписи «Ваша роль» і
	 * «Початок партії» лежали ПРОСТО НА ФОТОГРАФІЇ тла. `SegmentedChoice` свого
	 * фону під `legend` не має навмисно — «фон дає панель-господар»
	 * (`src/backdrop.test.ts`), — а панелі-господаря тут не було, і перевірка
	 * цього не бачить: компонент із великої літери вона пропускає.
	 */
	interface Props {
		code: string;
		/**
		 * Повне посилання на кімнату — для QR-коду.
		 *
		 * Приходить готовим, бо адресу знає сторінка: тут немає ні `page`, ні
		 * `base`, і саме тому компонент лишається перевірним без роутера.
		 */
		joinUrl: string;
		members: Member[];
		online: string[];
		me: string;
		amHost: boolean;
		myRole: Role;
		/**
		 * Скільки секунд до автоматичного старту; `null` — відліку немає.
		 *
		 * Число приходить готовим, а не рахується тут: воно виводиться з СЕРВЕРНОЇ
		 * позначки в кімнаті, і саме тому в обох учасників однакове. Компонент його
		 * лише малює.
		 */
		countdownLeft: number | null;
		/**
		 * Чи досить гравців НА ЗВʼЯЗКУ, щоб почати, — `RoomSession.canStart`.
		 *
		 * Доти лобі рахувало своє: гравців у складі проти вписаної тут двійки. А старт
		 * перевіряє присутніх і мінімум самої гри — тож кнопка бувала «готова», а
		 * натиск відповідав «потрібні щонайменше двоє» (аудит 2026-09-24). Тепер це
		 * одне й те саме число з одного місця.
		 */
		ready: boolean;
		/**
		 * Режим початку партії: сама чи за підтвердженням господаря.
		 *
		 * Налаштування КІМНАТИ, тож видно його обом — гість мусить знати, чого
		 * чекати. Міняти може лише господар: правило бази інших і не пустить.
		 */
		autoStart: boolean;
		onRole: (role: Role) => void;
		/**
		 * Вибрати свою аватарку — лише з вільних у кімнаті (рішення автора 2026-09-26).
		 * Немає — вибору в лобі немає (напр. у тесті, що перевіряє лише склад).
		 */
		onAvatar?: (avatar: string) => void;
		onStart: () => void;
		/** Перемкнути режим. Кличеться лише з боку господаря. */
		onAutoStart: (on: boolean) => void;
		/**
		 * Налаштування партії, свої в кожної гри, — третя панель.
		 *
		 * Сніпет, а не пропи набору ігор і швидкості: лобі спільне з «Знайди пару»,
		 * де налаштувань немає зовсім, і знати про вікторину воно не мусить. Той
		 * самий взірець, що `roomList` в `online/OnlineHub`: лобі лишає МІСЦЕ, а що в
		 * ньому — вирішує гра (у вікторині це `QuizLobby`).
		 *
		 * Панель під сніпет малює лобі, а не гра, бо від неї залежить розкладка:
		 * третій стовпець існує, лише коли є що в нього покласти. Без сніпета
		 * стовпців два, і третього порожнього місця праворуч немає.
		 */
		settings?: Snippet;
	}

	let {
		code, joinUrl, members, online, me, amHost,
		myRole, countdownLeft, ready, autoStart,
		onRole, onAvatar, onStart, onAutoStart, settings
	}: Props = $props();

	/**
	 * ОДИН СТАТУС ЛОБІ, і рівно один — за пріоритетом перешкод.
	 *
	 * ## Дефект, який це виправляє
	 *
	 * Підказок було ТРИ, і вони не знали одна про одну: режим початку (завжди),
	 * «потрібні щонайменше двоє» (лідерові, коли мало гравців) і «чекаємо, доки
	 * лідер почне» (гостеві). Лідер із одним гравцем бачив одночасно «партія
	 * чекає, доки лідер натисне» і «потрібні щонайменше двоє гравців» — тобто два
	 * твердження, з яких перше неправда: натиск нічого не дав би.
	 *
	 * Автор описав це точно: «не логічно чекати господаря, якщо все одно не
	 * вистачає гравців».
	 *
	 * ## Чому саме пріоритет, а не склеювання
	 *
	 * Перешкоди тут вкладені: доки не зібралися гравці, режим початку не має
	 * значення; доки йде відлік, і режим, і кнопка вже не важливі. Тому статус
	 * називає НАЙБЛИЖЧУ перешкоду, а не всі одразу — інакше він знову став би
	 * двома рядками, тільки в одному абзаці.
	 *
	 * `null` означає «тут відлік», який малюється числом і тому не є ключем.
	 */
	const statusKey = $derived.by((): TranslationKey | null => {
		// Найближча перешкода — склад. Однакова для лідера й гостя: обидва бачать,
		// чому нічого не відбувається.
		if (!ready) return 'pairs.needPlayers';
		if (countdownLeft !== null) return null;
		if (autoStart) return 'pairs.modeAutoHint';
		// Лідерові — ВКАЗІВКА, гостеві — опис. Доти обидва читали опис, і лідер
		// дізнавався про себе в третій особі: «партія чекає, доки лідер натисне».
		return amHost ? 'pairs.startWhenReady' : 'pairs.modeConfirmHint';
	});
	/*
	 * Порядок у списку — за входом, а не за тим, як його віддала база (за алфавітом
	 * ключів). Черга ходів іде саме за входом, і список мусить показувати те саме,
	 * інакше «хто перший» читається з екрана неправильно.
	 */
	const shown = $derived([...members].sort((a, b) => a.order - b.order));

	/** Моя плитка в кімнаті й пари, які тримають інші (з іменами власників). */
	const myAvatar = $derived(members.find((member) => member.uid === me)?.avatar ?? '');
	const taken = $derived(takenAvatars(members, me));

	let mobileQrOpen = $state(false);
</script>

<!--
	ОБГОРТКА ІСНУЄ ЗАРАДИ ОДНОГО РЯДКА CSS — `container-type` на ній.

	Та сама причина, що в хабі (`online/OnlineHub`): стовпців стільки, скільки місця ДАЛИ
	лобі, а не який у людини екран. Лобі живе на двох сторінках із різною стелею
	ширини (1120px у вікторині, 96vw у «Знайди пару»), і медіазапит цієї різниці
	не бачить. Контейнером не може бути сама `.lobby`: запит дивиться на предка, а
	ширина `.lobby` — рівно те, що він вирішує.
-->
<div class="lobby-shell" use:fitLobbyScale>
	<!--
		СТАТУС КІМНАТИ — НА САМОМУ ВЕРХУ, ПОМІТНИЙ БАНЕР.
		Прохання автора: "Партія чекає, доки лідер натисне «Почати партію»." повинна бути
		зверху і в три рази крупніше!
	-->
	<LobbyBanner {statusKey} {countdownLeft} {mobileQrOpen} {onStart} />

	<div class="lobby" class:lobby--settings={settings !== undefined}>
		<!-- ── 1. ЗАПРОСИТИ (код, посилання, QR) ──────────────────────────────────── -->
		<div class="lobby__col-invite">
			<LobbyInvite {code} {joinUrl} bind:qrOpen={mobileQrOpen} />
		</div>

		<!-- ── 2. ХТО ТУТ І СТАРТ ────────────────────────────────────────────────── -->
		<section class="lobby__panel lobby__panel--players">
			<ul class="lobby__list" data-testid="pairs-members-list">
				{#each shown as member (member.uid)}
					<!--
						ПІДПИС ГРАВЦЯ — ОДНІЄЮ ГРУПОЮ, роль — праворуч від неї.

						Доти рядок був `space-between` на пʼятьох дітях: прапор, аватар,
						імʼя, «ви» й роль. Писалося це правило ще для двох (імʼя й роль), а
						коли перед іменем стали прапор і аватар, проміжки розподілилися між
						УСІМА: прапор відʼїхав від імені до лівого краю, а «ви» повисло
						посередині рядка, ні до кого не належачи. На знімку автора так і
						видно — «Рожевий Фламінго … ВИ … Гравець».

						Прапор, аватар, імʼя й «ви» — один підпис, той самий, що в
						переліку кімнат (`.rooms__host` у `RoomList`), тож і стоять вони
						разом, як там.
					-->
					<li
						class="lobby__member"
						class:lobby__member--away={!online.includes(member.uid)}
						data-testid="pairs-member-{member.uid}-item"
					>
						<span class="lobby__who">
							<Flag code={member.country} />
							{#if member.uid === me && onAvatar}
								<AvatarChooser value={myAvatar} {taken} onpick={onAvatar} scope="lobby-avatar" inline />
							{:else}
								<Avatar avatar={member.avatar} />
							{/if}
							<span class="lobby__name">{member.name}</span>
							{#if member.uid === me}<YouTag />{/if}
						</span>
						{#if member.uid === me}
							<button
								type="button"
								class="lobby__role lobby__role--btn"
								onclick={() => onRole(myRole === 'player' ? 'spectator' : 'player')}
								title={t('pairs.myRole')}
								data-testid="pairs-role-toggle-btn"
							>
								{@html formatFont(
									t(member.role === 'player' ? 'pairs.rolePlayer' : 'pairs.roleSpectator')
								)}
							</button>
						{:else}
							<span class="lobby__role">
								{@html formatFont(
									t(member.role === 'player' ? 'pairs.rolePlayer' : 'pairs.roleSpectator')
								)}
							</span>
						{/if}
					</li>
				{/each}
			</ul>

			<!-- ── РЕЖИМ ПОЧАТКУ ПАРТІЇ ── -->
			{#if amHost}
				<SegmentedChoice
					legend={t('pairs.startMode')}
					scope="pairs-start-mode"
					value={autoStart ? 'auto' : 'confirm'}
					onchange={(id) => onAutoStart(id === 'auto')}
					options={[
						{ id: 'auto', label: t('pairs.modeAuto') },
						{ id: 'confirm', label: t('pairs.modeConfirm') }
					]}
				/>
				<!--
					Починає лише лідер, і кнопка не ховається, коли гравців бракує: заборона з
					причиною вчить, а зникла кнопка читається як поломка. Причину при цьому
					тепер каже статус вище, а не окремий абзац під кнопкою.
				-->
				<button
					type="button"
					class="btn-primary lobby__start"
					onclick={onStart}
					data-testid="pairs-start-btn"
					aria-disabled={!ready}
				>
					{@html formatFont(t('pairs.start'))}
				</button>
			{/if}
		</section>

		<!-- ── 3. НАЛАШТУВАННЯ ГРИ ──────────────────────────────────────────────── -->
		{#if settings}
			<section class="lobby__panel lobby__panel--settings">
				{@render settings()}
			</section>
		{/if}
	</div>
</div>

<style>
	/*
	 * Бічне поле — ТУТ, бо в сторінки його немає: `.quiz-online` завширшки 100% без
	 * жодного відступу, і нижче 1120px панелі лягали б краєм у край вікна. Для
	 * одного вузького стовпчика форми входу цього не видно (він сам 22rem посеред
	 * екрана), для сітки на всю ширину — видно одразу.
	 *
	 * Поле всередині контейнера, тож запити нижче міряють місце вже БЕЗ нього:
	 * стовпцям стає рівно стільки, скільки їм справді лишилося.
	 */
	.lobby-shell {
		container-type: inline-size;
		--lobby-scale: 1;
		--lobby-cta-scale: 1;
		width: 100%;
		padding-inline: var(--space-md);
		padding-bottom: var(--space-sm);
	}

	.lobby-shell :global(.seg__legend) {
		font-size: calc(var(--font-size-sm) * var(--lobby-scale, 1));
	}

	.lobby-shell :global(.seg-item) {
		min-height: calc(36px * var(--lobby-scale, 1));
		font-size: calc(clamp(0.8rem, 3.4vw, var(--font-size-md)) * var(--lobby-scale, 1));
	}

	/*
	 * ВУЗЬКЕ МІСЦЕ — стос панелей у тому самому порядку, що й у розмітці.
	 *
	 * 26rem — ширина, яку лобі мало й доти: на телефоні вона й так уся, а в
	 * вузькій колонці широкого екрана рядки складу не розтягуються на пів метра.
	 * `margin-inline: auto`, бо центрує тепер не сторінка, а сама стрічка: вона
	 * всередині обгортки на всю ширину.
	 */
	.lobby {
		display: flex;
		flex-direction: column;
		gap: calc(var(--space-md) * var(--lobby-scale, 1));
		width: 100%;
		max-width: 26rem;
		margin-inline: auto;
	}

	/*
	 * ДВА СТОВПЦІ, щойно їм є де стати: запросити | хто тут.
	 *
	 * Межа 44rem — два стовпці по 20rem плюс проміжок: нижче підпис гравця й
	 * сегменти «Автостарт | Підтвердження готовності» почали б тиснутися.
	 *
	 * Налаштування гри тут ідуть НИЖЧЕ, на всю ширину, а не третім вузьким
	 * стовпцем: на 44–64rem третина — це 14–20rem, і шість ігор у ній стали б
	 * стовпчиком по одній. На всю ширину вони лягають одним-двома рядками.
	 *
	 * Стеля 46rem — для лобі БЕЗ налаштувань («Знайди пару»): там сторінка
	 * завширшки 96vw, і два стовпці на всю неї дали б рядок складу завдовжки з
	 * пів екрана.
	 *
	 * ПАНЕЛІ В РЯДКУ ОДНІЄЇ ВИСОТИ — і це свідомо інакше, ніж у формі входу. Там
	 * `align-items: start` обовʼязковий, бо в сітці стоїть не лише панель, а й
	 * кнопка «Швидка гра», і розтягнута вона стала б кнопкою на пів екрана. Тут у
	 * сітці самі панелі, а склад росте з кожним, хто зайшов: без розтягування під
	 * короткою панеллю запрошення відкривалася б дірка до панелі налаштувань, а
	 * три картки різної висоти читалися б як недоладно складені. Вміст лишається
	 * ВГОРІ панелі, не посередині: інакше QR їхав би вниз щоразу, як хтось заходить.
	 */
	@container (min-width: 44rem) {
		.lobby {
			display: grid;
			grid-template-columns: repeat(2, minmax(0, 1fr));
			grid-template-areas: 'invite players';
			align-items: stretch;
			max-width: 46rem;
		}

		.lobby--settings {
			grid-template-areas:
				'invite players'
				'settings settings';
			max-width: none;
		}

		.lobby__col-invite {
			grid-area: invite;
		}

		.lobby__panel--players {
			grid-area: players;
		}

		.lobby__panel--settings {
			grid-area: settings;
		}

		.lobby__start {
			position: static;
		}
	}

	/*
	 * ТРИ СТОВПЦІ — ті самі, що в хабі «Грати онлайн», і на тій самій межі.
	 *
	 * 64rem узято з хабу (`online/OnlineHub`, доти — форма входу) не для однаковості: у
	 * вікторині обидва екрани стоять у тій самій колонці на 1120px, тож стовпці
	 * лобі стають там само, де щойно були стовпці форми (лише на бічне поле
	 * вужчі). Людина натиснула «Створити кімнату» в лівому — і код кімнати
	 * зʼявився там само, ліворуч.
	 */
	/*
	 * Налаштування — на пʼяту частину ширші за сусідні стовпці, і це не смак: у них
	 * найширший елемент лобі, шкала раунду з ЧОТИРМА сегментами («Швидко …
	 * Не обмежений»), яка рядків не переносить. Заміряно: їй треба 317px, а рівна
	 * третина на 1120px дає панелі 320 — три пікселі запасу, і на межі 64rem
	 * (298px) вона вже не влазила. Із часткою 1.2 — 364px на 1120 і 340 на самій
	 * межі. QR і склад від цього не бідніють: їм лишається по 298px і більше.
	 */
	@container (min-width: 64rem) {
		.lobby--settings {
			grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.2fr);
			grid-template-areas: 'invite players settings';
		}
	}

	.lobby__col-invite {
		display: flex;
		flex-direction: column;
	}

	/*
	 * Панель — та сама, що в блоків форми входу (`.gate__panel`): тло, радіус і
	 * тінь. Спільного класу немає, бо спільними були б і всі розміри всередині, а
	 * вміст у панелей різний.
	 *
	 * Колір тексту оголошено ТУТ, поруч із тлом, а не лишено успадкуванню: тоді
	 * пару «текст на панелі» бачить статичний гейт контрасту (`src/contrast.test.ts`)
	 * у всіх чотирьох темах. Лобі за кімнатою, і гейт над зібраним сайтом до нього
	 * не доходить — без мережі кімнати немає.
	 */
	.lobby__panel {
		display: flex;
		flex-direction: column;
		gap: calc(var(--space-sm) * var(--lobby-scale, 1));
		padding: calc(var(--space-md) * var(--lobby-scale, 1));
		border-radius: var(--radius-md);
		background: var(--color-bg-panel);
		color: var(--color-text-on-panel);
		box-shadow: var(--shadow-card);
	}

	/*
	 * Кнопка на всю панель, як «Створити кімнату» у формі входу: глобальна стеля
	 * `.btn-primary` у 320px у стовпці на 500 лишала б її біля лівого краю.
	 * На вузькому мобільному екрані закріплена внизу (`sticky`), щоб не обрізалась;
	 * коли є вільне місце, росте на 50% більше за інші елементи (`--lobby-cta-scale`).
	 */
	.lobby__start {
		max-width: none;
		min-height: calc(52px * var(--lobby-cta-scale, 1));
		padding: calc(var(--space-md) * var(--lobby-cta-scale, 1));
		font-size: calc(var(--font-size-lg) * var(--lobby-cta-scale, 1));
		position: sticky;
		bottom: max(var(--space-xs), env(safe-area-inset-bottom));
		z-index: 10;
	}

	/*
	 * СКЛАД — У ТІЙ САМІЙ СКЛЯНІЙ СМУЗІ, що й сегменти ролі під ним.
	 *
	 * Тло, рамка й розмиття — дослівно `.seg__track` із `SegmentedChoice`, а колір
	 * тексту — `--color-text-on-panel`, як у його сегментів. У панелі тоді лише
	 * два види вкладених елементів: смуга (склад, роль, режим початку) і рамка
	 * (статус), — а не три.
	 *
	 * Перша редакція клала рядки на `--color-bg-card`, як рядки переліку кімнат
	 * (`.rooms__item`), і на ній провалилася позначка «ви»: її власне тло — домішка
	 * `--color-text`, і на картці середнього тону вона опускала пару до 4.23:1 у
	 * light-green і 3.97:1 у winter (заміряно в браузері в усіх чотирьох темах).
	 * На склі позначка стояла й доти — склад був `.text-panel`, — тож цей вибір
	 * повертає її на ту саму підкладку, а не заводить нову.
	 */
	.lobby__list {
		display: flex;
		flex-direction: column;
		margin: 0;
		padding: 4px;
		list-style: none;
		border-radius: var(--radius-md);
		border: 1px solid color-mix(in srgb, var(--color-text-on-panel), transparent 82%);
		background: color-mix(in srgb, var(--color-bg-surface), transparent 25%);
		backdrop-filter: var(--blur-glass);
	}

	.lobby__member {
		display: flex;
		align-items: center;
		gap: var(--space-xs);
		min-height: calc(44px * var(--lobby-scale, 1));
		padding: calc(var(--space-xs) * var(--lobby-scale, 1)) calc(var(--space-sm) * var(--lobby-scale, 1));
		font-size: calc(var(--font-size-sm) * min(var(--lobby-scale, 1), 1.12));
		color: var(--color-text-on-panel);
	}

	/* Межа між рядками — тонка, того самого походження, що й рамка смуги. */
	.lobby__member + .lobby__member {
		border-top: 1px solid color-mix(in srgb, var(--color-text-on-panel), transparent 88%);
	}

	/* Звʼязок обірвався — не «вийшов»: людина могла заїхати в тунель. */
	.lobby__member--away {
		opacity: 0.5;
	}

	/* Довге імʼя стискається, а не розпирає рядок і не виштовхує роль за край. */
	.lobby__who {
		flex: 1;
		display: flex;
		align-items: center;
		gap: 6px;
		min-width: 0;
	}

	/*
	 * Імʼя ПЕРЕНОСИТЬСЯ по словах (`break-word`), а не рве короткі слова посередині
	 * (`anywhere` розривав «Спритна» на «Спритн / а»); наддовге слово без пробілів
	 * усе одно перенесеться, не вилазячи за край.
	 */
	.lobby__name {
		min-width: 0;
		overflow-wrap: break-word;
	}

	/*
	 * Роль — праворуч, дрібніше, і приглушена КЕГЛЕМ, а не прозорістю.
	 *
	 * Тут стояло `opacity: 0.7`. На склі складу це 4.35:1 у light-green при
	 * потрібних 4.5, а без прозорості — 9.44–12.39:1 у чотирьох темах (заміряно в
	 * браузері). Те саме правило записане в `online/SearchWindow` і `RoomList`.
	 */
	.lobby__role {
		margin-left: auto;
		flex-shrink: 0;
		font-size: calc(var(--font-size-xs) * var(--lobby-scale, 1));
	}

	.lobby__role--btn {
		border: 1px solid color-mix(in srgb, var(--color-text-on-panel), transparent 72%);
		border-radius: var(--radius-sm);
		background: color-mix(in srgb, var(--color-text-on-panel), transparent 90%);
		color: inherit;
		font: inherit;
		font-size: calc(var(--font-size-xs) * var(--lobby-scale, 1));
		padding: 4px 8px;
		cursor: pointer;
	}

	@media (hover: hover) {
		.lobby__role--btn:hover {
			background: color-mix(in srgb, var(--color-text-on-panel), transparent 88%);
		}
	}
</style>
