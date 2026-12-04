<script lang="ts">
	import { scale } from 'svelte/transition';
	import { t, formatFont } from '#lib/i18n/index.ts';
	import { motionMs } from '#lib/utils/transitions.ts';
	import type { Member } from '#lib/net/roomTypes.ts';
	import Flag from '#lib/components/ui/Flag.svelte';
	import Avatar from '#lib/components/ui/Avatar.svelte';
	import GameDialog from '#lib/components/ui/GameDialog.svelte';

	/**
	 * ВІКНО ОЧІКУВАННЯ У «ЗНАЙДИ ПАРУ»: хто зник у свою чергу, таймер 10 с,
	 * і дії — продовжити без гравця, завершити партію або вийти одразу.
	 */
	interface Props {
		member: Member;
		secondsLeft: number;
		canAct: boolean;
		canContinueWithout: boolean;
		canEnd: boolean;
		onContinueWithout: () => void;
		onEnd: () => void;
		onLeave: () => void;
	}

	let {
		member,
		secondsLeft,
		canAct,
		canContinueWithout,
		canEnd,
		onContinueWithout,
		onEnd,
		onLeave
	}: Props = $props();
</script>

<GameDialog testId="pairs-away-backdrop" animate>
	<section
		class="away text-panel fill fill-window"
		role="status"
		data-testid="pairs-away-panel"
		transition:scale|global={{ start: 0.96, duration: motionMs(220) }}
	>
		<h2 class="away__title">{@html formatFont(t('pairs.awayTitle'))}</h2>

		<div class="away__who" data-testid="pairs-away-{member.uid}-item">
			<Avatar avatar={member.avatar} size={56} showDefault />
			<span class="away__name">
				<Flag code={member.country} height={19} />
				{member.name}
			</span>
		</div>

		<p class="away__desc">{@html formatFont(t('pairs.awayDesc'))}</p>

		{#if secondsLeft > 0}
			<b class="away__timer" data-testid="pairs-away-timer-value">{secondsLeft}</b>
		{/if}

		<div class="away__actions">
			{#if canAct}
				<button
					type="button"
					class="btn-accent away__btn"
					disabled={!canContinueWithout}
					onclick={onContinueWithout}
					data-testid="pairs-away-continue-btn"
				>
					{@html formatFont(t('pairs.continueWithout'))}
					{#if secondsLeft > 0}
						<span>({secondsLeft} {@html formatFont(t('pairs.seconds'))})</span>
					{/if}
				</button>
				<button
					type="button"
					class="btn-secondary away__btn"
					disabled={!canEnd}
					onclick={onEnd}
					data-testid="pairs-away-end-btn"
				>
					{@html formatFont(t('pairs.endMatch'))}
					{#if secondsLeft > 0}
						<span>({secondsLeft} {@html formatFont(t('pairs.seconds'))})</span>
					{/if}
				</button>
			{/if}
			<button
				type="button"
				class="btn-secondary away__btn"
				onclick={onLeave}
				data-testid="pairs-away-leave-btn"
			>
				{@html formatFont(t('pairs.leaveRoom'))}
			</button>
		</div>
	</section>
</GameDialog>

<style>
	.away {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--space-md);
		padding: var(--space-lg);
		overflow-y: auto;
		text-align: center;
	}

	.away__title {
		margin: 0;
		font-size: var(--font-size-2xl);
		font-weight: var(--font-weight-bold);
		color: var(--color-text-on-panel);
	}

	.away__who {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--space-sm);
		--avatar-box: calc(var(--fill-u) * 3.5);
	}

	.away__who :global(.flag) {
		width: auto;
		height: calc(var(--fill-u) * 1.2);
	}

	.away__name {
		display: inline-flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: var(--space-xs);
		font-size: var(--font-size-xl);
		font-weight: var(--font-weight-bold);
		color: var(--color-text-on-panel);
		overflow-wrap: anywhere;
	}

	.away__desc {
		margin: 0;
		max-width: 34ch;
		font-size: var(--font-size-md);
		line-height: 1.4;
		color: var(--color-text-on-panel);
	}

	.away__timer {
		font-size: calc(var(--fill-u) * 3.5);
		line-height: 1;
		font-variant-numeric: tabular-nums;
		color: var(--color-text-on-panel);
	}

	.away__actions {
		display: flex;
		flex-direction: column;
		gap: var(--space-sm);
		width: min(100%, calc(var(--fill-u) * 22));
	}

	.away__btn {
		min-height: max(44px, calc(var(--fill-u) * 2.75));
		padding: var(--space-xs) var(--space-md);
		border-radius: var(--radius-sm);
		font: inherit;
		font-size: var(--font-size-md);
		font-weight: var(--font-weight-bold);
		font-variant-numeric: tabular-nums;
	}

	.away__btn:disabled {
		background: var(--color-disabled);
		color: var(--color-disabled-text);
		border-color: transparent;
		box-shadow: none;
		cursor: not-allowed;
	}
</style>
