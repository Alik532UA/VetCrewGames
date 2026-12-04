<script lang="ts">
	import {
		Apple,
		Banana,
		Bird,
		Bug,
		Carrot,
		Cat,
		Cherry,
		Dog,
		Fish,
		Grape,
		Panda,
		Rabbit,
		Rat,
		Shrimp,
		Snail,
		Squirrel,
		Turtle,
		User,
		Worm
	} from '@lucide/svelte';
	import { hasAvatar, parseAvatar, type AvatarIcon } from '#lib/config/avatars.ts';
	import DynamicIcon from './DynamicIcon.svelte';

	/**
	 * АВАТАР ГРАВЦЯ — плитка зі значком на кольоровому тлі.
	 *
	 * ## Що це і чого це НЕ заміняє
	 *
	 * Підпис поруч з імʼям, як і прапор, — і саме тому прапор лишається на місці:
	 * він каже КРАЇНУ (факт, якого в тексті немає), а аватар не каже нічого, крім
	 * «це той самий, кого я бачив у лобі». Дві різні речі в одному рядку.
	 *
	 * ## Чому `aria-hidden`, а не назва значка для читалки
	 *
	 * Це рішення, і воно протилежне тому, що зроблено у `Flag`. Прапор несе
	 * інформацію, якої немає в тексті, тож його `alt` — назва країни. Аватар же
	 * стоїть РЯДОМ З ІМЕНЕМ і не додає до нього нічого: «синій кіт, Дивний
	 * Птахоніс» лише подвоїло б рядок у читалці. Отже це оздоба в точному сенсі
	 * WCAG, і правильна відповідь — не озвучувати.
	 *
	 * У ВИБОРІ аватара — навпаки: там значок і є вся інформація, і кожна кнопка
	 * там має підпис (`AvatarPicker.svelte`).
	 *
	 * ## Мапа значків живе ТУТ, а не в конфізі
	 *
	 * `config/avatars.ts` лишається чистим від імпортів `lucide-svelte`: інакше
	 * кожен, хто читає звідти саму лише межу довжини (а це й `net`, і правила
	 * гейта), тягнув би в бандл вісімнадцять модулів зі значками.
	 *
	 * ## Нейтральна плитка — не з палітри
	 *
	 * Там, де плитка мусить стояти завжди (`showDefault`: вікно «Чекаємо», вибір), а
	 * аватарки немає, стоїть силует на сірому. Силуету в палітрі більше немає (рішення
	 * автора 2026-09-27, 12-A), тож із чиєюсь аватаркою його не сплутати.
	 *
	 * ## Значок — через `DynamicIcon`, а не `<Icon />`
	 *
	 * Аватарка береться зі сховища, а пререндер малює силует. Прямий `<Icon />` гідрувався
	 * поверх вузлів силуету: у пташці замість тулуба стояла його голова — коло з чужим `d`
	 * (2026-09-27, `pairs-avatar-toggle-btn`). `DynamicIcon` після гідрації малює з нуля.
	 */
	interface Props {
		/** Рядок `значок:колір`. Невідоме чи порожнє — типовий аватар. */
		avatar: string | null | undefined;
		/**
		 * Сторона плитки в пікселях. Значок займає дві третини.
		 *
		 * Той, хто малює плитку всередині блоку, що росте з екраном, перебиває її змінною
		 * `--avatar-box` на предку (`calc(var(--fill-u) * N)`): пропом цього не зробити, бо
		 * число в пропі не знає про екран.
		 */
		size?: number;
		/**
		 * Малювати плитку й тоді, коли аватарки немає, — нейтральним силуетом. Типово — ні,
		 * і це головне правило цього компонента.
		 *
		 * Причина в тому, що плитка робить у рядку імені: вона каже «це той самий, кого я
		 * бачив у лобі». Силует цього не каже — він стоїть однаковий у кожного, в кого
		 * аватарки немає (запис старшої збірки), і лише розсуває прапор та імʼя.
		 *
		 * Вмикають це ті, де плитка мусить стояти завжди: вибір аватара (`AvatarPicker`,
		 * `AvatarChooser`) і вікно «Чекаємо» (`QuizAway`).
		 *
		 * Типове значення саме `false`, а не `true`: місць-списків девʼять, а вибір
		 * один, і забути прапорець у десятому списку — це та сама помилка, яку автор
		 * уже ловив у прозорості зниклого гравця («фарбувала лише перший і третій»).
		 */
		showDefault?: boolean;
	}

	let { avatar, size = 22, showDefault = false }: Props = $props();

	const ICONS: Record<AvatarIcon, typeof User> = {
		cat: Cat,
		dog: Dog,
		rabbit: Rabbit,
		bird: Bird,
		fish: Fish,
		snail: Snail,
		turtle: Turtle,
		bug: Bug,
		squirrel: Squirrel,
		rat: Rat,
		panda: Panda,
		worm: Worm,
		shrimp: Shrimp,
		carrot: Carrot,
		banana: Banana,
		cherry: Cherry,
		apple: Apple,
		grape: Grape
	};

	/** Аватарки немає: у вибір і «Чекаємо» — нейтральний силует, не з палітри. */
	const empty = $derived(!hasAvatar(avatar));
	const look = $derived(parseAvatar(avatar));
	const Icon = $derived(empty ? User : ICONS[look.icon]);
	const tone = $derived(empty ? 'none' : look.color);
	/*
	 * Значок — дві третини плитки, щоб навколо лишалося поле: значок урівень із краєм
	 * читається як обрізаний. `lucide-svelte` пише розмір числом в атрибутах; CSS нижче
	 * перебиває їх тією самою часткою від `--avatar-box`, коли плитку збільшив предок.
	 */
	const glyph = $derived(Math.round(size * 0.66));

	/** Чи є що показувати: аватарка — або місце, де плитка мусить стояти завжди. */
	const visible = $derived(showDefault || !empty);
</script>

{#if visible}
	<span class="avatar avatar--{tone}" style:--avatar-size="{size}px" aria-hidden="true">
		<DynamicIcon icon={Icon} size={glyph} strokeWidth={2.25} />
	</span>
{/if}

<style>
	/*
	 * Тонка рамка ОБОВʼЯЗКОВА, і не для краси — те саме міркування, що у `Flag`.
	 *
	 * Плитка лежить на панелі, чий колір міняється разом із темою, і темний
	 * `slate` на темній панелі зливався б із нею. Рамка з кольору тексту в 78%
	 * прозорості дає межу в усіх чотирьох темах, не сперечаючись із жодним
	 * кольором самої плитки.
	 */
	.avatar {
		width: var(--avatar-box, var(--avatar-size));
		height: var(--avatar-box, var(--avatar-size));
		display: inline-flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
		border-radius: var(--radius-sm);
		border: 1px solid color-mix(in srgb, var(--color-text), transparent 78%);
		color: var(--color-avatar-ink);
		vertical-align: text-bottom;
	}

	.avatar > :global(svg) {
		width: calc(var(--avatar-box, var(--avatar-size)) * 0.66);
		height: calc(var(--avatar-box, var(--avatar-size)) * 0.66);
	}

	.avatar--red {
		background: var(--color-avatar-red);
		color: var(--color-avatar-ink);
	}

	.avatar--orange {
		background: var(--color-avatar-orange);
		color: var(--color-avatar-ink);
	}

	.avatar--brown {
		background: var(--color-avatar-brown);
		color: var(--color-avatar-ink);
	}

	.avatar--olive {
		background: var(--color-avatar-olive);
		color: var(--color-avatar-ink);
	}

	.avatar--green {
		background: var(--color-avatar-green);
		color: var(--color-avatar-ink);
	}

	.avatar--teal {
		background: var(--color-avatar-teal);
		color: var(--color-avatar-ink);
	}

	.avatar--blue {
		background: var(--color-avatar-blue);
		color: var(--color-avatar-ink);
	}

	.avatar--navy {
		background: var(--color-avatar-navy);
		color: var(--color-avatar-ink);
	}

	.avatar--violet {
		background: var(--color-avatar-violet);
		color: var(--color-avatar-ink);
	}

	.avatar--magenta {
		background: var(--color-avatar-magenta);
		color: var(--color-avatar-ink);
	}

	.avatar--pink {
		background: var(--color-avatar-pink);
		color: var(--color-avatar-ink);
	}

	.avatar--slate {
		background: var(--color-avatar-slate);
		color: var(--color-avatar-ink);
	}

	/* Силует без аватарки — на сірому, як і був: із палітри його тепер не вибрати. */
	.avatar--none {
		background: var(--color-avatar-slate);
		color: var(--color-avatar-ink);
	}
</style>
