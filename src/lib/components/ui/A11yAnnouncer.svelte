<script lang="ts">
	import { announcer } from '#lib/services/announcer.svelte.ts';
</script>

<!-- Прихований живий регіон для допоміжних технологій (Screen Readers) -->
<div
	class="sr-only"
	role="status"
	aria-live={announcer.mode}
	aria-atomic="true"
	data-testid="a11y-announcer-status"
>
	{announcer.message}
</div>

<style>
	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip: rect(0, 0, 0, 0);
		white-space: nowrap;
		border-width: 0;
	}
</style>
