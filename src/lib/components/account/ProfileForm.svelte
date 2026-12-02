<script lang="ts">
	import { formatFont } from '#lib/i18n/index.ts';
	import CountryPicker from '#lib/components/ui/CountryPicker.svelte';

	/**
	 * ПРОФІЛЬ: те, що бачать інші. Два імені й прапор.
	 *
	 * ## Чому окремим компонентом
	 *
	 * Сторінка акаунта вийшла за межу розміру (410 при орієнтирі 400), а решта її
	 * панелей — приватність, таблиця лідерів, пароль і видалення — уже давно
	 * компоненти зі своїм префіксом класів. Профіль лишався єдиною панеллю
	 * всередині маршруту, тобто виносити було що й без межі.
	 *
	 * ## АВАТАР І «ВИЙТИ» ЗВІДСИ ПІШЛИ
	 *
	 * Аватар — у власну панель (`AvatarPanel`), бо він зберігається САМИМ вибором:
	 * натиск на плитку вже і є рішення, а кнопка після нього питає те саме вдруге.
	 * Тут лишилося те, що ПИШУТЬ і хочуть перечитати перед відправкою, — і рівно
	 * тому кнопка «Зберегти» тепер відповідає за все, що в панелі, а не за половину.
	 *
	 * «Вийти з акаунта» переїхало в панель «Пароль і видалення» — до решти дій над
	 * САМИМ акаунтом. Тут вона стояла під формою свого підпису, тобто пропонувала
	 * вийти тому, хто щойно правив імʼя.
	 *
	 * ## ДВА ІМЕНІ, НАЗВАНІ ЗА ФУНКЦІЄЮ
	 *
	 * Доти підписи були «Нікнейм» і «Псевдонім» — два слова, які обидва
	 * перекладаються як «нікнейм». Вони не розводили нічого: людина бачила два
	 * синоніми й гадала, котре з них для чого, а автор написав про це прямо
	 * («потрібно подумати як їх переназвати»). Тепер підпис каже, ЩО поле робить:
	 * «Імʼя в грі» — те, що бачать інші; «@нік для пошуку» — унікальна латиниця,
	 * за якою знаходять. Знак «@» показує рід поля ще до читання підказки.
	 */
	interface Props {
		/** Перекладач сторінки: рядки акаунта лежать у лінивому чанку. */
		text: (key: string) => string;
		name: string;
		handle: string;
		country: string;
		/** Чи можна зберігати — імʼя непорожнє, нік допустимий, мережа вільна. */
		canSave: boolean;
		/** Ключ причини, чому не збереглося. `null` — нічого не сталося. */
		problem: string | null;
		onsave: () => void;
	}

	let {
		text,
		name = $bindable(),
		handle = $bindable(),
		country = $bindable(),
		canSave,
		problem,
		onsave
	}: Props = $props();
</script>

<section class="profile text-panel">
	<h2 class="profile__title">{@html formatFont(text('account.profileTitle'))}</h2>

	<label class="profile__label" for="account-name">
		<span>{@html formatFont(text('account.gameName'))}</span>
	</label>
	<input
		id="account-name"
		class="profile__input"
		type="text"
		bind:value={name}
		maxlength="48"
		data-testid="account-name-input"
	/>
	<p class="profile__hint">{@html formatFont(text('account.gameNameHint'))}</p>

	<label class="profile__label" for="account-handle">
		<span>{@html formatFont(text('account.handle'))}</span>
	</label>
	<!--
		Нік зводиться до дозволених символів ОДРАЗУ, у значенні. `pattern` лише
		малює помилку, а мережа однаково отримала б те, що ввели, — і правило бази
		відкинуло б запис уже після натиску.
	-->
	<input
		id="account-handle"
		class="profile__input"
		type="text"
		value={handle}
		oninput={(event) =>
			(handle = event.currentTarget.value
				.toLowerCase()
				.replace(/[^a-z0-9_]/g, '')
				.slice(0, 20))}
		maxlength="20"
		autocapitalize="none"
		autocomplete="off"
		spellcheck="false"
		data-testid="account-handle-input"
	/>
	<p class="profile__hint">{@html formatFont(text('account.handleHint'))}</p>

	<CountryPicker bind:value={country} scope="account-country" />

	<button
		type="button"
		class="btn-primary profile__save"
		onclick={onsave}
		aria-disabled={!canSave}
		data-testid="account-save-btn"
	>
		{@html formatFont(text('account.save'))}
	</button>

	{#if problem}
		<p class="profile__error" role="alert" data-testid="account-profile-error-text">
			{@html formatFont(text(problem))}
		</p>
	{/if}
</section>

<style>
	/*
	 * Стилі перенесені зі сторінки БЕЗ ЗМІН значень: вигляд не мусить поїхати від
	 * того, що розмітку витягли в компонент. Змінилися лише назви класів — на
	 * власний префікс, як у решти панелей акаунта (`privacy__`, `security__`).
	 */
	/*
	 * Міри — з `--account-*`, оголошених на сторінці: панелей тут вісім, і
	 * однакові числа у восьми файлах розійшлися б на першій же правці.
	 */
	.profile {
		display: flex;
		flex-direction: column;
		gap: var(--account-gap);
		width: 100%;
		border-radius: var(--account-card-radius);
		padding: var(--account-pad);
	}

	.profile__title {
		margin: 0 0 var(--space-xs);
		font-size: var(--font-size-md);
	}

	/* Підпис ближче до свого поля, ніж до сусіднього блоку: інакше пари не видно. */
	.profile__label {
		margin-top: var(--space-xs);
		font-size: var(--font-size-sm);
		color: var(--color-text-on-panel);
	}

	/*
	 * Підказки — КЕГЛЕМ, а не прозорістю: `opacity` на тексті цієї панелі опускає
	 * пару під 4.5:1, і жодне значення прозорості її не рятує. Те саме міркування
	 * записане в `RoomList` і `online/SearchWindow`.
	 */
	.profile__hint {
		margin: 0;
		font-size: var(--font-size-xs);
		color: var(--color-text-on-panel);
	}

	/*
	 * Помилка — АКЦЕНТОМ, а не власним червоним.
	 *
	 * Свого токена для помилки в проєкті немає, і вигадувати колір тут означало б
	 * завести пару, якої гейт контрасту не бачив, — у чотирьох темах одразу. Акцент
	 * у кожній темі вже підібраний під текст на панелі, а те, що це саме помилка,
	 * каже `role="alert"` і сам текст.
	 */
	.profile__error {
		margin: 0;
		font-size: var(--font-size-sm);
		color: var(--color-accent);
		font-weight: var(--font-weight-bold);
	}

	.profile__input {
		min-height: var(--account-control);
		padding: 0 var(--account-pad);
		border: 1px solid var(--account-line, var(--color-border));
		border-radius: var(--account-field-radius);
		background: var(--color-bg-card);
		color: var(--color-text);
		font: inherit;
		transition: border-color var(--transition-fast);
	}

	/* Фокус — рамкою акценту: тінь на скляній панелі дає брудний ореол. */
	.profile__input:focus {
		border-color: var(--color-accent);
	}

	/*
	 * «ЗБЕРЕГТИ» — ТІЄЇ САМОЇ МІРИ, ЩО ПОЛЯ.
	 *
	 * Глобальний `.btn-primary` тут не годиться як є: у нього `max-width: 320px` і
	 * кегль `--font-size-lg`, тобто в панелі він виходив вужчим за поля й вищим за
	 * них (заміряно: 59px проти 48). Кнопка, яка не збігається з полями ні
	 * шириною, ні висотою, читається як випадковий додаток, а не як дія над цією
	 * формою — те саме міркування вже записане у формі входу.
	 *
	 * Колір, тінь і поведінка на натиску лишаються глобальні: перевизначаються
	 * рівно міри.
	 */
	.profile__save {
		max-width: none;
		min-height: var(--account-control);
		padding: 0 var(--account-pad);
		border-radius: var(--account-field-radius);
		font-size: var(--font-size-md);
	}
</style>
