import { fitZoom, FILL_SHARE, SLACK_PX, ZOOM_STEP } from './fitZoom';

/**
 * Адаптивне масштабування елементів мобільного лобі та вікна підсумків (`< 44rem`).
 *
 * На відміну від `fitToViewport` (який змінює `zoom` усієї сторінки і на вузькому
 * екрані впирається в 100% ширини, не маючи куди рости), ця дія підбирає CSS-змінні
 * `--lobby-scale` та `--lobby-cta-scale` для елементів усередині контейнера:
 * - якщо елементів забагато — зменшує до `MIN_SCALE`, щоб уникнути скролу;
 * - якщо є вільне місце — збільшує елементи до `MAX_SCALE`, а CTA-кнопку
 *   збільшує на 50% сильніше (`1 + (scale - 1) * 1.5`).
 *
 * ## Чому не виникає нескінченного циклу (аналогічно `fitToViewport` + `fitZoom`)
 *
 * 1. `ResizeObserver` стежить ТІЛЬКИ за розміром зовнішнього контейнера (`parentElement`),
 *    а НЕ за самим `node` чи його дітьми — тобто зміна `--lobby-scale` ніколи не будить
 *    спостерігача знову.
 * 2. `MutationObserver` стежить за додаванням/видаленням вузлів (`childList`, без
 *    `attributes`), тому запис `style.setProperty` не запускає перерахунок.
 * 3. `fitZoom` дає крок 2% і асиметричну мертву зону (`GROW_BAND`), а за потреби
 *    синхронно відкочує масштаб униз, якщо на більшому кеглі рядок перенісся.
 */

const MIN_SCALE = 0.74;
const MAX_SCALE = 1.45;
const MOBILE_MAX_WIDTH = 704; // 44rem
const SETTLE_MS = 140;

function roundStep(value: number): number {
	return Number((Math.round(value / ZOOM_STEP) * ZOOM_STEP).toFixed(4));
}

function ctaFor(scale: number): number {
	return scale > 1 ? roundStep(1 + (scale - 1) * 1.5) : scale;
}

export function fitLobbyScale(node: HTMLElement) {
	if (typeof ResizeObserver === 'undefined') return;

	let timer: ReturnType<typeof setTimeout> | null = null;
	let appliedScale = 1;
	let appliedCtaScale = 1;

	function setVars(scale: number, ctaScale: number) {
		node.style.setProperty('--lobby-scale', String(scale));
		node.style.setProperty('--lobby-cta-scale', String(ctaScale));
	}

	function availableHeight(): number {
		const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
		const parent = node.parentElement;
		const parentStyle = parent ? getComputedStyle(parent) : null;
		if (parent && parentStyle?.position === 'fixed') {
			return Math.max(
				240,
				parent.clientHeight - parseFloat(parentStyle.paddingTop) - parseFloat(parentStyle.paddingBottom)
			);
		}
		const rect = node.getBoundingClientRect();
		return Math.max(240, viewportHeight - rect.top - 8);
	}

	function measure() {
		timer = null;

		if (node.clientWidth >= MOBILE_MAX_WIDTH) {
			if (appliedScale !== 1 || appliedCtaScale !== 1) {
				appliedScale = 1;
				appliedCtaScale = 1;
				setVars(1, 1);
			}
			return;
		}

		// Міряємо природну висоту вмісту при масштабі 1 в одному такті.
		setVars(1, 1);
		const available = availableHeight();
		const natural = node.scrollHeight;

		if (natural <= 0) {
			setVars(appliedScale, appliedCtaScale);
			return;
		}

		let next = fitZoom(natural, available, appliedScale, MAX_SCALE, MIN_SCALE, FILL_SHARE);
		let nextCta = ctaFor(next);

		if (next === appliedScale) {
			setVars(appliedScale, appliedCtaScale);
			return;
		}

		// Якщо на більшому кеглі кнопка чи імʼя перенеслися в 2 рядки й висота перевищила
		// доступну — синхронно зменшуємо крок до першого масштабу, що вміщається.
		setVars(next, nextCta);
		for (let guard = 0; guard < 12 && next > MIN_SCALE && node.scrollHeight > available + SLACK_PX; guard++) {
			next = Math.max(MIN_SCALE, roundStep(next - ZOOM_STEP));
			nextCta = ctaFor(next);
			setVars(next, nextCta);
		}

		appliedScale = next;
		appliedCtaScale = nextCta;
	}

	function schedule() {
		if (timer !== null) clearTimeout(timer);
		timer = setTimeout(measure, SETTLE_MS);
	}

	// Спостерігаємо за ЗОВНІШНІМ контейнером і складом DOM, а не за самим `node` (без циклу).
	const observer = new ResizeObserver(schedule);
	if (node.parentElement) observer.observe(node.parentElement);

	const structure = new MutationObserver(schedule);
	structure.observe(node, { childList: true, subtree: true });

	window.addEventListener('resize', schedule, { passive: true });
	measure();

	return {
		destroy() {
			if (timer !== null) clearTimeout(timer);
			observer.disconnect();
			structure.disconnect();
			window.removeEventListener('resize', schedule);
			node.style.removeProperty('--lobby-scale');
			node.style.removeProperty('--lobby-cta-scale');
		}
	};
}
