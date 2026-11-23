// @vitest-environment node
import { describe, expect, it, beforeEach } from 'vitest';
import { AnnouncerService } from './announcer.svelte';

describe('AnnouncerService (доступність для екранних рідерів)', () => {
	let service: AnnouncerService;

	beforeEach(() => {
		service = new AnnouncerService();
	});

	it('початковий стан порожній із режимом polite', () => {
		expect(service.message).toBe('');
		expect(service.mode).toBe('polite');
	});

	it('announce встановлює повідомлення та режим за замовчуванням', () => {
		service.announce('Правильну пару знайдено!');
		expect(service.message).toBe('Правильну пару знайдено!');
		expect(service.mode).toBe('polite');
	});

	it('announce підтримує режим assertive', () => {
		service.announce('Час вийшов!', 'assertive');
		expect(service.message).toBe('Час вийшов!');
		expect(service.mode).toBe('assertive');
	});

	it('ігнорує порожні повідомлення', () => {
		service.announce('Повідомлення');
		service.announce('');
		expect(service.message).toBe('Повідомлення');
	});

	it('clear скидає активне повідомлення', () => {
		service.announce('Раунд завершено');
		expect(service.message).toBe('Раунд завершено');
		service.clear();
		expect(service.message).toBe('');
	});
});
