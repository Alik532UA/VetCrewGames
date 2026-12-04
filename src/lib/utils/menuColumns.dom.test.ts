// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { columnNeighbourIn, rowNeighbourIn } from './menuColumns';

function panelWithOptions(): HTMLElement {
	const panel = document.createElement('div');
	const positions = [
		{ left: 0, top: 0 },
		{ left: 100, top: 0 },
		{ left: 0, top: 100 },
		{ left: 100, top: 100 }
	];
	for (const position of positions) {
		const option = document.createElement('button');
		option.setAttribute('role', 'option');
		vi.spyOn(option, 'getBoundingClientRect').mockReturnValue({
			...position,
			right: position.left + 20,
			bottom: position.top + 20,
			width: 20,
			height: 20,
			x: position.left,
			y: position.top,
			toJSON: () => ({})
		});
		panel.append(option);
	}
	return panel;
}

describe('DOM-based menu neighbours', () => {
	it('maps horizontal and vertical movement to nearby columns and rows', () => {
		const panel = panelWithOptions();

		expect(columnNeighbourIn(panel, 4, 0, 1)).toBe(1);
		expect(columnNeighbourIn(panel, 4, 1, 1)).toBe(1);
		expect(rowNeighbourIn(panel, 4, 0, 1)).toBe(2);
		expect(rowNeighbourIn(panel, 4, 2, -1)).toBe(0);
	});

	it('keeps the current index when the panel, count, or source index is invalid', () => {
		const panel = panelWithOptions();

		expect(columnNeighbourIn(null, 4, 2, 1)).toBe(2);
		expect(columnNeighbourIn(panel, 3, 1, 1)).toBe(1);
		expect(rowNeighbourIn(panel, 4, -1, 1)).toBe(-1);
		expect(rowNeighbourIn(null, 4, 2, 1)).toBe(2);
	});
});
