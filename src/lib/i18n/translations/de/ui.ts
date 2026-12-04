export const ui = {
	// App
	'app.title': 'Vet Crew Games',
	// Steht in der Meta-Beschreibung und in Link-Vorschauen — muss also als
	// eigenständiger Satz lesbar sein, nicht als Bedienoberfläche.
	'app.description':
		'Kostenlose Lernspiele über Tiere: Prüfe, was du darüber weißt, was sie fressen, wie viele noch übrig sind und welche Mythen sich hartnäckig halten. Entstanden zur Unterstützung des Tierschutzes.',

	// Hauptmenü
	'menu.title': 'Vet Crew Games',
	'menu.game.feeding': 'Was fressen sie?',
	'menu.game.memory': 'Finde das Paar',
	'menu.game.random': 'Zufälliges Spiel',
	'menu.reserve': 'Schutzgebiet',
	'menu.quiz': 'Quiz',
	'account.title': 'Konto',
	'pairs.friendsRooms': 'Räume von Freunden',
	'quiz.otherGame': 'Dieser Raum ist für ein anderes Spiel.',

	// Die drei Einträge sind für das Quiz und für „Finde das Paar“ dieselben —
	// nur das Ziel von „Spielen“ unterscheidet sich.
	'menu.play': 'Spielen',
	'menu.playOnline': 'Online spielen',
	'problem.offline':
		'Keine Verbindung zum Spielserver. Prüfe dein Internet und versuche es noch einmal.',
	'problem.reload':
		'Eine neue Version des Spiels ist erschienen, und diese Seite ist noch die alte. Lade die Seite neu, dann klappt alles.',
	'problem.mismatch':
		'Die Serverregeln sind schon neuer als diese Seite: Das Spiel wird gerade aktualisiert. Lade die Seite in ein paar Minuten neu, und klappt es dann immer noch nicht, schreib dem Entwickler.',
	'problem.rules':
		'Die neuen Datenbankregeln sind noch nicht in Firebase veröffentlicht: Diese Version des Spiels erwartet andere Regeln als die, die jetzt auf dem Server gelten. Ein neuer Versuch hilft nicht — zuerst müssen die Regeln veröffentlicht werden.',
	'problem.code':
		'Das ist ein Fehler im Code des Spiels — ein neuer Versuch behebt ihn nicht. Bitte wende dich an den Entwickler: Kopiere den Bericht und schick ihn in deiner Nachricht mit.',
	'problem.emulator':
		'Der lokale Firebase-Emulator antwortet nicht: Der Dev-Build spricht mit ihm, nicht mit der echten Datenbank. Starte im Terminal npm run emulators — und läuft er schon, starte ihn neu.',
	'problem.copyReport': 'Bericht kopieren',
	'problem.copied': 'Bericht kopiert',
	'problem.contact': 'Entwickler kontaktieren',
	'problem.contactHint':
		'Schreib über einen Messenger deiner Wahl und füge dort den kopierten Bericht ein.',
	'problem.writeVia': 'Dem Entwickler schreiben über',
	'online.searchBusy':
		'Während die automatische Suche läuft, geht sonst nichts – brich die Suche zuerst ab.',
	'online.search': 'Automatische Suche',
	'online.searchGames': 'Was wir spielen',
	'online.searchLast': 'Mindestens ein Spiel muss eingeschaltet bleiben',
	'online.searchHint':
		'Wir finden einen Gegner in einem der gewählten Spiele – und wenn gerade niemand da ist, warten wir, bis jemand kommt.',
	'online.searching': 'Suche nach einem Spieler…',
	'online.waiting':
		'Warten auf einen Spieler. Sobald jemand eines der gewählten Spiele sucht, landet ihr im selben Raum.',
	'online.found': 'Spieler gefunden – verbinde…',
	'online.searchCancel': 'Abbrechen',
	'online.createTitle': 'Neuer Raum:',
	'online.everyoneHint': 'Der Raum erscheint in der Liste, und jeder kann beitreten.',
	'online.friendsHint':
		'Der Raum steht nicht in der Liste: Beitreten kann man nur mit dem Code, den du schickst.',
	'online.back': 'Zurück',
	'online.join': 'Beitreten',
	'online.opening': 'Raum wird geöffnet…',
	'online.searchGo': 'Suchen',
	'online.searchLead': 'Wir finden einen Gegner für dich',
	'online.createLead': 'Für alle oder nur für Freunde',
	'online.joinLead': 'Mit dem Code, den du bekommen hast',
	'online.codeFull': 'Gib den vollständigen Raumcode ein.',
	'online.keypad': 'Ziffern des Raumcodes',
	'online.keyErase': 'Letzte Ziffer löschen',

	// Gemeinsame Runde von Finde ein Paar: Lobby, Rolle, Zug.
	'pairs.won': 'Gewonnen',
	'pairs.draw': 'Unentschieden',
	'pairs.rematch': 'Nochmal spielen',
	'pairs.closeRoom': 'Raum schließen',
	'pairs.showCards': 'Karten ansehen',
	'pairs.showResult': 'Ergebnis',
	'room.playPairs': '„Finde das Paar“ spielen',
	'room.playQuiz': '„Quiz“ spielen',
	'room.goNext': 'Zum neuen Raum',
	'room.nextPairs': 'Der Gastgeber hat einen neuen Raum für „Finde das Paar“ eröffnet.',
	'room.nextQuiz': 'Der Gastgeber hat einen neuen Raum für „Quiz“ eröffnet.',
	'pairs.actionFailed': 'Der Server hat diese Aktion abgelehnt.',
	'pairs.youLead': 'Der Gastgeber ist gegangen – jetzt leitest du die Partie.',
	'pairs.createRoom': 'Raum erstellen',
	'pairs.roomCode': 'Raumcode',
	'pairs.qrHint': 'Kamera darauf richten, um beizutreten',
	'pairs.qrLabel': 'QR-Code für diesen Raum',
	'pairs.copyLink': 'Link kopieren',
	'pairs.linkCopied': 'Link kopiert!',
	'pairs.showQr': 'QR-Code anzeigen',
	'pairs.hideQr': 'QR-Code verbergen',
	'pairs.yourName': 'Wie heißt du?',
	'pairs.rolePlayer': 'Spieler',
	'pairs.roleSpectator': 'Zuschauer',
	'pairs.start': 'Spiel starten',
	'pairs.startWhenReady': 'Drücken Sie „Partie starten“, wenn Sie bereit sind.',
	'pairs.needPlayers': 'Es braucht mindestens zwei Spieler.',
	'pairs.waitingHost': 'Warten, bis der Gastgeber startet.',
	'pairs.yourTurn': 'Du bist dran',
	'pairs.waitingFor': 'Am Zug',
	'pairs.noRoom': 'Diesen Raum gibt es nicht.',
	'pairs.oldVersion': 'Das Spiel wurde aktualisiert. Ladet die Seite neu — beide.',
	'pairs.roomClosed': 'Der Raum wurde geschlossen – die Partie ist vorbei.',
	'pairs.roomLost': 'Der Raum ist nicht mehr erreichbar – tritt ihm erneut bei.',
	'pairs.removed': 'Der Gastgeber hat dich aus dem Raum entfernt.',
	'pairs.offline': 'Keine Verbindung zum Server – wir warten, bis sie zurück ist.',
	'pairs.rulesChanged':
		'Die Serverregeln wurden aktualisiert und diese Seite ist veraltet, deshalb gehen Züge nicht durch. Lade die Seite neu – die Partie geht an derselben Stelle weiter.',
	'pairs.newBuild':
		'Eine neue Version des Spiels ist da – lade die Seite neu. Der Raum, in dem du warst, öffnet sich wieder, sofern sich die Spielregeln nicht geändert haben.',
	'pairs.reload': 'Seite neu laden',
	'pairs.noLead':
		'Der Gastgeber ist weg, und niemand hier kann die Leitung übernehmen. Du kannst den Raum verlassen oder einen neuen erstellen.',
	'pairs.leaveRoom': 'Raum verlassen',
	'pairs.playNext': 'In der nächsten Partie mitspielen',
	'pairs.roomOlder':
		'Diese Partie wurde in einer älteren Version gestartet. Erstelle einen neuen Raum.',
	'pairs.roomFull': 'Der Raum ist voll – es sind schon zwölf Teilnehmende drin.',
	'pairs.opponentGone': 'Die Gegenseite spielt schon lange nicht.',
	'pairs.takeTurn': 'Zug übernehmen',
	'pairs.turnTimer': 'Zugzeit',
	'pairs.away': 'keine Verbindung',
	'pairs.awayTitle': 'Warten auf den Spieler',
	'pairs.awayDesc': 'Verbindung zum Spieler unterbrochen — das Spiel ist pausiert, vielleicht kehrt er zurück.',
	'pairs.playerReturned': 'Spieler {name} ist zurück im Spiel.',
	'pairs.continueWithout': 'Ohne Spieler weiterspielen',
	'pairs.yieldIn': 'Zug übernehmen in',
	'pairs.endMatch': 'Partie beenden',
	'pairs.endedEarly': 'Die Partie wurde vorzeitig beendet: der Gegner kam nicht zurück.',
	'pairs.resume': 'Partie fortsetzen',
	'pairs.resumeHint': 'Die Partie läuft noch, und Sie sind dabei.',
	'pairs.resumeOne': 'Zurück',
	'pairs.otherName': 'Anderer Name',
	'pairs.avatarChange': 'Avatar ändern',
	'pairs.avatarDone': 'Fertig',
	'pairs.myAvatar': 'Ihr Avatar',
	'pairs.inviteTitle': 'Sie sind eingeladen in Raum',
	'pairs.inviteHint':
		'So sehen Sie die anderen. Ändern können Sie das jetzt oder später in der Lobby.',
	'pairs.inviteJoin': 'Beitreten',
	'pairs.inviteBack': 'Zur Raumliste',
	'pairs.inviteAvatarTaken':
		'Ein anderer Spieler hier hat diesen Avatar schon. Wählen Sie einen anderen – oder treten Sie so bei, dann bekommen Sie einen freien.',
	'pairs.avatarReplaced':
		'Ein anderer Spieler in diesem Raum hat schon Ihren Avatar – Sie haben einen anderen bekommen. Ändern können Sie ihn in der Lobby.',
	'pairs.nickname': 'Spitzname',
	'pairs.country': 'Flagge',
	/* Name für den Code `xr` — ISO kennt diese Einheit nicht, siehe `OWN_COUNTRY_NAMES`. */
	'country.xr': 'Russisches Freiwilligenkorps',
	'pairs.countryNone': 'Ohne Flagge',
	'pairs.you': 'Sie',
	'pairs.myRole': 'Ihre Rolle',
	'pairs.visibility': 'Wer darf beitreten',
	'pairs.friendsOnly': 'Nur Freunde',
	'pairs.everyone': 'Für alle',
	'pairs.rooms': 'Räume',
	'pairs.noRooms': 'Noch keine offenen Räume',
	'pairs.noRoomsHint': 'Erstelle einen — er erscheint hier bei allen, die diese Seite offen haben.',
	'pairs.players': 'Spieler',
	'pairs.enter': 'Beitreten',
	'pairs.shownNewest': 'Neueste angezeigt — es gibt weitere',
	'pairs.startingIn': 'Start in',
	'pairs.seconds': 's',
	'pairs.roomsUnavailable':
		'Die Raumliste ist nicht verfügbar. Beitreten per Code und Raum erstellen gehen weiter.',

	// Team-Namen: Adjektiv + Tier. GANZE Phrasen; starke Deklination ohne Artikel
	// (m -er, f -e, n -es) — siehe `config/crewNames.ts`.
	'menu.game.population': 'Wer ist häufiger?',
	'menu.game.habitat': 'Wo leben sie?',
	'menu.game.mythbusters': 'Fakt oder Mythos?',
	'menu.game.family': 'Wer gehört zu einer anderen Familie?',
	'menu.link.vetcrew': 'Vet Crew',
	'menu.link.order': 'Spiel, App oder Website bestellen',

	// Allgemein
	'common.skipLink': 'Zum Hauptinhalt springen',
	'common.check': 'Prüfen',
	// Die Bezeichnungen für Ukrainisch und Englisch gibt SCROLLBAR-v8 § 2.2.1
	// vor, damit zwei Websites auf demselben Paket dasselbe gleich nennen. Für
	// Deutsch und Niederländisch sagt der Kanon nichts — hier steht die
	// sinngemäße Entsprechung.
	'scrollbar.title': 'Bildlaufleiste',
	'scrollbar.standard': 'Standard',
	'scrollbar.custom': 'Eigene',
	'memory.title': 'Finde das Paar',
	'memory.card': 'Karte',
	'memory.prompt': 'Decke immer zwei Karten auf. Gleiche Paare bleiben offen liegen.',
	'memory.you': 'Du',
	'memory.rival': 'Gegner',
	'memory.moves': 'Züge',
	'memory.resized':
		'Die Bildschirmgröße hat sich geändert. Die Auslage blieb so, wie die Partie begann.',
	'memory.relayout': 'Neu austeilen',
	'memory.found': 'Gefunden',
	'memory.turn': 'Am Zug',
	'common.playAgain': 'Nochmal spielen',
	'common.next': 'Weiter',
	'common.back': 'Zurück',
	'common.mainMenu': 'Hauptmenü',
	'common.close': 'Schließen',
	'common.correct': 'Richtig!',
	'common.incorrect': 'Falsch!',
	'common.gameOver': 'Spiel vorbei!',
	'common.yourScore': 'Dein Ergebnis:',
	'common.maxScore': 'Maximum in dieser Runde',
	'common.paste': 'Einfügen',
	'common.copy': 'Kopieren',
	'common.clear': 'Löschen',
	'common.copied': 'Kopiert',
	'common.pasteDenied':
		'Der Browser hat die Zwischenablage nicht freigegeben. Bitte von Hand einfügen: Strg+V.',
	'common.copyDenied':
		'Der Browser hat das Schreiben in die Zwischenablage verweigert. Bitte von Hand kopieren: Strg+C.',

	// Beschriftungen der Symbolschaltflächen in der Kopfzeile: kein Text auf dem
	// Bildschirm, sondern das, was ein Screenreader vorliest — genau deshalb
	// gehören sie ins Wörterbuch (ACCESSIBILITY-v8 § 4.1). Verb zuerst, damit es
	// sich wie eine Handlung liest.
	'header.toggleTheme': 'Design wechseln',
	'header.toggleLocale': 'Sprache wechseln',
	'header.searchLocale': 'Sprache suchen…',
	'header.emptyLanguages': 'Keine Sprachen gefunden',
	'header.toggleFullscreen': 'Vollbild einschalten',
	'header.exitFullscreen': 'Vollbild beenden',
	'header.score': 'Gesamtpunktzahl',

	// Schalter für Einzeltasten-Kürzel (WCAG SC 2.1.4, Stufe A).
	'header.shortcutsOn': 'Tastenkürzel ausschalten',
	'header.shortcutsOff': 'Tastenkürzel einschalten',

	// Die Namen der Designs stehen als Text auf dem Bildschirm, nicht als
	// Vorlesetext: Sie sind die Einträge einer Liste. Benannt nach dem, was man
	// sieht — „orange-purple“ sagt niemandem etwas, „Herbst“ sagt alles.
	'theme.dark': 'Dunkler Wald',
	'theme.light-green': 'Sonniger Garten',
	'theme.winter': 'Winterwunder',
	'theme.orange-purple': 'Magischer Sonnenuntergang',

	// Schaltfläche für den Protokollbericht, im Betrieb per Debug-Modus aktiv.
	'debug.copyLogs': 'Protokollbericht kopieren',
	'debug.copyFailed': 'Kopieren fehlgeschlagen. Markiere den Text und kopiere ihn von Hand:',

	// Fehler
	'error.title': 'Etwas ist schiefgelaufen',
	'error.message': 'Ein unerwarteter Fehler ist aufgetreten. Bitte versuche es erneut.',
	'error.retry': 'Erneut versuchen',
	'error.goHome': 'Zur Startseite',
	// Beta-Checkliste. Die Punkte selbst liegen in `src/lib/config/beta/`.
	'beta.title': 'Beta-Test',
	'beta.intro':
		'Eine Liste von Dingen, die geprüft werden sollten. Markiere die Punkte, kopiere am Ende den Bericht und schicke ihn uns.',
	'beta.progress': 'In dieser Version markiert',
	'beta.vote.none': 'Nicht geprüft',
	'beta.vote.fail': 'Funktioniert nicht',
	'beta.vote.unclear': 'Unklar',
	'beta.vote.weird': 'Funktioniert, aber seltsam',
	'beta.vote.ok': 'Funktioniert',
	'beta.vote.skip': 'Überspringen',
	'beta.coverage.manual': 'Nur Menschen',
	'beta.coverage.testable': 'Noch kein automatischer Test',
	'beta.coverage.covered': 'Von einem Test abgedeckt',
	'beta.coverage.manualHint': 'Das prüft keine Maschine — hier brauchen wir deine Augen.',
	'beta.coverage.testableHint':
		'Das ließe sich automatisch prüfen, aber so eine Prüfung gibt es noch nicht.',
	'beta.coverage.coveredHint':
		'Hier schaut schon ein automatischer Test hin. Findest du hier einen Fehler, dann irrt der Test — und das ist besonders wertvoll.',
	'beta.stale': 'in einer anderen Version markiert',
	'beta.copy': 'Bericht kopieren',
	'beta.copied': 'Bericht kopiert',
	'beta.clear': 'Markierungen löschen',
	'beta.clearConfirm': 'Wirklich löschen? Nochmal drücken',
	'beta.tabProgress': 'in diesem Tab markiert',
	'beta.home': 'Zur Startseite',
	'beta.copyFailed':
		'Der Browser hat das Kopieren verweigert. Markiere den Text unten und kopiere ihn selbst.',
	'beta.rulesTitle': 'Zugriffsregeln der Datenbank',
	'beta.rulesCheck': 'Prüfen',
	'beta.rulesChecking': 'Frage die Datenbank…',
	'beta.rulesFresh': 'Die veröffentlichte Fassung passt zu diesem Build',
	'beta.rulesStale':
		'In der Datenbank gilt eine ANDERE Fassung — dieser Build ist nicht veröffentlicht',
	'beta.rulesUnknown': 'Nicht feststellbar: kein Netz oder Datenbank nicht erreichbar',
	'pairs.startMode': 'Spielbeginn',
	'pairs.modeAuto': 'Autostart',
	'pairs.modeConfirm': 'Auf Bestätigung warten',
	'pairs.modeAutoHint': 'Das Spiel beginnt von selbst, sobald zwei Spieler da sind.',
	'pairs.modeConfirmHint': 'Das Spiel wartet, bis der Gastgeber „Spiel starten“ drückt.',
	'review.question': 'Frage',
	'review.of': 'von',
	'review.correct': 'richtig',
	'review.incorrect': 'falsch',
	'review.partial': 'teilweise richtig',
	'review.back': 'Zurück zur aktuellen Frage',
	'review.backToResults': 'Zurück zum Ergebnis',
	'review.list': 'Fragen dieser Partie'
} as const;
