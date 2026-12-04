export const ui = {
	// App
	'app.title': 'Vet Crew Games',
	// Staat in de meta-omschrijving en in linkvoorbeelden — moet dus als losse
	// zin te lezen zijn, niet als knoptekst.
	'app.description':
		'Gratis educatieve spellen over dieren: test wat je weet over wat ze eten, hoeveel er nog over zijn en welke mythen mensen nog altijd geloven. Gemaakt ter ondersteuning van dierenwelzijn.',

	// Hoofdmenu
	'menu.title': 'Vet Crew Games',
	'menu.game.feeding': 'Wat eten ze?',
	'menu.game.memory': 'Zoek het paar',
	'menu.game.random': 'Willekeurig spel',
	'menu.reserve': 'Reservaat',
	'menu.quiz': 'Quiz',
	'account.title': 'Account',
	'pairs.friendsRooms': 'Kamers van vrienden',
	'quiz.otherGame': 'Die kamer is voor een ander spel.',

	// De drie items zijn hetzelfde voor de quiz en voor „Zoek het paar” — alleen
	// waar „Spelen” heen leidt verschilt.
	'menu.play': 'Spelen',
	'menu.playOnline': 'Online spelen',
	'problem.offline':
		'Er is geen verbinding met de gameserver. Controleer je internet en probeer het opnieuw.',
	'problem.reload':
		'Er is een nieuwe versie van het spel, en deze pagina is nog de oude. Laad de pagina opnieuw, dan werkt alles.',
	'problem.mismatch':
		'De serverregels zijn al nieuwer dan deze pagina: het spel wordt nu bijgewerkt. Laad de pagina over een paar minuten opnieuw, en werkt het dan nog steeds niet, stuur de ontwikkelaar een bericht.',
	'problem.rules':
		'De nieuwe databaseregels zijn nog niet in Firebase gepubliceerd: deze versie van het spel verwacht andere regels dan de server nu gebruikt. Opnieuw proberen helpt niet — eerst moeten de regels gepubliceerd worden.',
	'problem.code':
		'Dit is een probleem in de code van het spel — opnieuw proberen lost het niet op. Neem contact op met de ontwikkelaar: kopieer het rapport en stuur het mee in je bericht.',
	'problem.emulator':
		'De lokale Firebase-emulator reageert niet: de dev-build praat met hem, niet met de echte database. Start in een terminal npm run emulators — en draait hij al, start hem dan opnieuw.',
	'problem.copyReport': 'Rapport kopiëren',
	'problem.copied': 'Rapport gekopieerd',
	'problem.contact': 'Contact met de ontwikkelaar',
	'problem.contactHint':
		'Schrijf via de messenger die jou het beste uitkomt en plak daar het gekopieerde rapport.',
	'problem.writeVia': 'De ontwikkelaar schrijven via',
	'online.searchBusy':
		'Zolang het automatisch zoeken loopt, kan er niets anders — annuleer eerst het zoeken.',
	'online.search': 'Automatisch zoeken',
	'online.searchGames': 'Wat we spelen',
	'online.searchLast': 'Minstens één spel moet aan blijven',
	'online.searchHint':
		'We zoeken een tegenstander in een van de gekozen spellen — en als er niemand is, wachten we tot er iemand komt.',
	'online.searching': 'Een speler zoeken…',
	'online.waiting':
		'Wachten op een speler. Zodra iemand een van de gekozen spellen zoekt, zitten jullie in dezelfde kamer.',
	'online.found': 'Speler gevonden — verbinden…',
	'online.searchCancel': 'Annuleren',
	'online.createTitle': 'Nieuwe kamer:',
	'online.everyoneHint': 'De kamer verschijnt in de lijst, en iedereen kan meedoen.',
	'online.friendsHint':
		'De kamer staat niet in de lijst: meedoen kan alleen met de code die je stuurt.',
	'online.back': 'Terug',
	'online.join': 'Meedoen',
	'online.opening': 'De kamer wordt geopend…',
	'online.searchGo': 'Zoeken',
	'online.searchLead': 'We zoeken een tegenstander voor je',
	'online.createLead': 'Voor iedereen of alleen voor vrienden',
	'online.joinLead': 'Met de code die je hebt gekregen',
	'online.codeFull': 'Voer de volledige kamercode in.',
	'online.keypad': 'Cijfers van de kamercode',
	'online.keyErase': 'Laatste cijfer wissen',

	// Samen spelen in Vind een paar: lobby, rol, zet.
	'pairs.won': 'Gewonnen',
	'pairs.draw': 'Gelijkspel',
	'pairs.rematch': 'Nog eens spelen',
	'pairs.closeRoom': 'Ruimte sluiten',
	'pairs.showCards': 'Kaarten bekijken',
	'pairs.showResult': 'Uitslag',
	'room.playPairs': '“Zoek het paar” spelen',
	'room.playQuiz': '“Quiz” spelen',
	'room.goNext': 'Naar de nieuwe kamer',
	'room.nextPairs': 'De host heeft een nieuwe kamer geopend voor “Zoek het paar”.',
	'room.nextQuiz': 'De host heeft een nieuwe kamer geopend voor “Quiz”.',
	'pairs.actionFailed': 'De server heeft deze actie geweigerd.',
	'pairs.youLead': 'De gastheer is vertrokken — jij leidt nu het spel.',
	'pairs.createRoom': 'Ruimte maken',
	'pairs.roomCode': 'Ruimtecode',
	'pairs.qrHint': 'Richt een camera erop om mee te doen',
	'pairs.qrLabel': 'QR-code voor deze kamer',
	'pairs.copyLink': 'Link kopiëren',
	'pairs.linkCopied': 'Link gekopieerd!',
	'pairs.showQr': 'QR-code tonen',
	'pairs.hideQr': 'QR-code verbergen',
	'pairs.yourName': 'Hoe heet je?',
	'pairs.rolePlayer': 'Speler',
	'pairs.roleSpectator': 'Kijker',
	'pairs.start': 'Spel starten',
	'pairs.startWhenReady': 'Druk op “Spel starten” als je klaar bent.',
	'pairs.needPlayers': 'Er zijn minstens twee spelers nodig.',
	'pairs.waitingHost': 'Wachten tot de gastheer begint.',
	'pairs.yourTurn': 'Jouw zet',
	'pairs.waitingFor': 'Aan zet',
	'pairs.noRoom': 'Die ruimte bestaat niet.',
	'pairs.oldVersion': 'Het spel is bijgewerkt. Herlaad de pagina — jullie beiden.',
	'pairs.roomClosed': 'De kamer is gesloten — het spel is voorbij.',
	'pairs.roomLost': 'De kamer is niet meer bereikbaar — ga er opnieuw in.',
	'pairs.removed': 'De gastheer heeft je uit de kamer verwijderd.',
	'pairs.offline': 'Geen verbinding met de server — we wachten tot die terug is.',
	'pairs.rulesChanged':
		'De serverregels zijn bijgewerkt en deze pagina is verouderd, dus zetten komen niet door. Laad de pagina opnieuw — het spel gaat verder waar het was.',
	'pairs.newBuild':
		'Er is een nieuwe versie van het spel — laad de pagina opnieuw. De kamer waarin je zat, opent weer, tenzij de spelregels zijn veranderd.',
	'pairs.reload': 'Pagina herladen',
	'pairs.noLead':
		'De gastheer is weg en niemand hier kan het leiden overnemen. Je kunt de kamer verlaten of een nieuwe maken.',
	'pairs.leaveRoom': 'Kamer verlaten',
	'pairs.playNext': 'Meespelen in het volgende spel',
	'pairs.roomOlder': 'Dit spel is in een oudere versie gestart. Maak een nieuwe kamer aan.',
	'pairs.roomFull': 'De kamer is vol — er zitten al twaalf deelnemers in.',
	'pairs.opponentGone': 'De tegenstander speelt al een tijd niet.',
	'pairs.takeTurn': 'Zet overnemen',
	'pairs.turnTimer': 'Zettijd',
	'pairs.away': 'geen verbinding',
	'pairs.awayTitle': 'Wachten op speler',
	'pairs.awayDesc': 'De speler is de verbinding kwijtgeraakt — het spel is gepauzeerd voor het geval hij terugkomt.',
	'pairs.playerReturned': 'Speler {name} is terug in het spel.',
	'pairs.continueWithout': 'Doorgaan zonder speler',
	'pairs.yieldIn': 'Zet overnemen kan over',
	'pairs.endMatch': 'Spel beëindigen',
	'pairs.endedEarly': 'Het spel is vroegtijdig beëindigd: de tegenstander kwam niet terug.',
	'pairs.resume': 'Spel voortzetten',
	'pairs.resumeHint': 'Het spel loopt nog en jij zit erin.',
	'pairs.resumeOne': 'Terug',
	'pairs.otherName': 'Andere naam',
	'pairs.avatarChange': 'Avatar wijzigen',
	'pairs.avatarDone': 'Klaar',
	'pairs.myAvatar': 'Je avatar',
	'pairs.inviteTitle': 'Je bent uitgenodigd voor kamer',
	'pairs.inviteHint': 'Zo zien de anderen je. Je kunt het nu wijzigen of later in de lobby.',
	'pairs.inviteJoin': 'Meedoen',
	'pairs.inviteBack': 'Naar de kamerlijst',
	'pairs.inviteAvatarTaken':
		'Een andere speler hier heeft deze avatar al. Kies een andere — of doe gewoon mee, dan krijg je een vrije.',
	'pairs.avatarReplaced':
		'Een andere speler in deze kamer heeft je avatar al, dus je kreeg een andere. Je kunt hem in de lobby wijzigen.',
	'pairs.nickname': 'Bijnaam',
	'pairs.country': 'Vlag',
	/* Naam voor code `xr` — ISO kent deze entiteit niet, zie `OWN_COUNTRY_NAMES`. */
	'country.xr': 'Russisch Vrijwilligerskorps',
	'pairs.countryNone': 'Geen vlag',
	'pairs.you': 'jij',
	'pairs.myRole': 'Jouw rol',
	'pairs.visibility': 'Wie mag meedoen',
	'pairs.friendsOnly': 'Alleen vrienden',
	'pairs.everyone': 'Voor iedereen',
	'pairs.rooms': 'Kamers',
	'pairs.noRooms': 'Nog geen open kamers',
	'pairs.noRoomsHint': 'Maak er een — hij komt hier bij iedereen die deze pagina open heeft.',
	'pairs.players': 'Spelers',
	'pairs.enter': 'Meedoen',
	'pairs.shownNewest': 'Nieuwste weergegeven — er zijn meer',
	'pairs.startingIn': 'Start over',
	'pairs.seconds': 's',
	'pairs.roomsUnavailable':
		'De kamerlijst is niet beschikbaar. Meedoen met een code en een kamer maken werken wel.',

	// Teamnamen: bijvoeglijk naamwoord + dier. HELE zinnen; bij het-woorden zonder
	// lidwoord blijft het adjectief onverbogen — zie `config/crewNames.ts`.
	'menu.game.population': 'Wie komt vaker voor?',
	'menu.game.habitat': 'Waar wonen ze?',
	'menu.game.mythbusters': 'Feit of mythe?',
	'menu.game.family': 'Wie hoort bij een andere familie?',
	'menu.link.vetcrew': 'Vet Crew',
	'menu.link.order': 'Een spel, app of website bestellen',

	// Algemeen
	'common.skipLink': 'Naar de hoofdinhoud',
	'common.check': 'Controleren',
	// De Oekraïense en Engelse benamingen liggen vast in SCROLLBAR-v8 § 2.2.1,
	// zodat twee sites op hetzelfde pakket hetzelfde hetzelfde noemen. Voor
	// Duits en Nederlands zegt de canon niets — hier staat het equivalent.
	'scrollbar.title': 'Schuifbalk',
	'scrollbar.standard': 'Standaard',
	'scrollbar.custom': 'Eigen',
	'memory.title': 'Zoek het paar',
	'memory.card': 'Kaart',
	'memory.prompt': 'Draai er telkens twee om. Gelijke paren blijven open liggen.',
	'memory.you': 'Jij',
	'memory.rival': 'Tegenstander',
	'memory.moves': 'Zetten',
	'memory.resized': 'De schermgrootte is veranderd. De opstelling bleef zoals de partij begon.',
	'memory.relayout': 'Opnieuw delen',
	'memory.found': 'Gevonden',
	'memory.turn': 'Aan zet',
	'common.playAgain': 'Opnieuw spelen',
	'common.next': 'Verder',
	'common.back': 'Terug',
	'common.mainMenu': 'Hoofdmenu',
	'common.close': 'Sluiten',
	'common.correct': 'Goed!',
	'common.incorrect': 'Fout!',
	'common.gameOver': 'Spel voorbij!',
	'common.yourScore': 'Jouw score:',
	'common.maxScore': 'Maximum in dit spel',
	'common.paste': 'Plakken',
	'common.copy': 'Kopiëren',
	'common.clear': 'Wissen',
	'common.copied': 'Gekopieerd',
	'common.pasteDenied': 'De browser gaf het klembord niet vrij. Plak met de hand: Ctrl+V.',
	'common.copyDenied':
		'De browser mocht niet naar het klembord schrijven. Kopieer met de hand: Ctrl+C.',

	// Bijschriften van de pictogramknoppen in de kopbalk: geen tekst op het
	// scherm, maar wat een schermlezer voorleest — precies daarom horen ze in het
	// woordenboek (ACCESSIBILITY-v8 § 4.1). Werkwoord voorop, zodat het als een
	// handeling klinkt.
	'header.toggleTheme': 'Thema wisselen',
	'header.toggleLocale': 'Taal wisselen',
	'header.searchLocale': 'Taal zoeken…',
	'header.emptyLanguages': 'Geen talen gevonden',
	'header.toggleFullscreen': 'Volledig scherm aan',
	'header.exitFullscreen': 'Volledig scherm uit',
	'header.score': 'Totaalscore',

	// Schakelaar voor sneltoetsen met één teken (WCAG SC 2.1.4, niveau A).
	'header.shortcutsOn': 'Sneltoetsen uitschakelen',
	'header.shortcutsOff': 'Sneltoetsen inschakelen',

	// De namen van de thema's staan als tekst op het scherm, niet als
	// voorleestekst: het zijn de items van een lijst. Genoemd naar wat je ziet
	// — „orange-purple” zegt niemand iets, „Herfst” zegt alles.
	'theme.dark': 'Donker Bos',
	'theme.light-green': 'Zonnige Tuin',
	'theme.winter': 'Winterwonderland',
	'theme.orange-purple': 'Magische Zonsondergang',

	// Knop voor het lograpport, in productie aan via de debugmodus.
	'debug.copyLogs': 'Lograpport kopiëren',
	'debug.copyFailed': 'Kopiëren mislukt. Selecteer de tekst en kopieer hem met de hand:',

	// Fouten
	'error.title': 'Er is iets misgegaan',
	'error.message': 'Er is een onverwachte fout opgetreden. Probeer het opnieuw.',
	'error.retry': 'Opnieuw proberen',
	'error.goHome': 'Naar de startpagina',
	// Bètachecklist. De punten zelf staan in `src/lib/config/beta/`.
	'beta.title': 'Bètatest',
	'beta.intro':
		'Een lijst met dingen die het controleren waard zijn. Markeer de punten, kopieer aan het eind het rapport en stuur het ons.',
	'beta.progress': 'Gemarkeerd in deze versie',
	'beta.vote.none': 'Niet gecontroleerd',
	'beta.vote.fail': 'Werkt niet',
	'beta.vote.unclear': 'Onduidelijk',
	'beta.vote.weird': 'Werkt, maar vreemd',
	'beta.vote.ok': 'Werkt',
	'beta.vote.skip': 'Overslaan',
	'beta.coverage.manual': 'Alleen mensen',
	'beta.coverage.testable': 'Nog geen automatische test',
	'beta.coverage.covered': 'Gedekt door een test',
	'beta.coverage.manualHint': 'Geen machine controleert dit — hier hebben we jouw ogen nodig.',
	'beta.coverage.testableHint':
		'Dit zou automatisch te controleren zijn, maar die test bestaat nog niet.',
	'beta.coverage.coveredHint':
		'Hier kijkt al een automatische test naar. Vind je hier een fout, dan zit de fout in de test — en dat is extra waardevol.',
	'beta.stale': 'gemarkeerd in een andere versie',
	'beta.copy': 'Rapport kopiëren',
	'beta.copied': 'Rapport gekopieerd',
	'beta.clear': 'Markeringen wissen',
	'beta.clearConfirm': 'Echt wissen? Druk nogmaals',
	'beta.tabProgress': 'gemarkeerd op dit tabblad',
	'beta.home': 'Naar de startpagina',
	'beta.copyFailed':
		'De browser weigerde te kopiëren. Selecteer de tekst hieronder en kopieer die zelf.',
	'beta.rulesTitle': 'Toegangsregels van de database',
	'beta.rulesCheck': 'Controleren',
	'beta.rulesChecking': 'De database vragen…',
	'beta.rulesFresh': 'De uitgerolde versie hoort bij deze build',
	'beta.rulesStale': 'De database gebruikt een ANDERE versie — deze build is nog niet uitgerold',
	'beta.rulesUnknown': 'Niet te bepalen: geen netwerk of database onbereikbaar',
	'pairs.startMode': 'Start van het spel',
	'pairs.modeAuto': 'Automatisch starten',
	'pairs.modeConfirm': 'Wachten op bevestiging',
	'pairs.modeAutoHint': 'Het spel begint zelf zodra er twee spelers zijn.',
	'pairs.modeConfirmHint': 'Het spel wacht tot de host op „Spel starten” drukt.',
	'review.question': 'Vraag',
	'review.of': 'van',
	'review.correct': 'goed',
	'review.incorrect': 'fout',
	'review.partial': 'deels goed',
	'review.back': 'Terug naar de huidige vraag',
	'review.backToResults': 'Terug naar de uitslag',
	'review.list': 'Vragen van dit spel'
} as const;
