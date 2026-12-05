<script lang="ts">
	import { slide } from 'svelte/transition';
	import { t, formatFont } from '#lib/i18n/index.ts';
	import type { PopulationView, Place } from '#lib/controllers/populationGame.svelte.ts';
	import type { Animal } from '#lib/config/population-game.ts';
	import { createCrossfade, motionMs } from '#lib/utils/transitions.ts';
	import { parkDraggedCard } from '#lib/utils/parkDraggedCard.ts';
	import { revealScroll } from '#lib/utils/revealScroll.ts';
	import { attachPopulationTouchDrag } from '#lib/utils/populationTouchDrag.ts';
	import PopulationResults from '#lib/components/PopulationResults.svelte';
	import PopulationSlot from '#lib/components/PopulationSlot.svelte';
	import { onMount } from 'svelte';

	/**
	 * ДОШКА «Хто численніший?»: сортування карток за чисельністю виду.
	 */
	interface Props {
		/** Жива партія або минулий раунд для перегляду (`populationReview`). */
		game: PopulationView;
		/** Онлайн-раунд: своєї кнопки «Далі» тут немає. */
		hideNext?: boolean;
		/** Лише розбір — правильний порядок із фактами (табло вікторини, `QuizBoard`). */
		compact?: boolean;
	}

	let { game, hideNext = false, compact = false }: Props = $props();

	const uid = $props.id();

	let isActuallyDragging = $state(false);
	let dragOverId = $state<string | null>(null);
	let hoverSlotIndex = $state<number | null>(null);
	let hoverSourceIndex = $state<number | null>(null);

	const [send, receive] = createCrossfade(() => game.isSwapping);

	function afterDrop(moved: boolean) {
		if (moved) isActuallyDragging = false;
	}

	function handleDragStart(e: DragEvent, animal: Animal, source: Place) {
		if (game.checked) return;
		if (e.dataTransfer) {
			e.dataTransfer.setData('text/plain', animal.id.toString());
			e.dataTransfer.effectAllowed = 'move';
		}
		game.picked = animal;
		game.pickedFrom = source;
		setTimeout(() => {
			isActuallyDragging = true;
		}, 0);
	}

	function handleDragEnd() {
		isActuallyDragging = false;
		game.clearSelection();
	}

	function handleDragOver(e: DragEvent, id: string) {
		if (game.checked) return;
		e.preventDefault();
		dragOverId = id;
		if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
	}

	function handleDragLeave(id: string) {
		if (dragOverId === id) dragOverId = null;
	}

	function dropFromMouse(e: DragEvent, target: 'slot' | 'source', targetIndex: number) {
		e.preventDefault();
		dragOverId = null;
		const from = game.pickedFrom;
		if (game.checked || !game.picked || !from) return;

		if (from.type === target && from.index === targetIndex) {
			game.clearSelection();
			isActuallyDragging = false;
			return;
		}

		parkDraggedCard(game.picked.id, e.clientX, e.clientY);
		afterDrop(target === 'slot' ? game.dropOnSlot(targetIndex) : game.dropOnSource(targetIndex));
	}

	let lastClickTime = 0;
	let lastClickedAnimalId: string | number | null = null;

	function handleCardClick(e: Event, animal: Animal, source: Place) {
		e.stopPropagation();
		if (game.checked || isActuallyDragging) return;

		const now = Date.now();
		if (now - lastClickTime < 400 && lastClickedAnimalId === animal.id) {
			lastClickTime = 0;
			lastClickedAnimalId = null;
			game.sendToFreeSpot(animal, source);
		} else {
			lastClickTime = now;
			lastClickedAnimalId = animal.id;
			afterDrop(game.select(animal, source));
		}
	}

	function handlePlaceholderClick(place: 'slot' | 'source', i: number) {
		if (game.checked) return;
		const item = place === 'slot' ? game.slots[i] : game.sourceAnimals[i];
		if (game.picked && !isActuallyDragging) {
			afterDrop(place === 'slot' ? game.dropOnSlot(i) : game.dropOnSource(i));
		} else if (item) {
			game.select(item, { type: place, index: i });
		}
	}

	onMount(() => {
		game.ensureRound();
		return attachPopulationTouchDrag(
			() => game,
			(dragging) => {
				isActuallyDragging = dragging;
			},
			afterDrop
		);
	});
</script>

{#if !compact}
	<div class="sorting-panel" transition:slide={{ duration: motionMs(300) }}>
		<p class="sorting-panel__instruction">{@html formatFont(t('population.description'))}</p>
		<div class="slots-row">
			{#each game.slots as slotAnimal, i (i)}
				<PopulationSlot
					placeType="slot"
					index={i}
					animal={slotAnimal}
					picked={game.picked}
					pickedFrom={game.pickedFrom}
					{isActuallyDragging}
					dragOver={dragOverId === `slot-${i}`}
					hovered={hoverSlotIndex === i}
					checked={game.checked}
					availableAnimals={game.availableAnimals}
					result={game.slotResults[i]}
					{send}
					{receive}
					ondragover={(e) => handleDragOver(e, `slot-${i}`)}
					ondragleave={() => handleDragLeave(`slot-${i}`)}
					onmouseenter={() => (hoverSlotIndex = i)}
					onmouseleave={() => (hoverSlotIndex = null)}
					ondrop={(e) => dropFromMouse(e, 'slot', i)}
					onclick={() => handlePlaceholderClick('slot', i)}
					oncarddragstart={(e, animal) => handleDragStart(e, animal, { type: 'slot', index: i })}
					oncarddragend={handleDragEnd}
					oncardclick={(e, animal) => handleCardClick(e, animal, { type: 'slot', index: i })}
					onghostpick={(animal) => game.moveTo(animal, 'slot', i)}
				/>
			{/each}
		</div>
	</div>
{/if}

{#if !game.checked}
	<button
		class="btn-check"
		disabled={!game.allSlotsFilled}
		onclick={() => game.check()}
		data-testid="population-check-btn"
	>
		{@html formatFont(t('population.check'))}
	</button>
{:else if !hideNext}
	<button
		type="button"
		class="btn-check"
		onclick={() => game.nextRound()}
		data-testid="population-next-round-btn"
	>
		{@html formatFont(t('population.nextRound'))}
	</button>
{/if}

<div class="dynamic-zone-wrapper">
	{#if !game.checked}
		<div class="source-panel-wrapper" transition:slide={{ duration: 400 }}>
			<div class="source-panel" role="group" aria-labelledby="{uid}-source" tabindex="-1">
				<p class="source-panel__title" id="{uid}-source">
					{@html formatFont(t('population.yourAnimals'))}
				</p>
				<div class="source-panel__cards">
					{#each game.sourceAnimals as srcAnimal, i (i)}
						<PopulationSlot
							placeType="source"
							index={i}
							animal={srcAnimal}
							picked={game.picked}
							pickedFrom={game.pickedFrom}
							{isActuallyDragging}
							dragOver={dragOverId === `source-${i}`}
							hovered={hoverSourceIndex === i}
							checked={game.checked}
							availableAnimals={game.availableAnimals}
							{send}
							{receive}
							ondragover={(e) => handleDragOver(e, `source-${i}`)}
							ondragleave={() => handleDragLeave(`source-${i}`)}
							onmouseenter={() => (hoverSourceIndex = i)}
							onmouseleave={() => (hoverSourceIndex = null)}
							ondrop={(e) => dropFromMouse(e, 'source', i)}
							onclick={() => handlePlaceholderClick('source', i)}
							oncarddragstart={(e, animal) =>
								handleDragStart(e, animal, { type: 'source', index: i })}
							oncarddragend={handleDragEnd}
							oncardclick={(e, animal) => handleCardClick(e, animal, { type: 'source', index: i })}
							onghostpick={(animal) => game.moveTo(animal, 'source', i)}
						/>
					{/each}
				</div>
			</div>
		</div>
	{/if}

	{#if game.checked}
		<div class="results-zone-wrapper" use:revealScroll={!compact} transition:slide>
			<PopulationResults order={game.correctOrder} />
		</div>
	{/if}
</div>

<style>
	.sorting-panel,
	.source-panel {
		width: 100%;
		backdrop-filter: var(--blur-glass);
		border-radius: var(--radius-lg);
		padding: var(--space-md) var(--space-sm);
		display: flex;
		flex-direction: column;
		gap: var(--space-md);
		box-shadow: var(--shadow-card);
		animation:
			card-enter 400ms ease both,
			blur-in 3s ease 400ms both;
	}
	.sorting-panel {
		background-color: color-mix(in srgb, var(--color-bg-panel), transparent 25%);
	}
	.sorting-panel__instruction {
		color: var(--color-text-on-panel);
		text-align: center;
		font-size: calc(var(--font-size-md) * 1.5);
		font-weight: var(--font-weight-bold);
	}
	.slots-row,
	.source-panel__cards {
		display: flex;
		gap: clamp(var(--space-xs), 1.5vw, var(--space-sm));
		justify-content: center;
		width: 100%;
	}
	.dynamic-zone-wrapper {
		display: grid;
		grid-template-areas: 'stack';
		width: 100%;
		align-items: start;
	}
	.results-zone-wrapper,
	.source-panel-wrapper {
		grid-area: stack;
		width: 100%;
	}
	.btn-check {
		padding: var(--space-md) 4rem;
		font-size: var(--font-size-xl);
		font-weight: var(--font-weight-bold);
		border-radius: 2rem;
		background: linear-gradient(
			180deg,
			var(--color-accent-hover) 0%,
			var(--color-accent) 40%,
			color-mix(in srgb, var(--color-accent), black 20%) 100%
		);
		backdrop-filter: var(--blur-glass);
		color: var(--color-text-on-accent);
		box-shadow:
			0 5px 0 color-mix(in srgb, var(--color-accent), black 40%),
			0 8px 20px var(--color-accent-shadow);
		border: none;
		cursor: pointer;
		text-transform: uppercase;
		letter-spacing: 2px;
		transition: all var(--transition-fast);
		animation: blur-in 3s ease 400ms both;
	}
	.btn-check:hover:not(:disabled) {
		transform: translateY(-2px);
		box-shadow:
			0 7px 0 color-mix(in srgb, var(--color-accent), black 40%),
			0 10px 24px var(--color-accent-shadow);
	}
	.btn-check:disabled {
		background: var(--color-disabled);
		color: var(--color-disabled-text);
		box-shadow: 0 5px 0 rgba(0, 0, 0, 0.15);
		cursor: not-allowed;
		opacity: 0.6;
	}
	.source-panel {
		background-color: color-mix(in srgb, var(--color-bg-panel-dark), transparent 25%);
		margin: 0;
	}
	.source-panel__title {
		color: var(--color-text-on-panel);
		text-shadow: 1px 1px 2px color-mix(in srgb, var(--color-bg-panel-dark), transparent 50%);
		text-align: center;
		font-size: var(--font-size-md);
		font-weight: var(--font-weight-bold);
	}
	@media (max-width: 480px) {
		.btn-check {
			padding: var(--space-md) 3rem;
		}
	}
</style>
