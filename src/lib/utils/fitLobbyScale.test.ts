// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fitLobbyScale } from './fitLobbyScale';

describe('fitLobbyScale', () => {
	let observedTargets: Element[];
	let mutationOptions: MutationObserverInit[];
	let resizeCallbacks: ResizeObserverCallback[];
	let mutationCallbacks: MutationCallback[];

	beforeEach(() => {
		observedTargets = [];
		mutationOptions = [];
		resizeCallbacks = [];
		mutationCallbacks = [];

		vi.stubGlobal(
			'ResizeObserver',
			class {
				constructor(callback: ResizeObserverCallback) {
					resizeCallbacks.push(callback);
				}
				observe(target: Element) {
					observedTargets.push(target);
				}
				disconnect() {}
			}
		);

		vi.stubGlobal(
			'MutationObserver',
			class {
				constructor(callback: MutationCallback) {
					mutationCallbacks.push(callback);
				}
				observe(_target: Node, options: MutationObserverInit) {
					mutationOptions.push(options);
				}
				disconnect() {}
			}
		);
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('стежить лише за батьком і childList без attributes — не створює циклу перерахунку', () => {
		const parent = document.createElement('div');
		const node = document.createElement('section');
		parent.appendChild(node);
		document.body.appendChild(parent);

		Object.defineProperty(node, 'clientWidth', { value: 360 });
		Object.defineProperty(node, 'scrollHeight', { value: 480 });
		vi.spyOn(node, 'getBoundingClientRect').mockReturnValue({
			top: 60,
			left: 0,
			right: 360,
			bottom: 540,
			width: 360,
			height: 480,
			x: 0,
			y: 60,
			toJSON: () => ({})
		});
		Object.defineProperty(window, 'innerHeight', { value: 760, configurable: true });

		const action = fitLobbyScale(node);
		expect(observedTargets).toEqual([parent]);
		expect(mutationOptions).toEqual([{ childList: true, subtree: true }]);

		const scale = Number(node.style.getPropertyValue('--lobby-scale'));
		const cta = Number(node.style.getPropertyValue('--lobby-cta-scale'));
		expect(scale).toBeGreaterThan(1);
		expect(cta).toBeCloseTo(1 + (scale - 1) * 1.5, 2);

		action?.destroy();
		parent.remove();
	});

	it('відкочує масштаб униз, якщо при збільшенні текст перенісся й перевищив доступну висоту', () => {
		const parent = document.createElement('div');
		const node = document.createElement('section');
		parent.appendChild(node);
		document.body.appendChild(parent);

		Object.defineProperty(node, 'clientWidth', { value: 360 });
		Object.defineProperty(node, 'scrollHeight', {
			get() {
				const s = Number(node.style.getPropertyValue('--lobby-scale') || '1');
				// Імітуємо перенос кнопки на 2 рядки вище 1.1
				return s > 1.1 ? 660 : 500 * s;
			}
		});
		vi.spyOn(node, 'getBoundingClientRect').mockReturnValue({
			top: 60,
			left: 0,
			right: 360,
			bottom: 560,
			width: 360,
			height: 500,
			x: 0,
			y: 60,
			toJSON: () => ({})
		});
		Object.defineProperty(window, 'innerHeight', { value: 667, configurable: true });

		const action = fitLobbyScale(node);
		const scale = Number(node.style.getPropertyValue('--lobby-scale'));
		expect(scale).toBeLessThanOrEqual(1.1);
		expect(node.scrollHeight).toBeLessThanOrEqual(667 - 60 - 8 + 2);

		action?.destroy();
		parent.remove();
	});

	it('відкочує масштаб після переносу, скидає його на широкому екрані й об’єднує сповіщення', () => {
		vi.useFakeTimers();
		const parent = document.createElement('div');
		const node = document.createElement('section');
		parent.appendChild(node);
		document.body.appendChild(parent);
		parent.style.position = 'fixed';
		Object.defineProperties(parent, {
			clientHeight: { configurable: true, value: 630 },
			clientWidth: { configurable: true, value: 360 }
		});
		Object.defineProperty(node, 'clientWidth', { configurable: true, value: 360 });
		Object.defineProperty(node, 'scrollHeight', {
			get() {
				const scale = Number(node.style.getPropertyValue('--lobby-scale') || '1');
				return scale > 1.1 ? 660 : 500 * scale;
			}
		});
		vi.spyOn(node, 'getBoundingClientRect').mockReturnValue({
			top: 0,
			left: 0,
			right: 360,
			bottom: 500,
			width: 360,
			height: 500,
			x: 0,
			y: 0,
			toJSON: () => ({})
		});

		const action = fitLobbyScale(node);
		expect(Number(node.style.getPropertyValue('--lobby-scale'))).toBeLessThanOrEqual(1.1);
		expect(node.scrollHeight).toBeLessThanOrEqual(632);

		Object.defineProperty(node, 'clientWidth', { configurable: true, value: 704 });
		resizeCallbacks[0]?.([], {} as ResizeObserver);
		mutationCallbacks[0]?.([], {} as MutationObserver);
		window.dispatchEvent(new Event('resize'));
		vi.advanceTimersByTime(140);

		expect(node.style.getPropertyValue('--lobby-scale')).toBe('1');
		expect(node.style.getPropertyValue('--lobby-cta-scale')).toBe('1');
		action?.destroy();
		parent.remove();
	});

	it('keeps the existing scale for empty content and a height already on its fit boundary', () => {
		const parent = document.createElement('div');
		const empty = document.createElement('section');
		parent.appendChild(empty);
		document.body.append(parent);
		parent.style.position = 'fixed';
		Object.defineProperties(parent, {
			clientHeight: { configurable: true, value: 400 },
			clientWidth: { configurable: true, value: 360 }
		});
		Object.defineProperty(empty, 'clientWidth', { configurable: true, value: 360 });
		Object.defineProperty(empty, 'scrollHeight', { configurable: true, value: 0 });
		const action = fitLobbyScale(empty);
		expect(empty.style.getPropertyValue('--lobby-scale')).toBe('1');
		action?.destroy();

		const stable = document.createElement('section');
		parent.appendChild(stable);
		Object.defineProperty(stable, 'clientWidth', { configurable: true, value: 360 });
		Object.defineProperty(stable, 'scrollHeight', { configurable: true, value: 358 });
		vi.spyOn(stable, 'getBoundingClientRect').mockReturnValue({
			top: 0,
			left: 0,
			right: 360,
			bottom: 358,
			width: 360,
			height: 358,
			x: 0,
			y: 0,
			toJSON: () => ({})
		});
		const stableAction = fitLobbyScale(stable);
		expect(stable.style.getPropertyValue('--lobby-scale')).toBe('1');
		stableAction?.destroy();
		parent.remove();
	});
});
