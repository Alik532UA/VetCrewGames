<script lang="ts">
	import { t, formatFont } from '#lib/i18n/index.ts';
	import { slide } from 'svelte/transition';
	import { motionMs } from '#lib/utils/transitions.ts';
	import type { QuizMatch } from '#lib/controllers/quizMatch.svelte.ts';
	import { Pause } from '@lucide/svelte';
	import type { WaitView } from '#lib/utils/awayWait.ts';
	import type { IdleView } from '#lib/utils/idleWait.ts';
	import QuizScores from './QuizScores.svelte';
	import QuizAway from './QuizAway.svelte';
	import QuizIdle from './QuizIdle.svelte';
	import QuizRound from './QuizRound.svelte';
	import QuizReveal from './QuizReveal.svelte';
	import { isFinalTable, playedRounds } from '#lib/utils/quizScreen.ts';
	import type { CrossGameLinks } from '#lib/utils/crossGame.ts';

	/**
	 * ЕКРАН КІМНАТИ: партія й підсумок. Мережі тут немає зовсім.
	 *
	 * ## Чому окремим компонентом
	 *
	 * Сторінка вийшла за межу розміру (417 при орієнтирі 400), і канон піднімати
	 * межу забороняє. Розріз проведений там, де він і так був: сторінка тримає
	 * ВХІД у кімнату — код, присутність, перелік, дії лідера, — а це компонент
	 * показу, який читає лише матч і час.
	 *
	 * ## ПІДСУМОК ОДНАКОВИЙ В УСІХ, і це виправлення, а не оформлення
	 *
	 * Доти лідер бачив соло-картку «ВАШ РАХУНОК: 98» (де «максимум» дорівнював
	 * власному результату — число без сенсу), а гість — один рядок «Чекаємо, доки
	 * лідер почне». Тобто в мить, коли партія закінчилася, гостю показували
	 * речення про те, що вона ще не починалася: він просто не дізнавався, що гра
	 * скінчилася. Автор сказав це прямо: «один з гравців взагалі не знає що гра
	 * закінчилась, просто ЖАХ».
	 *
	 * Тепер обидва бачать ТЕ САМЕ: заголовок «Гру завершено» і таблицю рахунків із
	 * місцями. Різниця лишилася рівно там, де вона є насправді, — у діях: «Зіграти
	 * ще» і «Закрити кімнату» роздає лідер, і кнопки, яка нічого не робить, у
	 * гостя немає. Замість неї рядок про те, чого він чекає.
	 */
	interface Props {
		/**
		 * Перекладач вікторини: її рядки лежать у ЛІНИВОМУ чанку (`i18n/quiz`), бо
		 * головний словник вантажать усі відвідувачі. Далі він іде в дошку, табло й
		 * вікно очікування.
		 */
		text: (key: string) => string;
		match: QuizMatch;
		me: string;
		amHost: boolean;
		/** Час однією величиною — фази й смуга рахуються від нього. */
		clock: number;
		/**
		 * УСЕ ПРО ЧЕКАННЯ ОДНИМ ЗНАЧЕННЯМ: чи стоїть партія, скільки ще чекаємо,
		 * хто поставив паузу, скільки голосів треба й що можу я сам.
		 *
		 * Доти це були пʼять окремих пропів, і сторінка розбирала `wait` на частини,
		 * щоб кімната склала їх назад. Розбирати нічого: це один стан («партія
		 * стоїть, і ось чому»), а правила, що його складають, живуть у
		 * `utils/awayWait` і перевіряються без браузера.
		 */
		wait: WaitView;
		/** Хто вже проголосував «граємо далі» в цьому раунді. */
		goOn: string[];
		/** Мій голос «граємо далі». */
		onGoOn: () => void;
		/** Хто ще думає після подвійної прихованої межі «Не обмежений» (`utils/idleWait`). */
		idle: IdleView;
		/** Мій голос не чекати тих, хто думає. */
		onNoWait: () => void;
		/** Поставити паузу. */
		onPause: () => void;
		/** Зняти свою паузу. Кнопки не буде, поки пауза не моя (`wait.canResume`). */
		onResume: () => void;
		onanswer: (correct: number) => void;
		/** Немає — реваншу почати не можна: гравців на звʼязку замало (`RoomSession.canRematch`). */
		onRematch?: () => void;
		/** Закрити кімнату й піти туди (`to`) — у фіналі це «Головне меню» господаря. */
		onClose: (to?: string) => void;
		/** Вийти з кімнати й піти в меню («Головне меню» гостя). */
		onLeave?: (to?: string) => void;
		/** Я дивився — і хочу грати наступну. `undefined` — я вже гравець. */
		onPlayNext?: () => void;
		/** Адреси переїзду в другу гру. Будує їх сторінка, бо це навігація. */
		cross: CrossGameLinks;
		/** Прибрати зниклого. Лише лідер — тобто в гостя цього немає зовсім. */
		onkick: (uid: string) => void;
	}

	let {
		text,
		match,
		me,
		amHost,
		clock,
		wait,
		goOn,
		onGoOn,
		idle,
		onNoWait,
		onPause,
		onResume,
		onanswer,
		onRematch,
		onClose,
		onLeave,
		onPlayNext,
		onkick,
		cross
	}: Props = $props();

	const phase = $derived(match.phase(clock));
	/** Табло ОСТАННЬОГО раунду і є фінал (`utils/quizScreen.ts`). */
	const final = $derived(isFinalTable(match.over, phase, match.round, match.programme.length));
	/** Смужки табло: щойно зіграний раунд — уже зіграний, у фіналі — усі. */
	const outcomes = $derived(
		match.myRoundsThrough(playedRounds(final, match.round, match.programme.length))
	);
</script>

{#if !match.over}
	<!--
		Вікно очікування ІСНУЄ, лише поки партія чекає. Ухвалене рішення прибирає
		його: питати вже нема чого, а хто саме офлайн — видно сірим рядком у
		переліку гравців.

		І НАД ФІНАЛОМ ТЕЖ, поки кінець партії не записано: той, хто відпав на
		останньому питанні, так само тримає партію, і голос «граємо далі» мусить
		лишитися під рукою — інакше кнопки фіналу чекали б без кінця.
	-->
	<QuizAway
		{text}
		away={match.awayOthers}
		secondsLeft={wait.left}
		waiting={wait.hold}
		voted={goOn.length}
		needed={wait.needed}
		iVoted={goOn.includes(me)}
		onGoOn={wait.canVote ? onGoOn : undefined}
		pausedBy={wait.pausedBy}
		onResume={wait.canResume ? onResume : undefined}
		onkick={amHost ? onkick : undefined}
	/>
	<!--
		ХТО ЩЕ ДУМАЄ — те саме вікно, лише з іншим питанням (рішення автора 2026-09-27, 5-B):
		«Не обмежений» чекає всіх, і після подвійної прихованої межі той, хто вже відповів,
		бачить, кого чекають, і може не чекати далі — або відкласти питання на хвилину
		(2026-09-28, `QuizIdle`). Вікно зниклих, коли воно є, важливіше: воно зупиняє партію,
		тож поверх нього це питання не ставиться.
	-->
	<QuizIdle {text} view={idle} round={match.round} {clock} hidden={wait.hold} {onNoWait} />
{/if}

{#if final}
	<!--
		ФІНАЛ — ТАБЛО ОСТАННЬОГО РАУНДУ (прохання автора 2026-09-26): великим, із
		«+балами» останнього раунду, що докочуються в підсумок, і з діями під ним.
		Доти за табло «Наступний раунд» ішла маленька панель із тими самими числами.
		Ця гілка — і мить табла, і записаний кінець партії, тож анімація не
		повторюється, коли партія стає `over` (`utils/quizScreen.ts`).

		Відсутні позначені й тут: рядок «хто зник» і є відповідь на питання, чому в
		когось менше очок.
	-->
	<QuizReveal
		{text}
		title={t('common.gameOver')}
		testId="quiz-over-panel"
		note={cross.next
			? undefined
			: amHost
				? onRematch
					? undefined
					: t('pairs.needPlayers')
				: text('quiz.waitingLeader')}
		players={match.players}
		scores={match.scores}
		gains={match.roundGains}
		away={match.awayOthers.map((player) => player.uid)}
		rounds={outcomes}
		roundsTotal={match.programme.length}
		{me}
	>
		{#snippet actions()}
			<!--
				КНОПКИ ОЖИВАЮТЬ, ЛИШЕ КОЛИ КІНЕЦЬ ПАРТІЇ ЗАПИСАНО. Табло останнього раунду
				вже на екрані, а ведучий закриває раунд окремим ходом, коли табло
				простояло свій час. Реванш раніше стер би журнал до того, як запишеться
				нагорода, а «наступна партія» глядача до `over` не робить нічого.
			-->
			<!--
				ПОРЯДОК І ВАГА (прохання автора 2026-09-29): «Грати знову» й «Зіграти у „Знайти пару“» —
				акцентні, «Головне меню» — ні, і для господаря воно ж «Закрити кімнату» («це те саме»):
				окремої кнопки закриття більше немає. Гість — чекає господаря або переходить за ним.
			-->
			<!--
				Без пари реваншу не почати — і кнопки для нього немає, а чого бракує, каже примітка
				табла (`note` вище): так само, як у «Знайди пару» (шостий аудит).
			-->
			{#if amHost && onRematch}
				<button
					type="button"
					class="btn-primary"
					onclick={onRematch}
					disabled={!match.over}
					data-testid="quiz-play-again-btn"
				>
					{@html formatFont(t('common.playAgain'))}
				</button>
			{/if}
			{#if !amHost && onPlayNext}
				<button
					type="button"
					class="chip"
					onclick={onPlayNext}
					disabled={!match.over}
					data-testid="quiz-play-next-btn"
				>
					{@html formatFont(t('pairs.playNext'))}
				</button>
			{/if}

			<!--
				ЗІГРАТИ В ІНШУ ГРУ — і група лишається разом. Господар створює кімнату іншої гри
				(посилання несе код цієї, щоб нова могла про себе сказати), решта переходить за
				оголошеним кодом. Посилання, а не кнопки: це навігація, і «відкрити в новій вкладці»
				мусить працювати. Кімнату іншої гри — лише після записаного кінця: інакше господар
				пішов би з партії, яку ще не закрито.
			-->
			{#if cross.next}
				<p class="room__next-hint" data-testid="room-next-hint">
					{@html formatFont(t(cross.nextHint))}
				</p>
				<a href={cross.next} class="btn-primary" data-testid="room-next-link">
					{@html formatFont(t('room.goNext'))}
				</a>
			{:else if amHost && match.over}
				<a href={cross.create} class="btn-primary" data-testid="room-other-game-link">
					{@html formatFont(t(cross.createLabel))}
				</a>
			{/if}

			<!--
				«ГОЛОВНЕ МЕНЮ» ГОСПОДАРЯ ЗАКРИВАЄ КІМНАТУ: інші дізнаються, що партію скінчено, а не
				чекають ведучого, який пішов. Кнопка, а не посилання: це дія, і живе вона лише після
				записаного кінця — інакше закриття стерло б нагороду. Гість просто йде.
			-->
			{#if amHost}
				<button
					type="button"
					class="chip"
					onclick={() => onClose(cross.menu)}
					disabled={!match.over}
					data-testid="quiz-close-btn"
				>
					{@html formatFont(t('common.mainMenu'))}
				</button>
			{:else}
				<a
					href={cross.menu}
					class="chip"
					onclick={(e) => {
						if (onLeave) {
							e.preventDefault();
							onLeave(cross.menu);
						}
					}}
					data-testid="quiz-main-menu-link"
				>
					{@html formatFont(t('common.mainMenu'))}
				</a>
			{/if}
		{/snippet}
	</QuizReveal>
{:else}
	{#if phase === 'reveal'}
		<!--
			ТАБЛО МІЖ РАУНДАМИ — і смуга гравців зверху на цей час ЗНИКАЄ.

			Дві таблиці одночасно (смуга вгорі й панель посередині) показували б ті
			самі числа двічі, а очі тим часом шукали б, котра з них головна. Автор
			попросив рівно це: «панель по центру екрана на час табла, рядок зверху на
			цей час ховається».
		-->
		<QuizReveal
			{text}
			testId="quiz-reveal-panel"
			players={match.players}
			scores={match.scores}
			gains={match.roundGains}
			away={match.awayOthers.map((player) => player.uid)}
			rounds={outcomes}
			roundsTotal={match.programme.length}
			leftMs={match.revealLeftMs(clock)}
			limitMs={match.revealMs}
			{me}
			followed={match.step !== null}
		/>
	{:else}
		<!--
			ФАЗА ВИРІШУЄ, ЩО НА ЕКРАНІ, і рахунок під час раунду не показується.

			Це вимога автора й вона слушна: цифри поруч із питанням тягнуть увагу саме
			тоді, коли вона потрібна на питанні. Під час раунду видно лише склад
			гравців із позначкою «вже відповів».
		-->
		<!--
			КНОПКА ПАУЗИ — ТУТ, поруч зі смугою гравців, а не в дошці.
		
			Смуга — це все про кімнату: хто грає, хто відповів, кого немає. Пауза
			належить туди ж: вона про партію, а не про питання. У дошці вона стояла б
			поруч із відповідями й читалася б як одна з них.

			Поки пауза стоїть, кнопки немає: зняти її можна у вікні, яке її й показує.

			У раунді БЕЗ МЕЖІ кнопки немає теж. Пауза тут — зсув дедлайну, щоб ніхто не
			втрачав час, а дедлайну немає: раунд і так чекає кожного. Кнопка, яка
			нічого не спиняє, але накриває всім питання вікном, була б лише способом
			заважати.
		-->
		<div class="room__strip" transition:slide={{ duration: motionMs(300) }}>
			<QuizScores
				players={match.players}
				answered={match.answered}
				away={match.awayOthers.map((player) => player.uid)}
				{me}
			/>

			{#if wait.pausedBy === null && match.pace.round !== 'unlimited' && !match.iAmSpectator}
				<button
					type="button"
					class="room__pause text-panel"
					disabled={!wait.canPause}
					onclick={onPause}
					data-testid="quiz-pause-btn"
				>
					<Pause size={16} aria-hidden="true" />
					{@html formatFont(text('quiz.pause'))}
				</button>
			{/if}
		</div>
	{/if}

	<!--
		РАУНД І РОЗБІР ПІД ТАБЛОМ — ОДИН ЕКЗЕМПЛЯР (прохання автора 2026-09-28: «між раундами
		оновлений рахунок, а нижче пояснення відповідей минулого раунду»). `QuizRound` стоїть
		поза гілками фази, тож на табло переходить та сама дошка з відповіддю гравця, а не
		нова, яка про неї не знає.
	-->
	<QuizRound
		{text}
		{phase}
		step={match.step}
		leftMs={match.leftMs(clock)}
		limitLeftMs={match.limitLeftMs(clock)}
		limitMs={match.limitMs}
		answered={match.iAnswered}
		watching={match.iAmSpectator}
		{onanswer}
	/>
{/if}

<style>
	/* Смуга гравців і кнопка паузи — один рядок: обидві про кімнату. */
	/*
	 * Смуга — КОНТЕЙНЕР: вузька (телефон) — гравці одним рядком, лише прапор і аватарка
	 * (`QuizScores`, прохання автора 2026-09-29). Ширина тут і так уся (`width: 100%`), тож
	 * розкладки це не міняє.
	 */
	.room__strip {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: var(--space-xs);
		width: 100%;
		container-type: inline-size;
	}

	/*
	 * Кнопка ТИХА: пауза потрібна рідко, а гучна кнопка поруч із питанням тягла б
	 * увагу на себе саме тоді, коли вона потрібна на відповіді.
	 */
	/*
	 * Підкладка — глобальний `.text-panel`, а не прозоре тло: кнопка стоїть НЕ в
	 * панелі, а просто над фотографією теми, і текст на ній інакше читається
	 * залежно від того, що саме опинилося під ним. Це стежить `backdrop.test.ts`, і
	 * саме він і показав промах у першій редакції.
	 */
	.room__pause {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		/* 44px — власний стандарт сенсорної цілі (ACCESSIBILITY-v8 § 8). */
		min-height: 44px;
		padding: 0 var(--space-sm);
		border: 1px solid color-mix(in srgb, var(--color-text-on-panel), transparent 82%);
		color: var(--color-text-on-panel);
		font: inherit;
		font-size: var(--font-size-sm);
		cursor: pointer;
	}

	/*
	 * Витримка після своєї паузи видна саме так: кнопка на місці, але не приймає
	 * натиску. Прибрати її означало б, що людина шукає зникле, а не бачить «ще ні».
	 */
	.room__pause:disabled {
		opacity: 0.5;
		cursor: default;
	}

	/*
	 * ФІНАЛ — ВЕЛИКИЙ, у розмірі табла між раундами (прохання автора 2026-09-26),
	 * тож власної панелі тут більше немає: доти підсумок стояв вузькою карткою на
	 * 560px із дрібним шрифтом — і головний екран партії виходив найменшим. Рядок
	 * «на кого чекаємо» малює саме табло (`note`), під діями, всередині панелі.
	 */
	.chip {
		display: inline-flex;
		align-items: center;
		min-height: 44px;
		padding: 0 var(--space-md);
		border-radius: var(--radius-sm);
		background: var(--color-bg-card);
		color: inherit;
		font: inherit;
		text-decoration: none;
		cursor: pointer;
	}

	.room__next-hint {
		flex-basis: 100%;
		width: 100%;
		margin: 0;
		text-align: center;
		font-size: var(--font-size-sm);
		line-height: 1.35;
		color: var(--color-text);
	}

	/* Дії фіналу до запису кінця партії: на місці, але ще не приймають натиску. */
	.chip:disabled {
		opacity: 0.5;
		cursor: default;
	}
</style>
