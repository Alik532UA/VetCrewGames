import { browser, dev } from '$app/env';
import { sessionStore } from '#lib/services/storage.ts';

export type LogLevel = 'info' | 'warn' | 'error';
export type LogCategory = 'app' | 'ui' | 'network' | 'game_engine' | 'i18n';

// Будь-який JSON-серіалізовний контекст для логів. `unknown` — щоб явно narrow перед використанням.
export type LogContext = Record<string, unknown>;

interface LogConfig {
	app: boolean;
	ui: boolean;
	network: boolean;
	game_engine: boolean;
	i18n: boolean;
}

export interface LogEntry {
	timestamp: string;
	level: LogLevel;
	category: LogCategory;
	message: string;
	data?: unknown;
}

const config: LogConfig = {
	app: true,
	ui: true,
	network: true,
	game_engine: true,
	i18n: true
};

/**
 * Поля, які редагуються перед записом (DEBUGGING-v8 § 1.4, SECURITY-v8 § 10).
 *
 * Редакція живе в самому логері, а не на місцях виклику: достатньо одного
 * забутого місця, щоб правило не працювало. Тут це не теорія на майбутнє —
 * звіт із кнопки збору логів копіюють і надсилають ТРЕТІЙ ОСОБІ, а глобальна
 * сітка безпеки в layout пише в лог `event.reason` і `event.filename` цілком,
 * тобто те, що прийшло ззовні й чого ніхто не переглядав.
 */
const REDACT_KEY = /^(password|token|authorization|cookie|email|phone|secret|apikey|api_key)$/i;
const REDACTED = '«приховано»';

/*
 * ЗА ЗНАЧЕННЯМ ТЕЖ, а не лише за назвою ключа.
 *
 * Ключ `email` редагувався, але пошта приходить і всередині тексту помилки:
 * `{ reason: String(error) }` від Firebase Auth несе адресу в повідомленні, і
 * назва ключа там `reason` (аудит 2026-09-23). Токен сесії (JWT) — з тієї самої
 * причини: він трапляється в тексті відмови, а не в полі `token`.
 */
const EMAIL = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}/gu;
const JWT = /\beyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]{8,}/g;

function scrubText(text: string): string {
	return text.replace(EMAIL, '«пошта»').replace(JWT, '«токен»');
}

export function scrubPII(value: unknown): unknown {
	return scrub(value);
}

function scrub(value: unknown, depth = 0): unknown {
	// Обмеження глибини — не оптимізація: об'єкт із циклічним посиланням інакше
	// зациклює логер, а логер не має права зламати те, що логується (§ 1.5).
	if (depth > 6) return '«глибше не читаємо»';
	if (Array.isArray(value)) return value.map((item) => scrub(item, depth + 1));
	if (value && typeof value === 'object') {
		return Object.fromEntries(
			Object.entries(value).map(([key, nested]) => [
				key,
				REDACT_KEY.test(key) ? REDACTED : scrub(nested, depth + 1)
			])
		);
	}
	return typeof value === 'string' ? scrubText(value) : value;
}

class LogService {
	private logs: LogEntry[] = [];
	private maxLogs = 1000;

	/**
	 * У дзеркало йде ХВІСТ буфера, а не всі 1000 записів (§ 1.5). Дзеркало
	 * потрібне рівно для того, щоб пережити перезавантаження сторінки, і
	 * складати туди всю історію означає щоразу серіалізувати мегабайт заради
	 * останніх кількох рядків — а потім упертися в квоту.
	 */
	private mirrorLimit = 100;
	public errorCount = $state(0);
	public appVersion = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'unknown';
	/**
	 * Чий це звіт — `uid` поточного входу; `null`, поки не входили. Пише його
	 * `net/firebase.ts`: значок сервісу про мережу не знає нічого (аудит 2026-09-25 —
	 * доти звіт не казав, чию кімнату й чий журнал шукати в базі).
	 */
	public sessionUid: string | null = null;

	constructor() {
		if (browser) {
			const savedLogs = sessionStore.get('logs');
			if (savedLogs) {
				try {
					this.logs = JSON.parse(savedLogs);
				} catch (e) {
					// Не викликаємо this.error() щоб уникнути рекурсії; логуємо напряму.
					console.warn('[logService] Failed to restore logs from sessionStorage', e);
				}
			}
		}
	}

	private persistLogs() {
		if (!browser) return;
		// Фасад сховища не кидає й повертає false при відмові — квота вичерпалася
		// або приватний режим. Втратити дзеркало прийнятно; втратити застосунок,
		// який щойно намагалися залогувати, — ні.
		sessionStore.set('logs', JSON.stringify(this.logs.slice(-this.mirrorLimit)));
	}

	private addLog(level: LogLevel, category: LogCategory, message: string, data?: unknown) {
		if (message.includes('ResizeObserver loop')) return;

		const entry: LogEntry = {
			timestamp: new Date().toISOString(),
			level,
			category,
			message: scrubText(message),
			data: data === undefined ? undefined : scrub(data)
		};

		this.logs.push(entry);
		if (this.logs.length > this.maxLogs) {
			this.logs.shift();
		}

		if (level === 'error') {
			this.errorCount++;
		}

		this.persistLogs();

		if (!config[category]) return;

		const formattedMessage = `[${entry.timestamp}] [${level.toUpperCase()}] [${category.toUpperCase()}] ${entry.message}`;

		/*
		 * У КОНСОЛЬ — ТЕ САМЕ ОЧИЩЕНЕ, що й у буфер. Доти туди йшли сирі `data`, тож
		 * редакція діяла лише на звіт, а консоль (і все, що її читає: розширення
		 * браузера, трекер помилок) бачила пароль і пошту як є.
		 */
		const shown = entry.data ?? '';
		if (level === 'error') {
			console.error(formattedMessage, shown);
		} else if (dev) {
			if (level === 'warn') {
				console.warn(formattedMessage, shown);
			} else {
				console.log(formattedMessage, shown);
			}
		}
	}

	info(category: LogCategory, message: string, data?: LogContext) {
		this.addLog('info', category, message, data);
	}

	warn(category: LogCategory, message: string, data?: LogContext) {
		this.addLog('warn', category, message, data);
	}

	error(category: LogCategory, message: string, data?: unknown) {
		this.addLog('error', category, message, data);
	}

	getLogs() {
		return this.logs;
	}

	getReport(): string {
		const inBrowser = typeof window !== 'undefined';
		const header = [
			'--- LOG REPORT ---',
			`DATE: ${new Date().toISOString()}`,
			`VERSION: ${this.appVersion}`,
			`URL: ${inBrowser ? window.location.href : 'SSR'}`,
			`DEVICE: ${inBrowser ? navigator.userAgent : 'SSR'}`,
			`ONLINE: ${inBrowser ? navigator.onLine : 'n/a'}`,
			`ERRORS: ${this.errorCount}`,
			'---'
		].join('\n');

		const body = this.logs
			.map(
				(l) =>
					`[${l.timestamp}] [${l.level.toUpperCase()}] [${l.category.toUpperCase()}] ${l.message}`
			)
			.join('\n');

		return `${header}\n--- RECENT LOGS ---\n${body}`;
	}

	clear() {
		this.logs = [];
		this.errorCount = 0;
		this.persistLogs();
	}
}

export const logService = new LogService();
