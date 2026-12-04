// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { focusableWithin, focusTrap } from './focusTrap';

function key(node: HTMLElement, shiftKey = false): KeyboardEvent {
	const event = new KeyboardEvent('keydown', {
		key: 'Tab',
		shiftKey,
		bubbles: true,
		cancelable: true
	});
	node.dispatchEvent(event);
	return event;
}

describe('focusTrap', () => {
	it('finds enabled controls and ignores disabled or explicitly untabbable elements', () => {
		const node = document.createElement('section');
		node.innerHTML = `
			<a href="/home">Home</a>
			<button>First</button>
			<button disabled>Disabled</button>
			<input>
			<select></select>
			<textarea></textarea>
			<div tabindex="0"></div>
			<div tabindex="-1"></div>
		`;

		expect(focusableWithin(node)).toEqual([
			node.querySelector('a'),
			node.querySelector('button:not([disabled])'),
			node.querySelector('input'),
			node.querySelector('select'),
			node.querySelector('textarea'),
			node.querySelector('[tabindex="0"]')
		]);
	});

	it('wraps Tab at both ends and restores focus to the connected opener', () => {
		const opener = document.createElement('button');
		const node = document.createElement('section');
		node.tabIndex = -1;
		node.innerHTML = '<button>First</button><button>Middle</button><button>Last</button>';
		document.body.append(opener, node);
		opener.focus();

		const action = focusTrap(node);
		const [first, middle, last] = focusableWithin(node);
		expect(document.activeElement).toBe(first);

		expect(key(first, true).defaultPrevented).toBe(true);
		expect(document.activeElement).toBe(last);
		expect(key(last).defaultPrevented).toBe(true);
		expect(document.activeElement).toBe(first);

		middle?.focus();
		expect(key(middle!).defaultPrevented).toBe(false);
		node.focus();
		expect(key(node, true).defaultPrevented).toBe(true);
		expect(document.activeElement).toBe(last);

		action.destroy();
		expect(document.activeElement).toBe(opener);
		node.remove();
		opener.remove();
	});

	it('keeps focus in an empty trap and does not restore a disconnected opener', () => {
		const opener = document.createElement('button');
		const node = document.createElement('section');
		node.tabIndex = -1;
		document.body.append(opener, node);
		opener.focus();

		const action = focusTrap(node);
		expect(document.activeElement).toBe(node);
		expect(key(node).defaultPrevented).toBe(true);

		opener.remove();
		action.destroy();
		node.remove();
	});
});
