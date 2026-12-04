// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { flyAndSlide, createCrossfade, motionMs } from './transitions';

function box(left: number, top: number): DOMRect {
	return {
		left,
		top,
		right: left + 40,
		bottom: top + 40,
		width: 40,
		height: 40,
		x: left,
		y: top,
		toJSON: () => ({})
	};
}

describe('transitions', () => {
	it('combines fly and collapse styles using the measured element dimensions', () => {
		const node = document.createElement('div');
		node.style.opacity = '0.5';
		node.style.transform = 'translateX(2px)';
		node.style.height = '80px';
		node.style.paddingTop = '4px';
		node.style.paddingBottom = '6px';
		const easing = (t: number) => t;

		const transition = flyAndSlide(node, { delay: 10, duration: 200, easing, x: 20, y: 10 });
		const css = transition.css(0.25);

		expect(transition).toMatchObject({ delay: 10, duration: 200, easing });
		expect(css).toContain('translateX(2px) translate(15px, 7.5px)');
		expect(css).toContain('opacity: 0.125');
		expect(css).toContain('height: 20px');
		expect(css).toContain('padding-top: 1px');
		expect(css).toContain('padding-bottom: 1.5px');
	});

	it('uses scale and opacity for unmatched cards and reports the normal motion duration', () => {
		const node = document.createElement('div');
		const [send] = createCrossfade(() => false);
		const transition = send(node, { key: 'unmatched' })();

		expect(transition.css(0.5, 0.5)).toContain('scale(0.5)');
		expect(transition.css(0.5, 0.5)).toContain('opacity: 0.5');
		expect(motionMs(180)).toBe(180);
	});

	it('crossfades matched cards along a straight path when they are not swapping', () => {
		const from = document.createElement('div');
		const to = document.createElement('div');
		vi.spyOn(from, 'getBoundingClientRect').mockReturnValue(box(100, 10));
		vi.spyOn(to, 'getBoundingClientRect').mockReturnValue(box(0, 10));
		const [send, receive] = createCrossfade(() => false);
		receive(from, { key: 'pair' });
		const transition = send(to, { key: 'pair' })();

		expect(transition.css(0.5, 0.5)).toContain('translate(50px, 0px)');
	});

	it('separates swapped cards along the axis perpendicular to their travel', () => {
		const left = document.createElement('div');
		const right = document.createElement('div');
		vi.spyOn(left, 'getBoundingClientRect').mockReturnValue(box(0, 0));
		vi.spyOn(right, 'getBoundingClientRect').mockReturnValue(box(100, 0));
		const [send, receive] = createCrossfade(() => true);
		receive(right, { key: 'horizontal' });
		const horizontal = send(left, { key: 'horizontal' })();
		expect(horizontal.css(0.5, 0)).toContain('translate(0px, -30px)');

		vi.spyOn(left, 'getBoundingClientRect').mockReturnValue(box(0, 0));
		vi.spyOn(right, 'getBoundingClientRect').mockReturnValue(box(0, 100));
		receive(right, { key: 'vertical' });
		const vertical = send(left, { key: 'vertical' })();
		expect(vertical.css(0.5, 0)).toContain('translate(30px, 0px)');
	});
});
