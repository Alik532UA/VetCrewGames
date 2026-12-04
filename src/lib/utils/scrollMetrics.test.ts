// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readMetrics, watchScroller } from './scrollMetrics';

afterEach(() => {
	vi.unstubAllGlobals();
	document.body.replaceChildren();
});

describe('scroll metrics', () => {
	it('reads scroll geometry and protects ratios from zero-sized elements', () => {
		const el = document.createElement('div');
		vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
			top: 24,
			left: 0,
			right: 100,
			bottom: 80,
			width: 100,
			height: 56,
			x: 0,
			y: 24,
			toJSON: () => ({})
		});

		expect(readMetrics(el)).toEqual({
			scrollTop: 0,
			scrollHeight: 1,
			clientHeight: 1,
			trackTop: 24
		});

		Object.defineProperties(el, {
			scrollTop: { configurable: true, value: 12 },
			scrollHeight: { configurable: true, value: 300 },
			clientHeight: { configurable: true, value: 100 }
		});
		expect(readMetrics(el)).toEqual({
			scrollTop: 12,
			scrollHeight: 300,
			clientHeight: 100,
			trackTop: 24
		});
	});

	it('observes content, coalesces layout changes, reports scrolls immediately, and cleans up', () => {
		const el = document.createElement('div');
		const first = document.createElement('p');
		el.append(first);
		document.body.append(el);
		const resizeCallbacks: ResizeObserverCallback[] = [];
		const observed: Element[] = [];
		const disconnectResize = vi.fn();
		class ResizeObserverStub {
			constructor(callback: ResizeObserverCallback) {
				resizeCallbacks.push(callback);
			}
			observe(target: Element) {
				observed.push(target);
			}
			disconnect = disconnectResize;
		}

		let mutationCallback: MutationCallback | undefined;
		const mutationObserve = vi.fn();
		const disconnectMutation = vi.fn();
		class MutationObserverStub {
			constructor(callback: MutationCallback) {
				mutationCallback = callback;
			}
			observe = mutationObserve;
			disconnect = disconnectMutation;
		}

		let nextFrame = 0;
		const frames = new Map<number, FrameRequestCallback>();
		const cancelFrame = vi.fn((id: number) => frames.delete(id));
		vi.stubGlobal('ResizeObserver', ResizeObserverStub);
		vi.stubGlobal('MutationObserver', MutationObserverStub);
		vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
			const id = ++nextFrame;
			frames.set(id, callback);
			return id;
		});
		vi.stubGlobal('cancelAnimationFrame', cancelFrame);

		const onChange = vi.fn();
		const stop = watchScroller(el, onChange);
		expect(observed).toEqual([el, first]);
		expect(mutationObserve).toHaveBeenCalledWith(el, { childList: true });

		const second = document.createElement('p');
		el.append(second);
		mutationCallback?.([], {} as MutationObserver);
		expect(observed).toContain(second);
		const scheduled = [...frames.entries()].pop();
		scheduled?.[1](0);
		expect(onChange).toHaveBeenCalledTimes(1);

		resizeCallbacks[0]?.([], {} as ResizeObserver);
		const resizeFrame = [...frames.values()].pop();
		resizeFrame?.(0);
		expect(onChange).toHaveBeenCalledTimes(2);
		el.dispatchEvent(new Event('scroll'));
		expect(onChange).toHaveBeenCalledTimes(3);

		stop();
		expect(cancelFrame).toHaveBeenCalled();
		expect(disconnectResize).toHaveBeenCalledOnce();
		expect(disconnectMutation).toHaveBeenCalledOnce();
		el.dispatchEvent(new Event('scroll'));
		expect(onChange).toHaveBeenCalledTimes(3);
	});
});
