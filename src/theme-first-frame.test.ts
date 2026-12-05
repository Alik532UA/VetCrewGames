// @vitest-environment node
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { themeFirstFrame } from '#lib/config/themes.ts';

const APP_HTML = 'src/app.html';
const PREFIX = 'vetcrewgames-dev_';
const SCROLLBAR_KEY = `${PREFIX}scrollbarMode`;
const html = readFileSync(APP_HTML, 'utf8');
const firstFrame = /<script>([\s\S]*?)<\/script>/.exec(html)?.[1] ?? '';
const themeMetadata = themeFirstFrame(PREFIX);

function runFirstFrame(savedTheme: string | null, prefersDark: boolean, scrollbarMode = 'custom') {
	const attributes = new Map<string, string>();
	const classes = new Set<string>();
	const reads: string[] = [];
	const colorScheme = {
		setAttribute: (_name: string, value: string) => attributes.set('color-scheme', value)
	};
	const themeMeta = { getAttribute: () => themeMetadata };
	const scrollbarMeta = { getAttribute: () => SCROLLBAR_KEY };
	const document = {
		documentElement: {
			setAttribute: (name: string, value: string) => attributes.set(name, value),
			classList: { add: (value: string) => classes.add(value) }
		},
		querySelector: (selector: string) => {
			if (selector === 'meta[name="theme-first-frame"]') return themeMeta;
			if (selector === 'meta[name="scrollbar-first-frame"]') return scrollbarMeta;
			if (selector === 'meta[name="color-scheme"]') return colorScheme;
			return null;
		},
		fullscreenEnabled: false
	};
	const window = {
		matchMedia: (query: string) => ({
			matches:
				query === '(prefers-color-scheme: dark)'
					? prefersDark
					: query === '(hover: hover) and (pointer: fine)'
		}),
		addEventListener: () => {}
	};
	const localStorage = {
		getItem: (key: string) => {
			reads.push(key);
			if (key === JSON.parse(themeMetadata).key) return savedTheme;
			if (key === SCROLLBAR_KEY) return scrollbarMode;
			return null;
		}
	};

	runInNewContext(firstFrame, { document, window, navigator: {}, localStorage });
	return { attributes, classes, reads };
}

describe('theme and scrollbar first-frame metadata', () => {
	it('reads complete environment-specific keys and does not construct keys in app.html', () => {
		expect(JSON.parse(themeMetadata).key).toBe('vetcrewgames-dev_theme');
		expect(firstFrame).toContain('meta[name="theme-first-frame"]');
		expect(firstFrame).toContain('meta[name="scrollbar-first-frame"]');
		expect(firstFrame).not.toContain('storage-prefix');
		expect(firstFrame).not.toContain('PREFIX +');
	});

	it('applies stored themes and the legacy light alias with their color scheme', () => {
		const dark = runFirstFrame('dark', false);
		expect(dark.attributes.get('data-theme')).toBe('dark');
		expect(dark.attributes.get('color-scheme')).toBe('dark');

		const legacyLight = runFirstFrame('light', true);
		expect(legacyLight.attributes.get('data-theme')).toBe('light-green');
		expect(legacyLight.attributes.get('color-scheme')).toBe('only light');
	});

	it('falls back to the system theme for missing or invalid values', () => {
		expect(runFirstFrame(null, true).attributes.get('data-theme')).toBe('dark');
		expect(runFirstFrame('not-a-theme', false).attributes.get('data-theme')).toBe('light-green');
	});

	it('reads the complete scrollbar key and respects its standard-mode setting', () => {
		const custom = runFirstFrame('dark', false, 'custom');
		expect(custom.reads).toEqual([`${PREFIX}theme`, SCROLLBAR_KEY]);
		expect(custom.classes.has('has-custom-scrollbar')).toBe(true);

		const standard = runFirstFrame('dark', false, 'standard');
		expect(standard.classes.has('has-custom-scrollbar')).toBe(false);
	});
});
