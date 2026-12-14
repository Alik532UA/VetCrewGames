<script lang="ts">
	import { t, formatFont } from '#lib/i18n/index.ts';
	import type { TranslationKey } from '#lib/i18n/translations/uk.ts';
	import type { BetaCheck, Vote } from '#lib/config/betaChecks.ts';
	import { betaProgress } from '#lib/services/betaProgress.svelte.ts';

	/**
	 * Один пункт чеклиста з чотирма кнопками відповіді.
	 *
	 * Чотири, а не «галочка»: середній стан «працює, але дивно» ловить те, що
	 * бінарне «так/ні» округляє до «так», — а саме там і живуть дефекти, які потім
	 * знаходить користувач.
	 */
	interface Props {
		check: BetaCheck;
		/** Номер у списку. Малюється звідси, а не з тексту: розійтися нема чому. */
		index: number;
		/** Українська чи англійська: de та nl показують англійський текст. */
		uk: boolean;
	}

	let { check, index, uk }: Props = $props();

	// Ключ перекладу — ЯВНО, а не складений із назви стану: `t()` типізований
	// повним переліком ключів, і склеєний рядок цю перевірку обходить.
	const VOTES: { vote: Vote; key: 'ok' | 'fail' | 'unclear' | 'skip'; label: TranslationKey }[] = [
		{ vote: 'ok', key: 'ok', label: 'beta.vote.ok' },
		{ vote: 'fail', key: 'fail', label: 'beta.vote.fail' },
		{ vote: 'unclear', key: 'unclear', label: 'beta.vote.unclear' },
		{ vote: 'skip', key: 'skip', label: 'beta.vote.skip' }
	];

	let mine = $derived(betaProgress.voteOf(check.id));
	let stale = $derived(betaProgress.isStale(check.id));
	let text = $derived(uk ? check.text.uk : check.text.en);
	let category = $derived(uk ? check.category.uk : check.category.en);
	let steps = $derived(check.steps ? (uk ? check.steps.uk : check.steps.en) : null);

	/**
	 * Повторне натискання того самого стану знімає позначку — але рахує це
	 * сервіс, а не рядок (§ 3.3, `BETA-VOTE-UNDO`).
	 *
	 * Доти тут стояло `mine === vote ? 'none' : vote`, і `mine` приходив із
	 * `voteOf()`, який версії не дивиться. На позначці З ІНШОЇ ЗБІРКИ це
	 * означало стирання замість перепостановки: підтвердження торішнього
	 * «працює» втрачало його.
	 */
	const press = (vote: Vote) => betaProgress.vote(check.id, vote);

	/**
	 * ДИСКРИМІНАТОР ЛОКАТОРА — з `check.id`, а не з номера в списку.
	 *
	 * **Це вибір ЗА правилом, а не відхилення від нього.** Донедавна
	 * BETA-CHECKLIST радив сталі назви (`beta-check-item`, `beta-vote-ok-btn`), і
	 * тут стояв запис про свідоме відхилення. Канон 9.3 § 5.6
	 * (`BETA-LOCATOR-PER-CHECK`, HIGH) визнав ту пораду помилковою й вимагає саме
	 * того, що зроблено тут; сусідній проєкт, який поради послухався, мусив завести
	 * allowlist «законних дублікатів» із шести імен, аби гейт не червонів.
	 *
	 * Причина початкова й далі чинна: рядок малюється по разу на пункт, тобто на
	 * цій сторінці по 24 рази під однією назвою. Знайшов це рантайм-інваріант
	 * `tests/testid.spec.ts` (§ 1.9.2 канону TESTID-AND-NAMING) — статична
	 * перевірка такого не бачить за визначенням: у ФАЙЛІ кожен локатор
	 * унікальний, а скільки разів компонент відрендерено, джерела не знають.
	 *
	 * І це не теорія: `e2e`-перевірка доступності вже мусила писати `.first()`
	 * із коментарем «`beta-checks-list` тут ТРИ», інакше Playwright падав зі
	 * `strict mode violation` — тобто дублікати вже одного разу вкусили.
	 *
	 * `_` → `-`, бо § 1.2 вимагає kebab-case: id пункту в даних — `common_1`, а
	 * в локаторі стає `common-1`. Заміна повна й однозначна в обидва боки.
	 *
	 * Значення, а не порядковий номер, — прямо за § 1.6: `common-1` переживає
	 * зміну порядку пунктів, а `beta-check-7-item` при вставці нового пункту
	 * починає означати інший рядок.
	 */
	const tid = $derived(check.id.replace(/_/g, '-'));
</script>

<li
	class="row"
	class:row--ok={mine === 'ok'}
	class:row--fail={mine === 'fail'}
	class:row--unclear={mine === 'unclear'}
	class:row--skip={mine === 'skip'}
	data-testid="beta-check-{tid}-item"
>
	<p class="category" data-testid="beta-check-{tid}-category-text">
		{index}. {@html formatFont(category)}
	</p>
	<p class="text" data-testid="beta-check-{tid}-text">{@html formatFont(text)}</p>
	{#if steps && steps.length > 0}
		<ol class="steps" data-testid="beta-check-{tid}-steps-list">
			{#each steps as step, stepIndex (stepIndex)}
				<li class="step">{@html formatFont(step)}</li>
			{/each}
		</ol>
	{/if}
	{#if check.test}
		<p class="test-file" data-testid="beta-check-{tid}-test-text">{check.test}</p>
	{/if}

	<!--
		Голоси — СМУГОЮ, як кожен вибір у застосунку (`.seg-track` у `global.css`), а
		вибраний голос — кольором свого стану, а не акцентом (див. `.vote--active`).
	-->
	<div class="seg-track" role="group" aria-label={t('beta.progress')}>
		{#each VOTES as option (option.vote)}
			<button
				type="button"
				class="seg-item vote--{option.key}"
				class:vote--active={mine === option.vote}
				aria-pressed={mine === option.vote}
				onclick={() => press(option.vote)}
				data-testid="beta-vote-{tid}-{option.key}-btn"
			>
				{@html formatFont(t(option.label))}
			</button>
		{/each}
	</div>

	{#if stale}
		<!-- Теж із `id` пункта (§ 5.6): підказка малюється по разу на кожен пункт,
		     у якого позначка з іншої версії, тобто стала назва тут повторюється
		     рівно так само, як і на самому рядку. -->
		<p class="stale" data-testid="beta-check-{tid}-stale-hint">
			{@html formatFont(t('beta.stale'))}
		</p>
	{/if}
</li>

<style>
	.row {
		--vote-ok: light-dark(#15803d, #22c55e);
		--vote-fail: light-dark(#dc2626, #ef4444);
		--vote-unclear: light-dark(#b45309, #fbbf24);
		--vote-skip: light-dark(#0284c7, #38bdf8);
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding: 10px 12px;
		border: 1px solid var(--color-border);
		border-radius: 8px;
		background-color: var(--color-bg-surface);
	}

	.row.row--ok {
		border-color: var(--vote-ok);
		border-width: 2px;
	}
	.row.row--fail {
		border-color: var(--vote-fail);
		border-width: 2px;
	}
	.row.row--unclear {
		border-color: var(--vote-unclear);
		border-width: 2px;
	}
	.row.row--skip {
		border-color: var(--vote-skip);
		border-width: 2px;
	}

	.category {
		margin: 0;
		font-size: 0.8rem;
		opacity: 0.75;
	}

	.text {
		margin: 0;
		line-height: 1.4;
	}

	.steps {
		margin: 2px 0 0;
		padding-inline-start: 1.4rem;
		display: flex;
		flex-direction: column;
		gap: 2px;
		font-size: 0.9rem;
		line-height: 1.4;
		color: var(--color-text-muted);
	}

	.step {
		margin: 0;
	}

	.test-file {
		margin: 0;
		font-family: ui-monospace, monospace;
		font-size: 0.78rem;
		color: var(--color-text-muted);
		word-break: break-all;
	}

	.vote--ok {
		background-color: color-mix(in srgb, var(--vote-ok) 8%, transparent);
	}
	.vote--fail {
		background-color: color-mix(in srgb, var(--vote-fail) 8%, transparent);
	}
	.vote--unclear {
		background-color: color-mix(in srgb, var(--vote-unclear) 8%, transparent);
	}
	.vote--skip {
		background-color: color-mix(in srgb, var(--vote-skip) 8%, transparent);
	}

	.vote--active {
		font-weight: 700;
	}

	.vote--ok.vote--active {
		box-shadow: inset 0 0 0 4px var(--vote-ok);
		background-color: color-mix(in srgb, var(--vote-ok) 18%, transparent);
		color: var(--color-text-on-panel);
	}

	.vote--fail.vote--active {
		box-shadow: inset 0 0 0 4px var(--vote-fail);
		background-color: color-mix(in srgb, var(--vote-fail) 18%, transparent);
		color: var(--color-text-on-panel);
	}

	.vote--unclear.vote--active {
		box-shadow: inset 0 0 0 4px var(--vote-unclear);
		background-color: color-mix(in srgb, var(--vote-unclear) 18%, transparent);
		color: var(--color-text-on-panel);
	}

	.vote--skip.vote--active {
		box-shadow: inset 0 0 0 4px var(--vote-skip);
		background-color: color-mix(in srgb, var(--vote-skip) 18%, transparent);
		color: var(--color-text-on-panel);
	}

	.stale {
		margin: 0;
		font-size: 0.8rem;
		opacity: 0.7;
	}
</style>
