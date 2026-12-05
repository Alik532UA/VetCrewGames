import type { Animal } from '#lib/config/population-game.ts';
import type { Place, PopulationView } from '#lib/controllers/populationGame.svelte.ts';
import { parkDraggedCard } from '#lib/utils/parkDraggedCard.ts';

interface TouchStartInfo {
	x: number;
	y: number;
	offsetX: number;
	offsetY: number;
	animal: Animal;
	source: Place;
	target: HTMLElement;
	w: number;
	h: number;
}

const TOUCH_DRAG_THRESHOLD = 8;

/**
 * Контролер перетягування карток пальцем для дошки «Кого більше?».
 *
 * HTML5 DnD на мобільних пристроях не працює, тому рух картки за пальцем
 * реалізовано через фіксований клон у `<body>` та слухачі на `document`.
 */
export function attachPopulationTouchDrag(
	getGame: () => PopulationView,
	onDragState: (dragging: boolean) => void,
	afterDrop: (moved: boolean) => void
): () => void {
	let touchDragClone: HTMLElement | null = null;
	let touchStartInfo: TouchStartInfo | null = null;
	let touchDragStarted = false;

	function clearHoverMarkers() {
		document
			.querySelectorAll('.container--touch-over')
			.forEach((el) => el.classList.remove('container--touch-over'));
	}

	function handleTouchStart(e: TouchEvent) {
		const game = getGame();
		const target = (e.target as HTMLElement).closest('[data-drag-animal]') as HTMLElement | null;
		if (!target || game.checked) return;

		const sourceType = target.dataset.dragSourceType as 'source' | 'slot';
		const sourceIndex = parseInt(target.dataset.dragSourceIndex!, 10);
		const animal =
			sourceType === 'source' ? game.sourceAnimals[sourceIndex] : game.slots[sourceIndex];
		if (!animal) return;

		const rect = target.getBoundingClientRect();
		const touch = e.touches[0];
		touchStartInfo = {
			x: touch.clientX,
			y: touch.clientY,
			offsetX: touch.clientX - rect.left,
			offsetY: touch.clientY - rect.top,
			animal,
			source: { type: sourceType, index: sourceIndex },
			target,
			w: rect.width,
			h: rect.height
		};
		touchDragStarted = false;
	}

	function handleTouchMove(e: TouchEvent) {
		if (!touchStartInfo) return;
		const game = getGame();
		const touch = e.touches[0];

		if (!touchDragStarted) {
			const dx = touch.clientX - touchStartInfo.x;
			const dy = touch.clientY - touchStartInfo.y;
			// Поріг обов'язковий: без нього звичайний тап читається як перетягування.
			if (Math.abs(dx) < TOUCH_DRAG_THRESHOLD && Math.abs(dy) < TOUCH_DRAG_THRESHOLD) return;

			touchDragStarted = true;
			onDragState(true);
			const { animal, source, target, w, h, offsetX, offsetY } = touchStartInfo;
			game.picked = animal;
			game.pickedFrom = source;

			const clone = target.cloneNode(true) as HTMLElement;
			clone.classList.add('touch-drag-clone');
			clone.style.width = `${w}px`;
			clone.style.height = `${h}px`;
			clone.style.setProperty(
				'transform',
				`translate3d(${touch.clientX - offsetX}px, ${touch.clientY - offsetY}px, 0) scale(1.1)`,
				'important'
			);
			document.body.appendChild(clone);
			touchDragClone = clone;
		}

		if (e.cancelable) e.preventDefault();
		if (touchDragClone) {
			const { offsetX, offsetY } = touchStartInfo;
			touchDragClone.style.setProperty(
				'transform',
				`translate3d(${touch.clientX - offsetX}px, ${touch.clientY - offsetY}px, 0) scale(1.1)`,
				'important'
			);
		}

		const elUnder = document.elementFromPoint(touch.clientX, touch.clientY);
		clearHoverMarkers();
		elUnder
			?.closest('[data-slot-index], [data-source-index]')
			?.classList.add('container--touch-over');
	}

	function handleTouchEnd(e: TouchEvent) {
		clearHoverMarkers();
		if (!touchStartInfo) return;

		const wasDragging = touchDragStarted;
		const startInfo = touchStartInfo;
		touchStartInfo = null;
		touchDragStarted = false;
		if (!wasDragging) return;

		if (e.cancelable) e.preventDefault();
		touchDragClone?.remove();
		touchDragClone = null;

		const game = getGame();
		const from = game.pickedFrom;
		if (game.checked || !game.picked || !from) {
			game.clearSelection();
			onDragState(false);
			return;
		}

		const touch = e.changedTouches[0];
		const elUnder = document.elementFromPoint(touch.clientX, touch.clientY);
		const slotEl = elUnder?.closest('[data-slot-index]') as HTMLElement | null;
		const srcEl = elUnder?.closest('[data-source-index]') as HTMLElement | null;

		const target: 'slot' | 'source' | null = slotEl ? 'slot' : srcEl ? 'source' : null;
		if (!target) {
			game.clearSelection();
			onDragState(false);
			return;
		}

		const targetIndex = parseInt(
			(target === 'slot' ? slotEl!.dataset.slotIndex : srcEl!.dataset.sourceIndex)!,
			10
		);
		if (from.type === target && from.index === targetIndex) {
			game.clearSelection();
			onDragState(false);
			return;
		}

		parkDraggedCard(
			game.picked.id,
			touch.clientX,
			touch.clientY,
			startInfo.offsetX,
			startInfo.offsetY
		);
		afterDrop(target === 'slot' ? game.dropOnSlot(targetIndex) : game.dropOnSource(targetIndex));
	}

	document.addEventListener('touchstart', handleTouchStart, { passive: false });
	document.addEventListener('touchmove', handleTouchMove, { passive: false });
	document.addEventListener('touchend', handleTouchEnd, { passive: false });
	return () => {
		document.removeEventListener('touchstart', handleTouchStart);
		document.removeEventListener('touchmove', handleTouchMove);
		document.removeEventListener('touchend', handleTouchEnd);
		clearHoverMarkers();
		touchDragClone?.remove();
	};
}
