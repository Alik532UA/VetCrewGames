import { uk, type LazyTranslationKey, type TranslationKey } from './translations/uk';
import { lazyText } from './lazyText.svelte';
import { settings } from '#lib/services/settings.svelte.ts';
import type { Language } from './routing';

/**
 * `Record<TranslationKey, string>` — це і є контракт повноти: словник, у якому
 * бракує ключа, не збереться. Українська тут еталон, бо саме з неї писалося
 * все інше.
 *
 * Ключі СПІВПАДАЮТЬ, а тексти ні — і перевіряти треба саме перше. Тому крім
 * цього типу є `src/i18n-completeness.test.ts`: тип бачить лише те, що зібрано
 * в об'єкт, а тест іде від оголошених мов до файлів на диску й ловить
 * протилежне — мову, обіцяну в `LANGUAGES`, у якої словника немає.
 *
 * Контракт повноти НЕ поширюється на ліниві ключі: їх у зібраному словнику немає
 * за побудовою — вони приїжджають окремим чанком (`i18n/reserve`). Паритет тих
 * ключів між мовами стереже `src/i18n-reserve.test.ts`, бо `check:i18n` звіряє
 * саме зібрані словники й після виносу їх більше не бачить.
 */
type Translations = Record<Exclude<TranslationKey, LazyTranslationKey>, string>;

const translations: Record<string, Translations> = {
	uk
};

const LOADERS: Record<Language, () => Promise<{ default: Translations }>> = {
	uk: () => import('./translations/uk').then((m) => ({ default: m.uk })),
	en: () => import('./translations/en').then((m) => ({ default: m.en })),
	'en-us': () => import('./translations/en-us').then((m) => ({ default: m.enUS })),
	de: () => import('./translations/de').then((m) => ({ default: m.de })),
	nl: () => import('./translations/nl').then((m) => ({ default: m.nl })),
	be: () => import('./translations/be').then((m) => ({ default: m.be })),
	pl: () => import('./translations/pl').then((m) => ({ default: m.pl })),
	cs: () => import('./translations/cs').then((m) => ({ default: m.cs })),
	sk: () => import('./translations/sk').then((m) => ({ default: m.sk })),
	bg: () => import('./translations/bg').then((m) => ({ default: m.bg })),
	hr: () => import('./translations/hr').then((m) => ({ default: m.hr })),
	sl: () => import('./translations/sl').then((m) => ({ default: m.sl })),
	mk: () => import('./translations/mk').then((m) => ({ default: m.mk })),
	es: () => import('./translations/es').then((m) => ({ default: m.es })),
	ca: () => import('./translations/ca').then((m) => ({ default: m.ca })),
	fr: () => import('./translations/fr').then((m) => ({ default: m.fr })),
	pt: () => import('./translations/pt').then((m) => ({ default: m.pt })),
	it: () => import('./translations/it').then((m) => ({ default: m.it })),
	ro: () => import('./translations/ro').then((m) => ({ default: m.ro })),
	sv: () => import('./translations/sv').then((m) => ({ default: m.sv })),
	no: () => import('./translations/no').then((m) => ({ default: m.no })),
	da: () => import('./translations/da').then((m) => ({ default: m.da })),
	is: () => import('./translations/is').then((m) => ({ default: m.is })),
	ga: () => import('./translations/ga').then((m) => ({ default: m.ga })),
	cy: () => import('./translations/cy').then((m) => ({ default: m.cy })),
	et: () => import('./translations/et').then((m) => ({ default: m.et })),
	lv: () => import('./translations/lv').then((m) => ({ default: m.lv })),
	lt: () => import('./translations/lt').then((m) => ({ default: m.lt })),
	fi: () => import('./translations/fi').then((m) => ({ default: m.fi })),
	el: () => import('./translations/el').then((m) => ({ default: m.el })),
	sq: () => import('./translations/sq').then((m) => ({ default: m.sq })),
	crh: () => import('./translations/crh').then((m) => ({ default: m.crh })),
	tr: () => import('./translations/tr').then((m) => ({ default: m.tr })),
	ka: () => import('./translations/ka').then((m) => ({ default: m.ka })),
	ja: () => import('./translations/ja').then((m) => ({ default: m.ja })),
	ko: () => import('./translations/ko').then((m) => ({ default: m.ko })),
	he: () => import('./translations/he').then((m) => ({ default: m.he })),
	mt: () => import('./translations/mt').then((m) => ({ default: m.mt })),
	chk: () => import('./translations/chk').then((m) => ({ default: m.chk })),
	pon: () => import('./translations/pon').then((m) => ({ default: m.pon })),
	kos: () => import('./translations/kos').then((m) => ({ default: m.kos })),
	yap: () => import('./translations/yap').then((m) => ({ default: m.yap }))
};

/** Довантажити словник для мови в пам'ять (якщо ще не завантажено). */
export async function ensureLocaleLoaded(locale: Language | string): Promise<void> {
	if (translations[locale]) return;
	const loader = LOADERS[locale as Language];
	if (loader) {
		const mod = await loader();
		translations[locale] = mod.default;
		lazyText.bump();
	}
}

/**
 * ДОДАТИ ДОВАНТАЖЕНІ РЯДКИ у той самий реєстр, з якого читає `t()`.
 *
 * Прийом інший, ніж у `i18n/quiz` та `i18n/account`, і причина названа в
 * `i18n/reserve/index.ts`: ті словники читають один-два екрани, і перекладач
 * туди приходить пропом. Заповідник читають двадцять чотири компоненти в пʼять
 * рівнів завглибшки — проп довелося б протягнути через кожен.
 *
 * Реєстр при цьому лишається звичайним обʼєктом, а сигнал «словник змінився»
 * живе окремою руною (`lazyText`): рун у цьому файлі бути не може, бо його
 * читають і юніт-тести під `environment: node`.
 */
export function addTranslations(locale: string, dict: Record<string, string>): void {
	const target = translations[locale] as Record<string, string> | undefined;
	if (!target) return;
	Object.assign(target, dict);
	lazyText.bump();
}

export const t = (key: TranslationKey): string => {
	/*
	 * Читання версії робить КОЖЕН виклик залежним від довантаження: без цього
	 * рядка компонент, намальований до приїзду чанку, лишився б із ключем на
	 * екрані назавжди — руна `settings.locale` міняється лише при зміні мови.
	 */
	void lazyText.version;
	const dict = translations[settings.locale] as Record<string, string> | undefined;
	return dict?.[key] ?? key;
};

/** For dynamic keys from data (e.g. animal names, facts) */
export const td = (key: string): string => {
	void lazyText.version;
	const dict = translations[settings.locale] as Record<string, string> | undefined;
	return dict?.[key] ?? key;
};

/*
 * Тут були `tp()` і `getPluralForm()` — власна арифметика плюралізації на
 * `n % 10` та `n % 100`. I18N-v8 § 4.2 забороняє її прямо (рівень HIGH):
 * ручні формули помиляються на 11–14 і на 111, а правильна відповідь уже є в
 * платформі — `Intl.PluralRules`.
 *
 * Обидві функції при цьому не викликалися ніде: жодного числа з множиною в
 * інтерфейсі немає, кількість раундів завжди «N / 10». Тобто це був
 * одночасно й анти-патерн, і мертвий код — а мертвий код читається як
 * зроблена робота (PROJECT-STRUCTURE-v8 § 4.3).
 *
 * Коли множина знадобиться, писати треба НЕ це:
 *   const rules = new Intl.PluralRules(settings.locale);
 *   rules.select(n);   // 'one' | 'few' | 'many' | 'other'
 */
/** П'ять знаків, які в розмітці щось означають, — і їхні сутності. */
const HTML_ESCAPES: Record<string, string> = {
	'&': '&amp;',
	'<': '&lt;',
	'>': '&gt;',
	'"': '&quot;',
	"'": '&#39;'
};

/**
 * ТЕКСТ ВІД ЛЮДИНИ — СПЕРШУ ЕКРАНОВАНИЙ, а тоді відформатований, як і словник.
 *
 * `formatFont` нічого не екранує: він бере рядок і вертає той самий рядок із
 * `span` навколо окремих літер. Для словника це правильно, а імʼя, яке людина
 * вписала сама, їхало через нього в `{@html}` як розмітка: `name` у таблиці
 * лідерів правило бази обмежує лише довжиною, тож туди лягало посилання чи
 * стиль на весь екран (аудит 2026-09-23). Скрипт не виконався б — CSP не пускає
 * інлайнових обробників, — але розмітка й підробка вигляду проходили.
 *
 * Порядок безпечний: заміни `formatFont` торкаються лише літер `і ї є ґ`, а в
 * сутностях (`&amp;`, `&lt;`) їх немає.
 */
export const formatUserText = (text: string): string =>
	formatFont(text.replace(/[&<>"']/g, (char) => HTML_ESCAPES[char] ?? char));

/**
 * Форматування шрифту.
 *
 * Раніше шрифт `inglobal` не містив українських літер 'і', 'ї', 'є', 'ґ', тому
 * тут діяла підміна 'і' на латинську 'i', а для 'ї', 'є', 'ґ' створювалися span з fallback-шрифтами.
 *
 * З переходом на шрифт `Shantell Sans`, який має рідну повну підтримку української кирилиці,
 * текст повертається як є. Функція збережена для зворотної сумісності з розміткою
 * `{@html formatFont(t('...'))}` без потреби масового переписування сотень компонентів.
 */
export const formatFont = (text: string): string => text;

/**
 * Чисельність популяції словами: «~33 млрд», «~1,2 млн».
 *
 * Живе тут, а не в сторінці гри, з двох причин. Перша: це форматування ЧИСЛА
 * під поточну мову — рівно те, чим займається i18n, і `toLocaleString` тут
 * отримує локаль явно (I18N-v8 § 4.3). Друга: результат іде в `{@html}`, а
 * інваріант у `src/security.test.ts` вимагає, щоб туди потрапляв лише
 * результат форматерів словника — page-локальна функція під це не підпадала
 * і робила перевірку слабшою.
 *
 * ДРОБОВА ЧАСТИНА — ТЕЖ МОВОЮ СТОРІНКИ (2026-09-28). Доти локаль отримувала лише
 * остання гілка, а в решті число ставало рядком JS — із крапкою: українська,
 * німецька й нідерландська сторінки показували «~1.6 млрд» і «~4.5 Tausend» там, де
 * пишуть кому. Округлення не змінилося: `toLocaleString` типово лишає до трьох
 * знаків після коми, а в даних гри їх не більше — це стереже
 * `formatPopulation.test.ts` на кожній тварині.
 */
export const formatPopulation = (value: number): string => {
	const locale = settings.locale;
	const amount = (units: number) => units.toLocaleString(locale);
	if (value >= 1_000_000_000_000)
		return formatFont(`~${amount(value / 1_000_000_000_000)} ${t('unit.trillion')}`);
	if (value >= 1_000_000_000)
		return formatFont(`~${amount(value / 1_000_000_000)} ${t('unit.billion')}`);
	if (value >= 1_000_000) return formatFont(`~${amount(value / 1_000_000)} ${t('unit.million')}`);
	if (value >= 1_000) return formatFont(`~${amount(value / 1_000)} ${t('unit.thousand')}`);
	return formatFont(`~${amount(value)}`);
};

export const formatPlain = (text: string): string => text;
