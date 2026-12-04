const LANGUAGE_HOME = /^[a-z]{2,3}(?:-[a-z]{2})?\/$/;
const EXCLUDED_SEGMENTS = /(?:^|\/)(?:online|account|beta-test-checklists)(?:\/|$)/;

export function planOfflineRoutes(rootPath: string, prerendered: readonly string[]) {
	const prefix = `${rootPath}/`;
	const starts = [
		prefix,
		...prerendered.filter((path) => {
			if (!path.startsWith(prefix)) return false;
			return LANGUAGE_HOME.test(path.slice(prefix.length));
		})
	];
	const languageRoots = new Set(starts.slice(1).map((path) => path.slice(prefix.length, -1)));

	function isOfflineGameRoute(path: string): boolean {
		if (!path.startsWith(prefix)) return false;
		const relative = path.slice(prefix.length);
		if (!relative) return false;
		if (languageRoots.has(relative.split('/')[0])) return false;
		return !EXCLUDED_SEGMENTS.test(relative);
	}

	return { starts, isOfflineGameRoute };
}
