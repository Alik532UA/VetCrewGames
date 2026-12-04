// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { parkDraggedCard } from './parkDraggedCard';

afterEach(() => {
	document.body.replaceChildren();
	vi.restoreAllMocks();
});

describe('parkDraggedCard', () => {
	it('does nothing when the dragged card is no longer in the document', () => {
		expect(() => parkDraggedCard(4, 100, 100)).not.toThrow();
	});

	it('converts pointer offsets from screen pixels into the card coordinate space', () => {
		const card = document.createElement('div');
		card.dataset.dragAnimal = '4';
		document.body.append(card);
		Object.defineProperty(card, 'offsetWidth', { value: 200 });
		vi.spyOn(card, 'getBoundingClientRect').mockReturnValue({
			left: 10,
			top: 20,
			right: 110,
			bottom: 100,
			width: 100,
			height: 80,
			x: 10,
			y: 20,
			toJSON: () => ({})
		});

		parkDraggedCard(4, 110, 120, 20, 30);

		expect(card.style.getPropertyValue('transition')).toBe('none');
		expect(card.style.getPropertyPriority('transition')).toBe('important');
		expect(card.style.getPropertyValue('transform')).toBe('translate3d(160px, 140px, 0)');
		expect(card.style.getPropertyPriority('transform')).toBe('important');
		expect(card.style.getPropertyValue('z-index')).toBe('9999');
	});

	it('uses the card center and a unit scale when no touch offset or layout width exists', () => {
		const card = document.createElement('div');
		card.dataset.dragAnimal = 'owl';
		document.body.append(card);
		Object.defineProperty(card, 'offsetWidth', { value: 0 });
		vi.spyOn(card, 'getBoundingClientRect').mockReturnValue({
			left: 10,
			top: 20,
			right: 110,
			bottom: 100,
			width: 100,
			height: 80,
			x: 10,
			y: 20,
			toJSON: () => ({})
		});

		parkDraggedCard('owl', 70, 60);

		expect(card.style.getPropertyValue('transform')).toBe('translate3d(10px, 0px, 0)');
	});
});
