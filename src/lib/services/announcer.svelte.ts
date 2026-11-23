export type AnnounceMode = 'polite' | 'assertive';

/**
 * Сервіс динамічних оголошень доступності (a11y) для екранних рідерів.
 * Дозволяє ігровим режимам озвучувати результати дій, перемоги та системні події
 * для користувачів із порушенням зору без порушення візуального інтерфейсу.
 */
export class AnnouncerService {
	message = $state<string>('');
	mode = $state<AnnounceMode>('polite');

	/**
	 * Озвучити повідомлення для користувачів screen reader.
	 * @param text Текст повідомлення
	 * @param mode 'polite' (за замовчуванням, чекає закінчення поточної фрази) або 'assertive' (перериває)
	 */
	announce(text: string, mode: AnnounceMode = 'polite'): void {
		if (!text) return;
		this.mode = mode;
		// Якщо повідомлення збігається з попереднім, очищаємо на мить для спрацювання live region
		if (this.message === text) {
			this.message = '';
		}
		this.message = text;
	}

	/**
	 * Очистити поточне повідомлення.
	 */
	clear(): void {
		this.message = '';
	}
}

export const announcer = new AnnouncerService();
