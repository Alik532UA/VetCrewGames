// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fitCaption } from './fitCaption';

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
	document.head.replaceChildren();
	document.body.replaceChildren();
});

function setupObserver() {
	const observed: Element[] = [];
	class ResizeObserverStub {
		observe(target: Element) {
			observed.push(target);
		}
		disconnect = vi.fn();
	}
	vi.stubGlobal('ResizeObserver', ResizeObserverStub);
	const css = document.createElement('style');
	css.textContent = '.caption { max-width: 100px; padding-left: 5px; padding-right: 5px; }';
	document.head.append(css);
	return observed;
}

async function settleMeasure() {
	await Promise.resolve();
	await vi.advanceTimersByTimeAsync(140);
}

function rectangle(width: number): DOMRect {
	return {
		top: 0,
		left: 0,
		right: width,
		bottom: 20,
		width,
		height: 20,
		x: 0,
		y: 0,
		toJSON: () => ({})
	};
}

describe('fitCaption', () => {
	it('shrinks an overlong word to the largest measured fitting scale and observes its image', async () => {
		vi.useFakeTimers();
		const observed = setupObserver();
		const image = document.createElement('div');
		const node = document.createElement('span');
		node.className = 'caption';
		image.append(node);
		document.body.append(image);
		Object.defineProperty(node, 'offsetWidth', { configurable: true, value: 120 });
		vi.spyOn(node, 'getBoundingClientRect').mockImplementation(() => {
			const scale = Number(node.style.getPropertyValue('--caption-scale') || 1);
			return rectangle(120 * scale);
		});

		const action = fitCaption(node, 'long-word');
		await settleMeasure();

		expect(observed).toEqual([image, node]);
		expect(node.style.getPropertyValue('--caption-scale')).toBe('0.8');
		expect(node.style.getPropertyValue('width')).toBe('');
		expect(node.style.getPropertyValue('overflow-wrap')).toBe('');
		expect(node.style.getPropertyValue('max-width')).toBe('');
		action?.destroy();
		expect(node.style.getPropertyValue('--caption-scale')).toBe('');
	});

	it('leaves fitting captions unchanged and clears a delayed measurement on destroy', async () => {
		vi.useFakeTimers();
		setupObserver();
		const node = document.createElement('span');
		node.className = 'caption';
		document.body.append(node);
		Object.defineProperty(node, 'offsetWidth', { configurable: true, value: 50 });
		vi.spyOn(node, 'getBoundingClientRect').mockReturnValue(rectangle(50));

		const action = fitCaption(node);
		await settleMeasure();
		expect(node.style.getPropertyValue('--caption-scale')).toBe('');

		action?.update();
		action?.destroy();
		await vi.advanceTimersByTimeAsync(140);
		expect(node.style.getPropertyValue('--caption-scale')).toBe('');
	});

	it('returns without changing the node when ResizeObserver is unavailable', () => {
		vi.stubGlobal('ResizeObserver', undefined);
		const node = document.createElement('span');
		expect(fitCaption(node)).toBeUndefined();
		expect(node.style.length).toBe(0);
	});
});
