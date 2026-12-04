import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';

vi.mock('#lib/i18n/index.ts', () => ({
	t: (key: string) => key,
	td: (key: string) => key,
	formatFont: (s: string) => s
}));
vi.mock('#lib/services/settings.svelte', () => ({ settings: { locale: 'uk', font: 'default' } }));

const { default: PairsAway } = await import('./PairsAway.svelte');

afterEach(() => cleanup());

const member = { uid: 'u2', name: 'Хитра Лисиця', role: 'player' as const, order: 2 };

describe('вікно очікування «Знайди пару» (PairsAway)', () => {
	it('показує нікнейм зниклого гравця, таймер на 10 с, блокує дії до 0 і дозволяє вихід одразу', async () => {
		const onContinueWithout = vi.fn();
		const onEnd = vi.fn();
		const onLeave = vi.fn();

		render(PairsAway, {
			props: {
				member,
				secondsLeft: 10,
				canAct: true,
				canContinueWithout: false,
				canEnd: false,
				onContinueWithout,
				onEnd,
				onLeave
			}
		});

		expect(screen.getByTestId('pairs-away-u2-item').textContent).toContain('Хитра Лисиця');
		expect(screen.getByTestId('pairs-away-timer-value').textContent).toBe('10');
		expect((screen.getByTestId('pairs-away-continue-btn') as HTMLButtonElement).disabled).toBe(true);
		expect((screen.getByTestId('pairs-away-end-btn') as HTMLButtonElement).disabled).toBe(true);

		const leaveBtn = screen.getByTestId('pairs-away-leave-btn') as HTMLButtonElement;
		expect(leaveBtn.disabled).toBe(false);
		await fireEvent.click(leaveBtn);
		expect(onLeave).toHaveBeenCalledTimes(1);
	});

	it('після завершення 10 с розблоковує кнопки «Продовжити без гравця» та «Завершити»', async () => {
		const onContinueWithout = vi.fn();
		const onEnd = vi.fn();

		render(PairsAway, {
			props: {
				member,
				secondsLeft: 0,
				canAct: true,
				canContinueWithout: true,
				canEnd: true,
				onContinueWithout,
				onEnd,
				onLeave: vi.fn()
			}
		});

		expect(screen.queryByTestId('pairs-away-timer-value')).toBeNull();
		const continueBtn = screen.getByTestId('pairs-away-continue-btn') as HTMLButtonElement;
		const endBtn = screen.getByTestId('pairs-away-end-btn') as HTMLButtonElement;
		expect(continueBtn.disabled).toBe(false);
		expect(endBtn.disabled).toBe(false);

		await fireEvent.click(continueBtn);
		await fireEvent.click(endBtn);
		expect(onContinueWithout).toHaveBeenCalledTimes(1);
		expect(onEnd).toHaveBeenCalledTimes(1);
	});
});
