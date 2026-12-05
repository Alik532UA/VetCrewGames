<script lang="ts">
	import { t, formatFont } from '#lib/i18n/index.ts';
	import type { Animal } from '#lib/config/population-game.ts';
	import type { createCrossfade } from '#lib/utils/transitions.ts';
	import MiniGhostGrid from '#lib/components/MiniGhostGrid.svelte';
	import PopulationCard from '#lib/components/PopulationCard.svelte';

	type CrossfadeFns = ReturnType<typeof createCrossfade>;

	interface Props {
		placeType: 'slot' | 'source';
		index: number;
		animal: Animal | null;
		picked: Animal | null;
		pickedFrom: { type: 'slot' | 'source'; index: number } | null;
		isActuallyDragging: boolean;
		dragOver: boolean;
		hovered: boolean;
		checked: boolean;
		availableAnimals: Animal[];
		result?: boolean | null;
		send: CrossfadeFns[0];
		receive: CrossfadeFns[1];
		ondragover: (e: DragEvent) => void;
		ondragleave: (e: DragEvent) => void;
		onmouseenter: () => void;
		onmouseleave: () => void;
		ondrop: (e: DragEvent) => void;
		onclick: () => void;
		oncarddragstart: (e: DragEvent, animal: Animal) => void;
		oncarddragend: () => void;
		oncardclick: (e: Event, animal: Animal) => void;
		onghostpick: (animal: Animal) => void;
	}

	let {
		placeType,
		index,
		animal,
		picked,
		pickedFrom,
		isActuallyDragging,
		dragOver,
		hovered,
		checked,
		availableAnimals,
		result = null,
		send,
		receive,
		ondragover,
		ondragleave,
		onmouseenter,
		onmouseleave,
		ondrop,
		onclick,
		oncarddragstart,
		oncarddragend,
		oncardclick,
		onghostpick
	}: Props = $props();

	const slotLabelKey = $derived(
		index === 0 ? 'population.least' : index === 1 ? 'population.middle' : 'population.most'
	);
</script>

<div
	class="game-container"
	class:container--filled={!!animal}
	class:container--picked={!!animal && picked?.id === animal.id && !isActuallyDragging}
	class:container--touch-over={dragOver}
	data-slot-index={placeType === 'slot' ? index : undefined}
	data-source-index={placeType === 'source' ? index : undefined}
	{ondragover}
	{ondragleave}
	{onmouseenter}
	{onmouseleave}
	{ondrop}
	{onclick}
	onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && onclick()}
	role="button"
	tabindex="0"
>
	{#each animal ? [animal] : [] as item (item.id)}
		<PopulationCard
			animal={item}
			sourceType={placeType}
			{index}
			selected={picked?.id === item.id && !isActuallyDragging}
			draggingOrig={isActuallyDragging &&
				pickedFrom?.type === placeType &&
				pickedFrom?.index === index}
			draggable={placeType === 'source' || !checked}
			showPopulation={placeType === 'slot' && checked}
			result={placeType === 'slot' && checked ? result : null}
			{send}
			{receive}
			ondragstart={(e) => oncarddragstart(e, item)}
			ondragend={oncarddragend}
			onclick={(e) => oncardclick(e, item)}
		/>
	{/each}
	{#if !animal}
		{#if placeType === 'slot'}
			<span class="game-container__label">{@html formatFont(t(slotLabelKey))}</span>
		{/if}
		{#if !checked && !isActuallyDragging && hovered}
			<MiniGhostGrid animals={availableAnimals} pickedId={picked?.id} onpick={onghostpick} />
		{/if}
	{/if}
</div>

<style>
	.game-container {
		--slot-border: 2px;
		flex: 1;
		max-width: 110px;
		aspect-ratio: 11 / 17;
		border: var(--slot-border) dashed
			color-mix(in srgb, var(--color-text-on-panel), transparent 70%);
		border-radius: var(--radius-md);
		display: grid;
		place-items: center;
		background-color: rgba(0, 0, 0, 0.05);
		box-shadow: inset 0 4px 10px rgba(0, 0, 0, 0.1);
		transition: all var(--transition-normal);
		min-width: 0;
		position: relative;
	}
	/* Увесь рух і об'ємність живуть на слоті, щоб картка не визирала за скруглення. */
	.container--filled {
		box-shadow:
			0 4px 0 var(--color-bg-panel-dark),
			var(--shadow-card);
	}
	.container--filled:hover {
		transform: translateY(-2px);
		box-shadow:
			0 6px 0 var(--color-bg-panel-dark),
			var(--shadow-card-hover);
	}
	.container--picked {
		border-style: solid;
		border-color: var(--color-accent);
		transform: scale(1.05) translateY(-2px);
		box-shadow:
			0 0 15px var(--color-accent),
			0 4px 0 var(--color-bg-panel-dark);
		z-index: 3;
	}
	.container--touch-over {
		border-color: var(--color-accent) !important;
		background-color: var(--color-accent-shadow) !important;
	}
	.game-container__label {
		grid-area: 1 / 1;
		font-size: var(--font-size-xs);
		font-weight: var(--font-weight-bold);
		color: var(--color-text);
		text-shadow: 1px 1px 2px rgba(0, 0, 0, 0.1);
		text-transform: uppercase;
		text-align: center;
		padding: 0 4px;
	}
</style>
