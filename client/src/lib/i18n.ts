import {createI18n} from 'vue-i18n';

const de = {
	app: {name: 'Einbürgerungstest', requestFailed: 'Anfrage fehlgeschlagen', demo: 'Demo: nichts wird gespeichert', offline: 'Offline'},
	nav: {
		label: 'Navigation',
		impressum: 'Impressum',
		settings: 'Einstellungen',
		questions: 'Fragen',
		menu: 'Menü',
		signIn: 'Anmelden',
		signOut: 'Abmelden',
		theme: 'Design wechseln'
	},
	loading: 'Lädt …',
	retry: 'Erneut versuchen',
	home: {
		title: 'Übersicht',
		loadFailed: 'Dein Fortschritt konnte nicht geladen werden.',
		phaseCoverage: 'Phase 1: {seen}/{total} Fragen gesehen',
		phaseWeighted: 'Phase 2: gezieltes Üben',
		mastered: 'Gemeistert',
		inProgress: 'Unsicher',
		masteredHint: 'Gemeistert = 4× richtig in Folge. Eine falsche Antwort setzt die Frage zurück.',
		unseen: 'Ungesehen',
		accuracy: 'Trefferquote',
		overall: 'Gesamt',
		lastWeek: 'Letzte 7 Tage',
		none: '–',
		readiness: 'Prüfungsreife',
		readinessLittle: 'Noch zu wenig Daten',
		readinessLittleHint: 'Gib mindestens {n} Antworten ab, dann siehst du hier deine Bestehenswahrscheinlichkeit.',
		readinessText: 'Bestehenswahrscheinlichkeit ~{percent} %',
		expected: 'Erwartet: {score} von 33 Punkten (bestanden ab 17)',
		weakest: 'Meine häufigsten Fehler',
		noWeakest: 'Noch keine Antworten.',
		practice: 'Üben',
		practiceEasy: 'Leicht üben',
		practiceWeak: 'Meine Fehler üben',
		exam: 'Probeprüfung',
		history: 'Bisherige Probeprüfungen',
		duration: 'Dauer {time} Min.',
		report: 'Auswertung',
		noHistory: 'Noch keine Probeprüfung.',
		passed: 'bestanden',
		failed: 'nicht bestanden'
	},
	question: {
		header: 'Frage {label} · gesehen {seen}/{total}',
		right: 'Richtig!',
		wrong: 'Leider falsch',
		next: 'Nächste Frage',
		overview: 'Zur Übersicht',
		picture: 'Bild {n}',
		saveFailed: 'Die Antwort konnte nicht gespeichert werden. Bitte versuche es erneut.'
	},
	exam: {
		title: 'Probeprüfung',
		intro: 'Die Prüfung hat 33 Fragen und dauert 60 Minuten. Du brauchst mindestens 17 richtige Antworten. Während der Prüfung siehst du kein Ergebnis, du kannst aber vor und zurück gehen und Antworten ändern. Mit „Gesamte Prüfung abgeben“ beendest du die ganze Prüfung.',
		start: 'Prüfung starten',
		again: 'Neue Probeprüfung starten',
		startFailed: 'Die Prüfung konnte nicht gestartet werden.',
		onlineOnly: 'Prüfung nur online',
		progress: 'Frage {n} von {total}',
		previous: 'Zurück',
		next: 'Antwort abgeben',
		submit: 'Gesamte Prüfung abgeben',
		confirmSubmit: 'Es sind noch {open} Fragen offen. Die gesamte Prüfung trotzdem abgeben?',
		confirmAll: 'Alle Fragen sind beantwortet. Die gesamte Prüfung jetzt abgeben?',
		yes: 'Ja, Prüfung abgeben',
		no: 'Weiter prüfen',
		timeLeft: 'Restzeit',
		timeUp: 'Die Zeit ist abgelaufen. Deine Antworten wurden abgegeben.',
		submitFailed: 'Die Prüfung konnte nicht abgegeben werden. Bitte versuche es erneut.',
		score: '{score} von 33 richtig',
		passed: 'BESTANDEN',
		failed: 'NICHT BESTANDEN',
		wrongTitle: 'Falsch oder offen',
		yourAnswer: 'Deine Antwort',
		correctAnswer: 'Richtig',
		noAnswer: 'keine Antwort',
		overview: 'Zur Übersicht'
	},
	report: {
		title: 'Auswertung',
		failed: 'Diese Auswertung konnte nicht geladen werden.'
	},
	settings: {
		title: 'Einstellungen',
		account: 'Angemeldet als {email}',
		state: 'Bundesland',
		stateHint: 'Bestimmt die 10 Fragen zu deinem Bundesland. Deine bisherigen Antworten bleiben erhalten.',
		shuffle: 'Antworten mischen',
		shuffleHint: 'Aus: Die Reihenfolge bleibt wie im Fragenkatalog.',
		reset: 'Fortschritt zurücksetzen',
		resetWarning: 'Alle Antworten und Probeprüfungen werden gelöscht. Das lässt sich nicht rückgängig machen.',
		resetConfirm: 'Ja, zurücksetzen',
		resetDone: 'Dein Fortschritt wurde zurückgesetzt.',
		delete: 'Konto löschen',
		deleteWarning: 'Dein Konto und alle gespeicherten Daten werden gelöscht. Das lässt sich nicht rückgängig machen.',
		deleteConfirm: 'Ja, Konto löschen',
		cancel: 'Abbrechen',
		failed: 'Das hat nicht geklappt. Bitte versuche es erneut.',
		onlineOnly: 'Nur online möglich'
	},
	state: {
		title: 'In welchem Bundesland legst du den Test ab?',
		lead: 'Der Test enthält 300 allgemeine Fragen und 10 Fragen zu deinem Bundesland. Du kannst es später in den Einstellungen ändern.',
		onlineOnly: 'Das Bundesland kann nur online gewählt werden.'
	},
	questions: {
		title: 'Alle Fragen',
		search: 'In Fragen und Antworten suchen',
		count: '{shown} von {total} Fragen',
		none: 'Keine Frage gefunden.',
		id: 'Nr.',
		question: 'Frage',
		general: 'Allgemeine Fragen',
		showFor: 'Fragen anzeigen für',
		answerHit: 'Treffer in Antworten',
		stats: 'Dein Stand',
		answer: 'Beantworten',
		pager: 'Seitenwahl',
		page: 'Seite {page} von {pages}',
		prev: 'Zurück',
		next: 'Weiter'
	},
	login: {
		title: 'Anmelden',
		lead: 'Melde dich mit deinem Google-Konto an. Dein Lernfortschritt wird in deinem Konto gespeichert.',
		google: 'Mit Google anmelden',
		agree: 'Mit der Anmeldung stimmst du der {privacy} zu.',
		privacy: 'Datenschutzerklärung',
		failed: 'Die Anmeldung ist fehlgeschlagen. Bitte versuche es erneut.',
		unverifiedEmail: 'Dein Google-Konto hat keine bestätigte E-Mail-Adresse.',
		onlineOnly: 'Anmelden geht nur online.'
	},
	errors: {},
	impressum: {
		title: 'Impressum',
		address: '{name}, {city}, {country}',
		registry: 'Eingetragen im serbischen Handelsregister APR (Agentur für Wirtschaftsregister):',
		registryNumber: 'Matični broj (Handelsregisternummer) {registry}',
		taxNumber: 'PIB (Steuernummer) {tax}',
		represented: 'Vertreten durch: {director} (Direktor)',
		email: 'E-Mail:',
		source: 'Fragen: Gesamtfragenkatalog des BAMF, Stand 07.05.2025',
		privacy: {
			title: 'Datenschutz',
			intro: 'Dieser Trainer speichert deinen Lernfortschritt. Hier steht, was gespeichert wird und wie du es löschen kannst.',
			who: {title: 'Verantwortlich', body: '{name}, siehe Impressum oben. Bei Fragen zu deinen Daten schreib an die Adresse unten.'},
			data: {
				title: 'Was gespeichert wird',
				body: 'Deine E-Mail-Adresse und die Kennung deines Google-Kontos, dein Bundesland, deine Antworten mit Zeitpunkt, deine Probeprüfungen und der Stand deines Lernplans.'
			},
			processors: {
				title: 'Wer die Daten verarbeitet',
				body: 'Hetzner betreibt die Server und die Datenbank in der Europäischen Union. Google bestätigt bei der Anmeldung, wer du bist. Es gibt keine Werbung, keine Analyse und keine Drittanbieter-Skripte.'
			},
			retention: {
				title: 'Wie lange',
				body: 'Deine Daten bleiben, solange dein Konto besteht. Wenn du dein Konto löschst, werden alle Daten über dich gelöscht.'
			},
			rights: {
				title: 'Deine Rechte',
				body: 'Du kannst deinen Fortschritt zurücksetzen und dein Konto löschen. Du kannst außerdem Auskunft, Berichtigung oder Löschung verlangen und dich bei deiner Datenschutzbehörde beschweren.'
			},
			contact: {title: 'Kontakt', body: 'Fragen oder Anfragen zu deinen Daten:'}
		}
	},
	public: {
		start: 'Start',
		crumbs: 'Pfad',
		allQuestions: 'Alle Fragen',
		landing: {
			title: 'Einbürgerungstest online üben',
			lead: 'Der Einbürgerungstest hat {total} Fragen, dauert {minutes} Minuten und ist mit {passMark} richtigen Antworten bestanden. Der Katalog hat {general} allgemeine Fragen und {state} Fragen für jedes Bundesland.',
			start: 'Kostenlos üben',
			all: 'Alle Fragen ansehen',
			how: 'So funktioniert der Trainer',
			how1: 'Melde dich kostenlos mit deinem Google-Konto an.',
			how2: 'Übe die Fragen: Was du noch nicht kannst, siehst du öfter.',
			how3: 'Mach Probeprüfungen mit {total} Fragen und {minutes} Minuten und sieh, ob du bestehen würdest.',
			how4: 'Übe auch ohne Internet: Die App funktioniert offline, und dein Fortschritt wird später automatisch gespeichert.',
			state: 'Dein Bundesland:',
			choose: 'Auswählen',
			show: 'Zeigen'
		},
		catalogue: {
			title: 'Alle {count} Fragen zum Einbürgerungstest',
			lead: 'Die allgemeinen Fragen des Einbürgerungstests. Jede Frage hat eine eigene Seite mit der richtigen Antwort.',
			pager: 'Seiten'
		},
		question: {
			title: 'Frage {id}',
			image: 'Abbildung zu Frage {id}',
			answer: 'Richtige Antwort: {answer}',
			practice: 'Diese Frage üben',
			prev: 'Vorherige Frage',
			next: 'Nächste Frage',
			nav: 'Weitere Fragen'
		},
		state: {
			title: 'Einbürgerungstest {name}',
			lead: 'Im Test für {name} kommen {exam} Fragen aus dieser Liste und {general} allgemeine Fragen dran. Hier stehen alle {count} Landesfragen.'
		}
	},
	notFound: {title: 'Nicht gefunden', home: 'Zur Übersicht'}
};

export default createI18n({legacy: false, locale: 'de', fallbackLocale: 'de', messages: {de}});
