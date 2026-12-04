// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fitLobbyScale } from './fitLobbyScale';

describe('fitLobbyScale', () => {
	let observedTargets: Element[];
	let mutationOptions: MutationObserverInit[];

	beforeEach(() => {
		observedTargets = [];
		mutationOptions = [];

		vi.stubGlobal(
			'ResizeObserver',
			class {
				observe(target: Element) {
					observedTargets.push(target);
				}
				disconnect() {}
			}
		);

		vi.stubGlobal(
			'MutationObserver',
			class {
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
});
