// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fitToViewport, MIN_ZOOM } from './fitToViewport';

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
	document.body.replaceChildren();
});

function rectangle(width: number): DOMRect {
	return {
		top: 0,
		left: 0,
		right: width,
		bottom: 0,
		width,
		height: 0,
		x: 0,
		y: 0,
		toJSON: () => ({})
	};
}

function fixture(needed: number, available = 400) {
	const viewport = document.createElement('div');
	const node = document.createElement('main');
	const child = document.createElement('section');
	viewport.append(node);
	node.append(child);
	document.body.append(viewport);
	Object.defineProperties(viewport, {
		clientHeight: { configurable: true, value: available },
		clientWidth: { configurable: true, value: 300 }
	});
	Object.defineProperty(node, 'scrollHeight', {
		configurable: true,
		get: () => child.offsetHeight
	});
	Object.defineProperty(child, 'offsetHeight', { configurable: true, value: needed });
	Object.defineProperty(child, 'offsetTop', { configurable: true, value: 0 });
	vi.spyOn(node, 'getBoundingClientRect').mockImplementation(() => rectangle(200));
	return { node, child, viewport };
}

function observeWithStubs() {
	let resizeCallback: ResizeObserverCallback | undefined;
	let mutationCallback: MutationCallback | undefined;
	const resizeTargets: Element[] = [];
	class ResizeObserverStub {
		constructor(callback: ResizeObserverCallback) {
			resizeCallback = callback;
		}
		observe(target: Element) {
			resizeTargets.push(target);
		}
		disconnect = vi.fn();
	}
	class MutationObserverStub {
		constructor(callback: MutationCallback) {
			mutationCallback = callback;
		}
		observe = vi.fn();
		disconnect = vi.fn();
	}
	vi.stubGlobal('ResizeObserver', ResizeObserverStub);
	vi.stubGlobal('MutationObserver', MutationObserverStub);
	return {
		resizeTargets,
		getResizeCallback: () => resizeCallback,
		getMutationCallback: () => mutationCallback
	};
}

describe('fitToViewport', () => {
	it('scales overflowing content down and lets an update disable and re-enable the action', () => {
		observeWithStubs();
		const { node } = fixture(420);
		const action = fitToViewport(node);

		expect(Number(node.style.zoom)).toBeLessThan(1);
		expect(Number(node.style.zoom)).toBeGreaterThanOrEqual(MIN_ZOOM);

		action?.update(false);
		expect(node.style.zoom).toBe('');
		action?.update(true);
		expect(Number(node.style.zoom)).toBeLessThan(1);
		action?.destroy();
		expect(node.style.zoom).toBe('');
	});

	it('does not shrink grow-only pages and grows compact content within the available width', () => {
		observeWithStubs();
		const tall = fixture(420);
		const growOnly = fitToViewport(tall.node, 'grow');
		expect(tall.node.style.zoom).toBe('');
		growOnly?.destroy();

		const compact = fixture(120);
		const grow = fitToViewport(compact.node);
		expect(Number(compact.node.style.zoom)).toBeGreaterThan(1);
		expect(Number(compact.node.style.zoom)).toBeLessThanOrEqual((300 * 0.95) / 200);
		grow?.destroy();
	});

	it('debounces resize and mutation notifications and measures the latest content', () => {
		vi.useFakeTimers();
		const observers = observeWithStubs();
		const { node, child } = fixture(120);
		const action = fitToViewport(node);
		const before = node.style.zoom;
		Object.defineProperty(child, 'offsetHeight', { configurable: true, value: 420 });

		observers.getResizeCallback()?.([], {} as ResizeObserver);
		observers.getMutationCallback()?.([], {} as MutationObserver);
		expect(node.style.zoom).toBe(before);
		vi.advanceTimersByTime(139);
		expect(node.style.zoom).toBe(before);
		vi.advanceTimersByTime(1);
		expect(Number(node.style.zoom)).toBeLessThan(1);
		expect(observers.resizeTargets).toContain(child);
		action?.destroy();
	});

	it('returns without installing observers where ResizeObserver is unavailable', () => {
		vi.stubGlobal('ResizeObserver', undefined);
		const { node } = fixture(420);
		expect(fitToViewport(node)).toBeUndefined();
		expect(node.style.zoom).toBe('');
	});
});
