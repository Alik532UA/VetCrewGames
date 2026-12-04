// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fitLabel } from './fitLabel';

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
	document.body.replaceChildren();
});

function resizeObserverStub(observed: Element[]) {
	class ResizeObserverStub {
		observe(target: Element) {
			observed.push(target);
		}
		disconnect = vi.fn();
	}
	vi.stubGlobal('ResizeObserver', ResizeObserverStub);
}

async function settleMeasure() {
	await Promise.resolve();
	await vi.advanceTimersByTimeAsync(140);
}

describe('fitLabel', () => {
	it('scales and enables wrapping only when the text exceeds its parent slot', async () => {
		vi.useFakeTimers();
		const observed: Element[] = [];
		resizeObserverStub(observed);
		const parent = document.createElement('div');
		const node = document.createElement('span');
		parent.append(node);
		document.body.append(parent);
		Object.defineProperties(parent, { clientWidth: { configurable: true, value: 60 } });
		Object.defineProperties(node, { scrollWidth: { configurable: true, value: 120 } });

		const action = fitLabel(node, 'long name');
		await settleMeasure();

		expect(observed).toEqual([parent]);
		expect(node.style.getPropertyValue('--label-scale')).toBe('0.7');
		expect(node.style.getPropertyValue('--label-wrap')).toBe('normal');
		expect(node.style.getPropertyValue('--label-break')).toBe('anywhere');
		expect(node.style.getPropertyValue('--label-hyphens')).toBe('auto');
		action?.destroy();
		expect(node.style.length).toBe(0);
	});

	it('removes its scale when an updated label fits and cancels pending work on destroy', async () => {
		vi.useFakeTimers();
		resizeObserverStub([]);
		const parent = document.createElement('div');
		const node = document.createElement('span');
		parent.append(node);
		document.body.append(parent);
		Object.defineProperties(parent, { clientWidth: { configurable: true, value: 80 } });
		Object.defineProperties(node, { scrollWidth: { configurable: true, value: 140 } });

		const action = fitLabel(node);
		await settleMeasure();
		expect(node.style.getPropertyValue('--label-scale')).toBe('0.7');

		Object.defineProperty(node, 'scrollWidth', { configurable: true, value: 40 });
		action?.update();
		await settleMeasure();
		expect(node.style.length).toBe(0);

		action?.update();
		action?.destroy();
		await vi.advanceTimersByTimeAsync(140);
		expect(node.style.length).toBe(0);
	});

	it('returns without installing an observer when ResizeObserver is unavailable', () => {
		vi.stubGlobal('ResizeObserver', undefined);
		const node = document.createElement('span');
		expect(fitLabel(node)).toBeUndefined();
		expect(node.style.length).toBe(0);
	});
});
