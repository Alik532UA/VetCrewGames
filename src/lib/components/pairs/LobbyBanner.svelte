<script lang="ts">
	import { CheckCircle2, Clock, Timer, Users } from '@lucide/svelte';
	import { t, formatFont } from '#lib/i18n/index.ts';
	import type { TranslationKey } from '#lib/i18n/translations/uk.ts';

	interface Props {
		statusKey: TranslationKey | null;
		countdownLeft: number | null;
		mobileQrOpen: boolean;
		onStart: () => void;
	}

	let { statusKey, countdownLeft, mobileQrOpen, onStart }: Props = $props();
</script>

{#if mobileQrOpen && statusKey === 'pairs.startWhenReady'}
	<div class="lobby__banner-action">
		<button
			type="button"
			class="btn-primary lobby__banner-start"
			onclick={onStart}
			data-testid="pairs-banner-start-btn"
		>
			{@html formatFont(t('pairs.start'))}
		</button>
	</div>
{:else}
	<div class="lobby__banner" role="status" data-testid="pairs-lobby-status-text">
		<span class="lobby__banner-icon" aria-hidden="true">
			{#if countdownLeft !== null}
				<Timer size={32} />
			{:else if statusKey === 'pairs.needPlayers'}
				<Users size={32} />
			{:else if statusKey === 'pairs.startWhenReady'}
				<CheckCircle2 size={32} />
			{:else}
				<Clock size={32} />
			{/if}
		</span>
		<div class="lobby__banner-content">
			{#if statusKey === null}
				<span class="lobby__banner-lead">{@html formatFont(t('pairs.startingIn'))}</span>
				<b class="lobby__seconds">{countdownLeft}{@html formatFont(t('pairs.seconds'))}</b>
			{:else}
				<span class="lobby__banner-lead">{@html formatFont(t(statusKey))}</span>
			{/if}
		</div>
	</div>
{/if}

<style>
	/* Банер статусу — на самому верху, великий і помітний (вимога A: 1.35rem, акцентна рамка). */
	.lobby__banner {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: var(--space-sm);
		padding: calc(var(--space-sm) * var(--lobby-scale, 1)) calc(var(--space-md) * var(--lobby-scale, 1));
		border-radius: var(--radius-md);
		border: 2px solid var(--color-accent);
		background: color-mix(in srgb, var(--color-bg-panel), var(--color-accent) 12%);
		color: var(--color-text-on-panel);
		box-shadow: var(--shadow-card);
		text-align: center;
		max-width: 46rem;
		margin-inline: auto;
		margin-bottom: calc(var(--space-md) * var(--lobby-scale, 1));
	}

	.lobby__banner-action {
		max-width: 26rem;
		margin-inline: auto;
		margin-bottom: calc(var(--space-md) * var(--lobby-scale, 1));
	}

	.lobby__banner-start {
		max-width: none;
		min-height: calc(50px * var(--lobby-cta-scale, 1));
		padding: calc(var(--space-md) * var(--lobby-cta-scale, 1));
		font-size: calc(var(--font-size-lg) * var(--lobby-cta-scale, 1));
	}

	.lobby__banner-icon {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
		color: var(--color-accent);
	}

	.lobby__banner-content {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: var(--space-xs);
	}

	.lobby__banner-lead {
		font-size: calc(clamp(1rem, 3.5cqi, 1.35rem) * var(--lobby-scale, 1));
		font-weight: var(--font-weight-bold);
		line-height: 1.3;
	}

	/*
	 * Число рівної ширини: без `tabular-nums` рядок сіпається на кожній секунді,
	 * бо «5» і «1» у пропорційному шрифті різної ширини — а сіпається він рівно
	 * тоді, коли на нього дивляться.
	 *
	 * АКЦЕНТ — ТЛОМ, а не кольором тексту. Пара акцент + `--color-text-on-accent` —
	 * та сама, що в кнопки «Почати гру», тобто вже підібрана в кожній темі окремо.
	 */
	.lobby__seconds {
		padding: 0 var(--space-xs);
		border-radius: var(--radius-sm);
		background: var(--color-accent);
		color: var(--color-text-on-accent);
		font-variant-numeric: tabular-nums;
	}
</style>
