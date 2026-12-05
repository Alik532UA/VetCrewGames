<script lang="ts">
	import { td, formatFont, formatPopulation } from '#lib/i18n/index.ts';
	import type { Animal } from '#lib/config/population-game.ts';
	import type { createCrossfade } from '#lib/utils/transitions.ts';
	import { fitLabel } from '#lib/utils/fitLabel.ts';
	import { Check, X } from '@lucide/svelte';

	type CrossfadeFns = ReturnType<typeof createCrossfade>;

	interface Props {
		animal: Animal;
		sourceType: 'slot' | 'source';
		index: number;
		selected: boolean;
		draggingOrig: boolean;
		draggable: boolean;
		showPopulation?: boolean;
		result?: boolean | null;
		send: CrossfadeFns[0];
		receive: CrossfadeFns[1];
		ondragstart: (e: DragEvent) => void;
		ondragend: () => void;
		onclick: (e: Event) => void;
	}

	let {
		animal,
		sourceType,
		index,
		selected,
		draggingOrig,
		draggable,
		showPopulation = false,
		result = null,
		send,
		receive,
		ondragstart,
		ondragend,
		onclick
	}: Props = $props();
</script>

<div
	class="game-card"
	class:card--selected={selected}
	class:card--dragging-orig={draggingOrig}
	draggable={draggable ? 'true' : 'false'}
	data-drag-animal={animal.id}
	data-drag-source-type={sourceType}
	data-drag-source-index={index}
	{ondragstart}
	{ondragend}
	{onclick}
	onkeydown={(e) => {
		if (e.key === 'Enter' || e.key === ' ') onclick(e);
	}}
	role="button"
	tabindex="0"
	in:receive={{ key: animal.id }}
	out:send={{ key: animal.id }}
>
	<div class="game-card__img-container">
		<img
			src={animal.image}
			alt={td(animal.nameKey)}
			class="game-card__img"
			draggable="false"
			loading="lazy"
			width="300"
			height="400"
		/>
		{#if showPopulation}
			<div class="game-card__pop-overlay">{@html formatPopulation(animal.population)}</div>
		{/if}
	</div>
	<span class="game-card__name">
		<!--
			Внутрішній елемент потрібен для ВИМІРУ, щоб scrollWidth міряв сам текст, а не flex-контейнер.
		-->
		<span class="game-card__name-text" use:fitLabel={td(animal.nameKey)}>
			{@html formatFont(td(animal.nameKey))}
		</span>
	</span>
	{#if result !== null && result !== undefined}
		<span
			class="game-card__icon"
			class:game-card__icon--correct={result}
			class:game-card__icon--wrong={!result}
		>
			{#if result}
				<Check size={18} strokeWidth={3} />
			{:else}
				<X size={18} strokeWidth={3} />
			{/if}
		</span>
	{/if}
</div>

<style>
	.game-card {
		grid-area: 1 / 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: 100%;
		height: 100%;
		min-width: 0;
		gap: var(--space-xs);
		padding: var(--space-sm);
		background-color: var(--color-bg-card);
		border-radius: calc(var(--radius-md) - var(--slot-border, 2px));
		cursor: grab;
		user-select: none;
		position: relative;
		transition:
			background-color var(--transition-fast),
			box-shadow var(--transition-fast),
			opacity var(--transition-fast);
		z-index: 2;
		touch-action: none;
	}
	.game-card:hover {
		background-color: var(--color-bg-card-hover);
	}
	.game-card:active {
		cursor: grabbing;
	}
	/* Обводка всередину: назовні вибір показує слот (.container--picked). */
	.card--selected {
		box-shadow: inset 0 0 0 3px var(--color-accent) !important;
	}
	.card--dragging-orig {
		opacity: 0 !important;
		pointer-events: none;
	}
	.game-card__img-container {
		position: relative;
		width: 100%;
		aspect-ratio: 3 / 4;
		min-height: 0;
	}
	.game-card__img {
		width: 100%;
		height: 100%;
		border-radius: var(--radius-sm);
		background-color: var(--color-bg-panel-dark);
		object-fit: cover;
	}
	.game-card__pop-overlay {
		position: absolute;
		bottom: 0;
		left: 0;
		right: 0;
		padding: 8px 2px 2px;
		background: linear-gradient(transparent, rgba(0, 0, 0, 0.85));
		color: #ffffff;
		font-size: 8px;
		font-weight: var(--font-weight-bold);
		text-align: center;
		border-bottom-left-radius: var(--radius-sm);
		border-bottom-right-radius: var(--radius-sm);
		white-space: nowrap;
		overflow: hidden;
	}
	.game-card__name {
		font-weight: var(--font-weight-bold);
		color: var(--color-text);
		text-shadow: 1px 1px 2px color-mix(in srgb, var(--color-bg-card), transparent 20%);
		text-align: center;
		width: 100%;
		line-height: 1.2;
		flex: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		min-width: 0;
	}
	.game-card__name-text {
		max-width: 100%;
		font-size: calc(var(--font-size-md) * var(--label-scale, 1));
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: var(--label-wrap, nowrap);
		overflow-wrap: var(--label-break, normal);
		hyphens: var(--label-hyphens, manual);
	}
	.game-card__icon {
		position: absolute;
		bottom: -12px;
		left: 50%;
		transform: translateX(-50%);
		width: 24px;
		height: 24px;
		border-radius: 50%;
		display: flex;
		align-items: center;
		justify-content: center;
		color: #ffffff;
		box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
		z-index: 10;
	}
	.game-card__icon--correct {
		background-color: var(--color-success);
	}
	.game-card__icon--wrong {
		background-color: var(--color-error);
	}
</style>
