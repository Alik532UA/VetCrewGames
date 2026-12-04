/**
 * Адаптивне масштабування елементів мобільного лобі (`< 44rem`).
 *
 * На відміну від `fitToViewport` (який змінює `zoom` усієї сторінки і на вузькому
 * екрані впирається в 100% ширини, не маючи куди рости), ця дія підбирає CSS-змінні
 * `--lobby-scale` та `--lobby-cta-scale` для елементів усередині лобі:
 * - якщо елементів забагато (багато гравців, відкритий QR, низький екран) —
 *   зменшує елементи й відступи до `MIN_SCALE`, щоб уникнути скролу;
 * - якщо є вільне місце — збільшує елементи до `MAX_SCALE`, а CTA-кнопку
 *   («Почати гру») збільшує на 50% сильніше (`1 + (scale - 1) * 1.5`).
 */

const MIN_SCALE = 0.74;
const MAX_SCALE = 1.45;
const MOBILE_MAX_WIDTH = 704; // 44rem
const FILL_SHARE = 0.96;
const STEP = 0.02;
const SETTLE_MS = 80;

function roundStep(value: number): number {
	return Math.round(value / STEP) * STEP;
}

export function fitLobbyScale(node: HTMLElement) {
	if (typeof ResizeObserver === 'undefined') return;

	let timer: ReturnType<typeof setTimeout> | null = null;
	let appliedScale = 1;
	let appliedCtaScale = 1;

	function apply(scale: number, ctaScale: number) {
		if (scale !== appliedScale) {
			appliedScale = scale;
			node.style.setProperty('--lobby-scale', String(scale));
		}
		if (ctaScale !== appliedCtaScale) {
			appliedCtaScale = ctaScale;
			node.style.setProperty('--lobby-cta-scale', String(ctaScale));
		}
	}

	function measure() {
		timer = null;

		if (node.clientWidth >= MOBILE_MAX_WIDTH) {
			apply(1, 1);
			return;
		}

		// Міряємо природну висоту вмісту при масштабі 1.
		node.style.setProperty('--lobby-scale', '1');
		node.style.setProperty('--lobby-cta-scale', '1');

		const rect = node.getBoundingClientRect();
		const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
		const parent = node.parentElement;
		const parentStyle = parent ? getComputedStyle(parent) : null;
		let available = Math.max(240, viewportHeight - rect.top - 8);
		if (parent && parentStyle?.position === 'fixed') {
			available = Math.max(
				240,
				parent.clientHeight - parseFloat(parentStyle.paddingTop) - parseFloat(parentStyle.paddingBottom)
			);
		}
		const natural = node.scrollHeight;

		if (natural <= 0) {
			apply(appliedScale, appliedCtaScale);
			return;
		}

		const ratio = (available * FILL_SHARE) / natural;
		let scale = 1;
		if (ratio < 1) {
			scale = Math.max(MIN_SCALE, roundStep(ratio));
		} else if (ratio > 1.04) {
			scale = Math.min(MAX_SCALE, roundStep(ratio));
		}

		const ctaScale = scale > 1 ? roundStep(1 + (scale - 1) * 1.5) : scale;

		// Повертаємо обчислені значення (якщо не змінилися — apply оновить DOM після скидання вище).
		appliedScale = scale;
		appliedCtaScale = ctaScale;
		node.style.setProperty('--lobby-scale', String(scale));
		node.style.setProperty('--lobby-cta-scale', String(ctaScale));
	}

	function schedule() {
		if (timer !== null) clearTimeout(timer);
		timer = setTimeout(measure, SETTLE_MS);
	}

	const observer = new ResizeObserver(schedule);
	observer.observe(node);
	if (node.firstElementChild) observer.observe(node.firstElementChild);
	window.addEventListener('resize', schedule, { passive: true });
	measure();

	return {
		destroy() {
			if (timer !== null) clearTimeout(timer);
			observer.disconnect();
			window.removeEventListener('resize', schedule);
			node.style.removeProperty('--lobby-scale');
			node.style.removeProperty('--lobby-cta-scale');
		}
	};
}
