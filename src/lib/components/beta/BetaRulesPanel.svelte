<script lang="ts">
	import { t, formatFont } from '#lib/i18n/index.ts';
	import { RULES_VERSION } from '#lib/net/rulesVersion.ts';

	let rulesState = $state<'idle' | 'checking' | 'fresh' | 'stale' | 'unknown'>('idle');
	let rulesStamp = $state('');

	async function checkRules() {
		if (rulesState === 'checking') return;
		rulesState = 'checking';
		const { checkLiveRules } = await import('#lib/net/rulesLive.ts');
		const result = await checkLiveRules();
		rulesStamp = result.stamp;
		rulesState = result.state;
	}
</script>

<!--
	ПРАВИЛА ДОСТУПУ — окремий рядок, бо це єдине, чого не видно ні з коду, ні зі
	збірки: вони виконуються на боці Firebase, а викладає їх людина.
-->
<section class="rules-state text-panel">
	<h2 class="rules-state__title">{@html formatFont(t('beta.rulesTitle'))}</h2>
	<p class="rules-state__line" data-testid="beta-rules-state-text">
		{#if rulesState === 'idle'}
			<code class="rules-state__stamp">{RULES_VERSION}</code>
		{:else if rulesState === 'checking'}
			{@html formatFont(t('beta.rulesChecking'))}
		{:else}
			{@html formatFont(
				t(
					rulesState === 'fresh'
						? 'beta.rulesFresh'
						: rulesState === 'stale'
							? 'beta.rulesStale'
							: 'beta.rulesUnknown'
				)
			)}
			<code class="rules-state__stamp">{rulesStamp}</code>
		{/if}
	</p>
	<button
		type="button"
		class="action btn-secondary"
		onclick={checkRules}
		aria-disabled={rulesState === 'checking'}
		data-testid="beta-rules-check-btn"
	>
		{@html formatFont(t('beta.rulesCheck'))}
	</button>
</section>

<style>
	.rules-state {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: var(--space-sm);
		width: 100%;
		max-width: 46rem;
		margin: 0 auto;
	}

	.rules-state__title {
		margin: 0;
		font-size: var(--font-size-sm);
		font-weight: var(--font-weight-bold);
		text-transform: uppercase;
	}

	.rules-state__line {
		margin: 0;
		font-size: var(--font-size-sm);
	}

	/* Штамп — код, і читається він по знаках: рівна ширина обов'язкова. */
	.rules-state__stamp {
		font-family: ui-monospace, monospace;
		font-variant-numeric: tabular-nums;
		padding: 0 4px;
		border-radius: var(--radius-sm);
		background: color-mix(in srgb, var(--color-text), transparent 90%);
	}

	.action {
		display: flex;
		align-items: center;
		gap: 6px;
		min-height: 44px;
		padding: 0 14px;
		border-radius: 6px;
		font: inherit;
	}
</style>
