// @vitest-environment node
// Перевірка лише читає файли — DOM їй не потрібен.
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * «Звірені факти» з PROJECT-CONTEXT.md проти самого коду.
 *
 * **Навіщо.** Алгоритм застосування пакета (README v8, крок 2) велить читати
 * `PROJECT-CONTEXT.md` ДРУГИМ кроком — саме звідти агент дізнається профіль,
 * префікс сховища й перелік застосовних файлів. Тобто це вхідні дані для всієї
 * решти роботи, і при цьому єдиний шар проєкту, якого не бачить жоден гейт:
 * `svelte-check` документів не читає, `eslint` теж, а зібраний `build/` про них
 * не знає.
 *
 * Наслідок був виміряний, а не уявний. Аудит 2026-08-18 знайшов шість
 * розбіжностей, і три з них міняли ЗАСТОСОВНІСТЬ файлів пакета: документ казав,
 * що мов дві (їх чотири) і що полів вводу немає (їх шість, і на цьому два файли
 * пакета випадали з розгляду). Помилки такого сорту не проявляються ніяк — вони
 * просто роблять наступний висновок неправильним.
 *
 * **Чому саме таблиця з маркерами, а не розбір усього тексту.** Проза
 * змінюється щокоміту, і перевірка, що чіпляється за формулювання, червоніє від
 * переписаного речення. Тому звіряються лише рядки між `FACTS:BEGIN` і
 * `FACTS:END`: короткий перелік фактів, у кожного — свій резолвер нижче.
 *
 * Список звіряється в ОБИДВА боки. Рядок без резолвера — це факт, який ніхто не
 * перевіряє; резолвер без рядка — це перевірка, яку зняли видаленням рядка з
 * документа. Обидва стани мовчазні, тому обидва падають.
 */

const DOC = 'PROJECT-CONTEXT.md';
const IGNORED_DIRS = new Set(['node_modules', '.svelte-kit', 'build', 'dist']);

function walk(dir: string, out: string[] = []): string[] {
	for (const entry of readdirSync(dir)) {
		if (IGNORED_DIRS.has(entry)) continue;
		const full = join(dir, entry);
		if (statSync(full).isDirectory()) walk(full, out);
		else out.push(full.replace(/\\/g, '/'));
	}
	return out;
}

const read = (file: string) => readFileSync(file, 'utf8');

/**
 * Значення факту, обчислене з ДЖЕРЕЛА ІСТИНИ — тієї самої, що названа в
 * останній колонці таблиці.
 *
 * Кожен резолвер спершу переконується, що знайшов те, що шукав: джерело могли
 * перейменувати, і тоді «не знайшов» мусить бути падінням, а не порожнім
 * рядком, який випадково збігся з порожнім очікуванням.
 */
const RESOLVERS: Record<string, () => string> = {
	/** Мови, які сайт СПРАВДІ віддає. Найдорожчий рядок: він визначає обсяг I18N. */
	languages() {
		const source = read('src/lib/i18n/supportedLanguages.ts');
		const list = source.match(/export const LANGUAGES: readonly Language\[\] = \[([^\]]*)\]/)?.[1];
		expect(list, 'у routing.ts не знайдено LANGUAGES — джерело перейменували').toBeTruthy();
		return [...(list as string).matchAll(/'([a-z0-9-]+)'/g)].map((m) => m[1]).join(', ');
	},

	/** Префікс сховища. Origin спільний із шістьма застосунками — ціна помилки чужі дані. */
	'storage-prefix'() {
		const prefix = read('src/lib/services/storagePrefix.ts').match(
			/export const PROJECT_PREFIX = '([^']+)'/
		)?.[1];
		expect(prefix, 'у storagePrefix.ts не знайдено PROJECT_PREFIX — джерело перейменували').toBeTruthy();
		return prefix as string;
	},

	/** Порти емулятора: саме вони згадані в «Локальних пастках» як не-типові. */
	'emulator-ports'() {
		const config = JSON.parse(read('firebase.json')) as {
			emulators?: Record<string, { port?: number }>;
		};
		const ports = config.emulators;
		expect(ports, 'у firebase.json немає блоку emulators').toBeTruthy();
		return `database ${ports?.database?.port}, auth ${ports?.auth?.port}, ui ${ports?.ui?.port}, hub ${ports?.hub?.port}, logging ${ports?.logging?.port}`;
	},

	/** Адаптер визначає профіль (static / server), а з ним — половину пакета. */
	adapter() {
		const from = read('vite.config.ts').match(/import adapter from '([^']+)'/)?.[1];
		expect(from, 'у vite.config.ts не знайдено імпорт адаптера').toBeTruthy();
		return from as string;
	},

	/**
	 * Файли, яким § 7 (розмір) вибачений явним списком.
	 *
	 * Рядок про це протермінувався ДВІЧІ поспіль, і обидва рази однаково: борг
	 * закривали, а перелік у документі лишався старим. Спершу там стояло «три
	 * перевищення» з `GameHeader.svelte`, який уже вклався в межу; потім «два»
	 * з `game-population/+page.svelte` і `game-mythbusters/+page.svelte`, хоча
	 * обидва маршрути зі списку вийшли — логіка переїхала в контролери, а
	 * розкладка «Кого більше?» у `PopulationBoard.svelte`.
	 *
	 * Числа лишаються в самому `OVERSIZED_ALLOWLIST`: там їх стереже трійка
	 * перевірок «нових перевищень немає / список тільки скорочується / у списку
	 * немає тих, хто вже вклався». Гейта не мав саме ПЕРЕЛІК у документі — а
	 * читають спершу його, бо він каже, скільки боргу лишилося.
	 *
	 * Ключі витягуються з тексту тесту, а не імпортом: константа там локальна, і
	 * експортувати її заради перевірки означало б міняти форму гейта під
	 * перевірку. Коментарі знімаються про запас: усередині списку вони називають
	 * файли, яких у ньому саме НЕМАЄ, — сьогодні у зворотних лапках, тож збігу не
	 * було б і без цього кроку (заміряно: сирий блок і очищений дають той самий
	 * один ключ). Перші ж прямі лапки в коментарі зробили б різницю мовчки.
	 */
	'oversized-files'() {
		const source = read('src/structure.test.ts');
		const block = source.match(
			/const OVERSIZED_ALLOWLIST: Record<string, number> = \{([\s\S]*?)\n\};/
		)?.[1];
		expect(block, 'у structure.test.ts не знайдено OVERSIZED_ALLOWLIST').toBeDefined();
		const clean = (block as string).replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/^\s*\/\/.*$/gm, ' ');
		const files = [...clean.matchAll(/'([^']+)'\s*:/g)].map((m) => m[1]).sort();
		return files.length === 0 ? 'немає' : files.join(', ');
	},

	/**
	 * Що САМЕ перевіряє Playwright.
	 *
	 * Тут стояло — у трьох місцях двох файлів одразу — «у `tests/` лежить лише
	 * `a11y.spec.ts`», «Playwright, рівно для axe», «сценарних E2E тут як не
	 * було, так і немає». Правдою це було чотири дні: зараз у `tests/` девʼять
	 * `*.spec.ts`, і серед них цілком сценарні (меню країн, підпис картки,
	 * чек-лист приймання форми входу).
	 *
	 * Чому рядок вартий гейта, а не просто правки. З «сценарних E2E немає»
	 * випливає протилежний висновок про роботу: «додати перевірку сюди — це
	 * завести новий клас тестів», хоча насправді це дописати файл у наявний
	 * прогін. Рівно на цій підставі перевірку й відкладають.
	 *
	 * Береться перелік імен, а не число: число росте й від перейменування, а
	 * імена кажуть, ЩО покрито. `identity.setup.ts` сюди не входить — це не
	 * перевірка застосунку, а проєкт `setup`, який звіряє, що на порті саме цей
	 * сайт; його стереже `src/test-runners.test.ts`.
	 */
	'e2e-specs'() {
		const specs = readdirSync('tests')
			.filter((f) => f.endsWith('.spec.ts'))
			.map((f) => f.replace(/\.spec\.ts$/, ''))
			.sort();
		expect(specs.length, 'у tests/ немає жодного .spec.ts — перевірка осліпла').toBeGreaterThan(0);
		return specs.join(', ');
	},

	/**
	 * Чи описана пара тем через `light-dark()`.
	 *
	 * Рядок «не застосовується» у «Прийнятих рішеннях» пережив власне скасування
	 * на два тижні: 2026-08-16 функцію справді відкинули («знає рівно дві схеми,
	 * а тем тут чотири»), 2026-08-23 пару `dark`/`light-green` перевели на неї
	 * цілком — і той самий файл почав казати обидві речі одразу. Клас той самий,
	 * що з «немає входу» й «немає полів вводу»: причина відмови старіє раніше,
	 * ніж її перечитають, а наступний висновок роблять уже з неї.
	 *
	 * Ціна тут не косметична. З «не застосовується» випливає, що правила
	 * `UIUX-LIGHT-DARK-*` (UI-UX-v8 § 1.5.1.1–1.5.1.3, HIGH) цього проєкту не
	 * стосуються — зокрема те, через яке неколірний аргумент мовчки прибрав тіні
	 * в трьох сусідніх проєктах.
	 *
	 * Коментарі знімаються перед пошуком: теми описують механізм `light-dark()`
	 * прозою, разом із поламаними формами, яких у коді саме НЕМАЄ.
	 */
	'light-dark'() {
		const themes = walk('src/lib/styles/themes').filter((f) => f.endsWith('.css'));
		expect(themes.length, 'тем не знайдено — перевірка осліпла').toBeGreaterThan(0);
		const used = themes.some((file) =>
			/light-dark\(/.test(read(file).replace(/\/\*[\s\S]*?\*\//g, ' '))
		);
		return used ? 'застосовується' : 'не застосовується';
	},

	/**
	 * Поля, за якими база читає НЕ за ключем.
	 *
	 * Рядок протермінувався мовчки, і саме так, як протерміновуються всі рядки
	 * цього файлу: документ казав «індекси не потрібні, проєкт читає виключно за
	 * ключем», а `orderByChild('at')` і `orderByChild('score')` уже приїхали
	 * разом із переліком кімнат і таблицею лідерів. Помилка нешкідлива рівно
	 * доти, доки хтось не зробить із неї висновок — наприклад, «індексів тут
	 * немає, отже § 7.4 незастосовний».
	 *
	 * Що `.indexOn` СТОЇТЬ на своїй гілці — окреме твердження, і його тримає
	 * `src/cloud-database.test.ts`. Тут звіряється лише перелік.
	 */
	'rtdb-indexes'() {
		const fields = new Set<string>();
		for (const file of walk('src/lib/net').filter((f) => f.endsWith('.ts'))) {
			/*
			 * Коментарі знімаються ПЕРЕД пошуком. Перша редакція цього не робила й
			 * знайшла третє поле — `info/hostUid` із докблока `ownRooms.ts`, де воно
			 * згадане як приклад запиту, якого тут САМЕ НЕМАЄ. Пошук по сирому тексту
			 * приписав би базі індекс, якого вона не має й не потребує.
			 */
			const code = read(file)
				.replace(/\/\*[\s\S]*?\*\//g, ' ')
				.replace(/(^|[^:])\/\/.*/g, '$1 ');
			for (const match of code.matchAll(/orderByChild\(\s*'([^']+)'/g)) fields.add(match[1]);
		}
		return [...fields].sort().join(', ');
	},

	/**
	 * Чи є в застосунку поля вводу.
	 *
	 * Рядок виглядає дрібницею, і саме він протермінувався: на «полів вводу тут
	 * немає» трималося рішення не застосовувати FORM-INPUTS та INPUT-TOOLS.
	 * `type="hidden"` не рахується — це не поле, яке хтось заповнює.
	 */
	'text-inputs'() {
		const components = walk('src').filter((f) => f.endsWith('.svelte'));
		expect(components.length, 'компонентів не знайдено — перевірка осліпла').toBeGreaterThan(0);
		const found = components.some((file) => {
			const markup = read(file);
			if (/<textarea\b/.test(markup)) return true;
			return [...markup.matchAll(/<input\b[\s\S]*?\/?>/g)].some(
				(m) => !/type\s*=\s*["']hidden["']/.test(m[0])
			);
		});
		return found ? 'є' : 'немає';
	},

	/**
	 * Чи є в застосунку поля ПАРОЛЯ.
	 *
	 * Окремий рядок, а не уточнення до `text-inputs`, бо від нього залежить інша
	 * половина `FORM-INPUTS`: § 2 (показати/приховати), § 6 (CapsLock і чужа
	 * розкладка) і § 3.1 (полю пароля не дають «скопіювати»). Рядок «полів вводу
	 * немає» свого часу знімав ВЕСЬ файл; коли поля з'явилися, знявся весь файл
	 * — а розділ поруч далі стверджував, що паролів тут немає, і на цій підставі
	 * три параграфи лишалися «незастосовними» при готовому `PasswordInput`.
	 *
	 * Джерело істини — `autocomplete`, а не `type="password"`: тип у цьому
	 * компоненті виражений виразом (`type={shown ? 'text' : 'password'}`), тобто
	 * пошук по `type="password"` не знайшов би НІЧОГО саме тому, що показ пароля
	 * реалізовано. `autocomplete` натомість стоїть на кожному справжньому полі
	 * (цього окремо вимагає AUTH-FORM § 4) і в жодному іншому місці змісту не має.
	 */
	'password-fields'() {
		const components = walk('src').filter((f) => f.endsWith('.svelte'));
		expect(components.length, 'компонентів не знайдено — перевірка осліпла').toBeGreaterThan(0);
		const found = components.some((file) =>
			/autocomplete\s*=\s*"(?:current|new)-password"/.test(read(file))
		);
		return found ? 'є' : 'немає';
	},

	/**
	 * Чи заповнюють тут поля з буфера обміну.
	 *
	 * Від цього рядка залежить застосовність `INPUT-TOOLS` цілком. Тут стояло
	 * «жодне поле не заповнюють із буфера» — у файлі, який тим часом уже мав
	 * `ui/InputTools.svelte` із трьома кнопками й два поля форми входу (тепер хабу), що ним
	 * користуються.
	 *
	 * Береться ВЖИВАННЯ, а не наявність файлу: компонент, який ніхто не малює,
	 * саме й означав би «кнопок у полях немає». Власний файл із перебору
	 * прибраний — інакше перевірка знаходила б сама себе.
	 */
	'clipboard-tools'() {
		const components = walk('src').filter(
			(f) => f.endsWith('.svelte') && !f.endsWith('ui/InputTools.svelte')
		);
		const used = components.some((file) => /<InputTools\b/.test(read(file)));
		return used ? 'є' : 'немає';
	}
};

/** Рядки таблиці між маркерами: `| id | значення | джерело |`. */
function factsFromDoc(): Map<string, string> {
	const doc = read(DOC);
	const block = doc.match(/<!--\s*FACTS:BEGIN[\s\S]*?-->([\s\S]*?)<!--\s*FACTS:END\s*-->/)?.[1];
	expect(block, `у ${DOC} немає блоку між FACTS:BEGIN і FACTS:END`).toBeTruthy();

	const facts = new Map<string, string>();
	for (const line of (block as string).split('\n')) {
		// Роздільник заголовка (`| --- | --- |`) і сам заголовок пропускаються.
		const cells = line.split('|').slice(1, -1);
		if (cells.length < 3 || /^[\s-]+$/.test(cells[0])) continue;
		const id = cells[0].trim().replace(/^`|`$/g, '');
		const value = cells[1].trim().replace(/^`|`$/g, '');
		if (id === 'ID') continue;
		facts.set(id, value);
	}
	return facts;
}

describe(`звірені факти PROJECT-CONTEXT.md`, () => {
	const facts = factsFromDoc();

	it('перевірка жива: таблицю фактів знайдено', () => {
		expect(facts.size, 'блок є, а рядків у ньому немає — таблиця розʼїхалася').toBeGreaterThan(0);
	});

	it('кожен рядок таблиці має резолвер, і навпаки', () => {
		// Обидва боки навмисно. Рядок без резолвера — факт, якого ніхто не
		// перевіряє; резолвер без рядка — гейт, знятий видаленням рядка з
		// документа. Одностороння перевірка ловила б лише перше.
		const unchecked = [...facts.keys()].filter((id) => !(id in RESOLVERS));
		const orphaned = Object.keys(RESOLVERS).filter((id) => !facts.has(id));
		expect(
			{ unchecked, orphaned },
			'рядок без резолвера ніхто не перевіряє; резолвер без рядка — це знятий гейт'
		).toEqual({ unchecked: [], orphaned: [] });
	});

	it.each([...facts.keys()].filter((id) => id in RESOLVERS))(
		'%s: документ каже те саме, що й код',
		(id) => {
			expect(
				RESOLVERS[id](),
				`PROJECT-CONTEXT.md каже «${facts.get(id)}» — код каже інше. Правити документ, а не тест.`
			).toBe(facts.get(id));
		}
	);
});
