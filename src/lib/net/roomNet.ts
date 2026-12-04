import type { NewRoom } from './rtdbRoom';
import type { Member, MemberPatch, RoomEntry, RoomInfo, RoomTransport } from './roomTypes';
import { startRoomBeat } from './roomBeat';
import { checkLiveRules } from './rulesLive';

/**
 * УСЕ, ЩО СЕСІЇ КІМНАТИ ПОТРІБНО ВІД МЕРЕЖІ, — одним інтерфейсом.
 *
 * Доти обидві сторінки спільної гри кликали мережу напряму, і тому їхня
 * оркестровка — вхід, присутність, перелік, відлік, нагорода, дії господаря — не
 * мала жодного тесту: без бази її нема на чому перевірити (аудит 2026-09-23).
 * `RoomSession` бере мережу з цього інтерфейсу, і тест підставляє кімнату в
 * памʼяті.
 *
 * НЕ ВСЕ: три дороги йдуть повз нього, і це названо, а не сховано (аудит
 * 2026-09-25). Оголошення переїзду в іншу гру пише в стару кімнату
 * `RoomPlace.announce` → `utils/crossGame` → `rtdbRoom.announceNext`; своя покинута
 * кімната закривається зі списку `LobbyFeed.close`; вихід назовсім зі смуги
 * «вас чекають» — `net/leave.ts`. Жодна з них не частина сесії кімнати, тож і
 * тест сесії їх не бере; їх перевіряють свої тести.
 *
 * Модулі мережі — ДИНАМІЧНИМИ імпортами: SDK бази не мусить лежати в першому
 * завантаженні сторінки. Крім звірки правил (`rulesLive`, пів кілобайта без SDK):
 * вона потрібна саме тоді, коли на сервері вже інша збірка, — а динамічний імпорт
 * її шматка в ту мить падав би 404 (аудит 2026-09-26).
 */
export interface RoomNet {
	createRoom(options: NewRoom): Promise<string>;
	/** Зайти або повернутися (`RoomEntry`: роль новачка, підпис, позначка екрана). */
	joinRoom(code: string, entry: RoomEntry): Promise<void>;
	/** Змінити у своєму рядку складу роль чи аватарку — без нового входу. */
	updateMe(code: string, patch: MemberPatch): Promise<void>;
	peekRoom(code: string): Promise<RoomInfo | null>;
	/** Склад кімнати до входу; `null` — кімнати немає (`rtdbRoom.peekMembers`). */
	peekMembers(code: string): Promise<Member[] | null>;
	roomTransport(code: string): Promise<RoomTransport>;
	closeRoom(code: string): Promise<void>;
	/** Явний вихід учасника з кімнати (`members/{uid}` + власний індекс). */
	leaveRoom?(code: string): Promise<void>;
	/** Хто я в базі — `uid` сесії. */
	me(): Promise<string>;
	trackPresence(code: string): Promise<() => void>;
	watchPresence(code: string, onChange: (online: string[]) => void): Promise<() => void>;
	watchConnected(onChange: (connected: boolean) => void): Promise<() => void>;
	/** Серцебиття кімнати, поки вона на екрані, — транспортом самої кімнати. */
	beat(transport: RoomTransport): () => void;
	/** Чи діють у базі ті самі правила, що лежать у цій збірці (`net/rulesLive.ts`). */
	checkRules(): Promise<'fresh' | 'stale' | 'unknown'>;
}

/** Справжня мережа. */
export const liveNet: RoomNet = {
	createRoom: async (options) => (await import('./rtdbRoom')).createRoom(options),
	joinRoom: async (code, entry) => (await import('./rtdbRoom')).joinRoom(code, entry),
	updateMe: async (code, patch) => (await import('./rtdbRoom')).updateMe(code, patch),
	peekRoom: async (code) => (await import('./rtdbRoom')).peekRoom(code),
	peekMembers: async (code) => (await import('./rtdbRoom')).peekMembers(code),
	roomTransport: async (code) => (await import('./rtdbRoom')).roomTransport(code),
	closeRoom: async (code) => (await import('./rtdbRoom')).closeRoom(code),
	leaveRoom: async (code) => (await import('./leave')).leaveRoom(code),
	me: async () => (await (await import('./firebase')).connect()).uid,
	trackPresence: async (code) => (await import('./presence')).trackPresence(code),
	watchPresence: async (code, onChange) =>
		(await import('./presence')).watchPresence(code, onChange),
	watchConnected: async (onChange) => (await import('./presence')).watchConnected(onChange),
	beat: (transport) => startRoomBeat(transport),
	checkRules: async () => (await checkLiveRules()).state
};
