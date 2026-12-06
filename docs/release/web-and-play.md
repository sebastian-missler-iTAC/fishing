# Driftwood Cove für Web und Google Play vorbereiten

Arbeitsentwurf. Die Texte unten bleiben im internen Veröffentlichungsordner, bis Anbieter, Veröffentlichungsdomain, Hosting und Kontaktdaten bestätigt sind. Platzhalter gehören nicht in die veröffentlichte Fassung.

## Impressum

**Driftwood Cove**

[Vollständiger Name des Anbieters oder Firma und Rechtsform]  
[Straße und Hausnummer]  
[Postleitzahl und Ort]  
[Land]

E-Mail [Kontaktadresse]  
Weitere direkte Kontaktmöglichkeit [Telefonnummer oder geeigneter direkter Kontaktweg]

[Falls zutreffend, vertretungsberechtigte Person, Registergericht und Registernummer sowie Umsatzsteuer-Identifikationsnummer oder Wirtschafts-Identifikationsnummer ergänzen.]

[Pflichtangaben nach § 5 DDG](https://www.gesetze-im-internet.de/ddg/__5.html)

## Datenschutzerklärung

Stand [Datum]

### Verantwortlicher

Verantwortlich für das Angebot „Driftwood Cove“ ist [vollständiger Name oder Firma, Postanschrift, Kontakt-E-Mail]. [Falls ein Datenschutzbeauftragter bestellt ist, dessen Kontaktdaten ergänzen.]

### Aufruf des Spiels

Wenn Sie Driftwood Cove im Browser oder über die Android-App öffnen, lädt Ihr Browser die Spieldateien von [öffentliche Domain]. Dabei verarbeitet der Hostingdienst [Name und Anschrift] technische Verbindungsdaten, insbesondere Ihre IP-Adresse. Die Verarbeitung dient der Bereitstellung und Sicherheit des Angebots.

[Vor Veröffentlichung für den gewählten Hoster bestätigen und einsetzen: weitere tatsächlich protokollierte Daten, Speicherdauer oder deren Kriterien, konkrete Rechtsgrundlage, Empfänger und deren Rolle sowie gegebenenfalls Drittländer und einschlägige Garantien mitsamt Bezugsmöglichkeit. Bei GitHub Pages die Speicherung der Besucher-IP aus Sicherheitsgründen und die Datenschutzerklärung von GitHub angeben.]

### Spielstände und Einstellungen

Driftwood Cove speichert Spielstände in der Browserdatenbank IndexedDB und Einstellungen im lokalen Browserspeicher. Ein Service Worker legt Spieldateien und bereits geladene Musik in einem lokalen Cache ab. So kann das Spiel nach dem ersten erfolgreichen Aufruf auch offline starten. Beim Speichern sendet das Spiel Ihren Spielstand nicht an den Betreiber. Sie können einen Spielstand im Spiel löschen oder über die Einstellungen Ihres Browsers die Website-Daten der Spieladresse entfernen. Beim Löschen aller Website-Daten gehen auch die dort gespeicherten Spielstände verloren.

[Vor Veröffentlichung je Speicherzweck prüfen: Rechtsgrundlage und Speicherdauer sowie die Ausnahme für unbedingt erforderlichen Zugriff nach § 25 Abs. 2 Nr. 2 TDDDG. Gegebenenfalls die erforderliche Einwilligung einholen.]

### Kontakt und Rechte

Wenn Sie uns per E-Mail kontaktieren, verarbeiten wir Ihre E-Mail-Adresse, den Inhalt Ihrer Nachricht und die für die Bearbeitung erforderlichen Angaben. [Rechtsgrundlage, Empfänger, etwaige Übermittlungen und Löschfrist für den gewählten Supportweg ergänzen.]

Unter den gesetzlichen Voraussetzungen können Sie Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung und Datenübertragbarkeit verlangen. Sie können einer Verarbeitung auf Grundlage berechtigter Interessen unter den Voraussetzungen des Art. 21 DSGVO widersprechen. Eine erteilte Einwilligung können Sie mit Wirkung für die Zukunft widerrufen. Außerdem können Sie sich bei einer Datenschutzaufsichtsbehörde beschweren. Kontakt für Datenschutzanfragen [E-Mail]. [Zuständige Landesdatenschutzbehörde ergänzen.]

[DSGVO, insbesondere Art. 13](https://eur-lex.europa.eu/eli/reg/2016/679/oj?locale=de) · [§ 25 TDDDG](https://www.gesetze-im-internet.de/tdddg/__25.html) · [GitHub Pages und IP-Protokollierung](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages#data-collection) · [Datenschutzerklärung von GitHub](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement)

## Google Play worksheet

### Store listing draft

**App name**  
Driftwood Cove

**Short description**  
Fish quiet ponds, explore the coast, and collect rare catches.

**Full description**  
Start at the village pond with a rod and a handful of bait. Cast where you like, time the hook, and manage line tension as you reel in each fish. Sell your catches for better gear and permits that open up rivers, lakes, and the sea.

Take on village orders, follow clues to legendary fish, and display your best catches at home. Return to the same waters at different times of day and in different weather to discover what bites. As you progress, unlock a bicycle, truck, and boat, and explore hunting grounds and the Deep Trench.

Confirm the listed languages and use screenshots from the actual Android build. [Play store listing limits](https://support.google.com/googleplay/android-developer/answer/9859152?hl=en)

### Console fields

| Console item | Prepare | Required before submission |
|---|---|---|
| Publisher and support | Driftwood Cove, category Game. Package `io.github.sebastian_missler_itac.driftwoodcove` is set in the TWA manifest. | Confirm legal publisher, public support email, and an address and phone suitable for public display if required. |
| Privacy policy | Use the draft above. Link the final policy in the game and in Play Console. | Replace placeholders, publish a publicly accessible, non-geofenced HTML URL, and verify it from a Play-installed build. |
| Data safety | The game source stores saves and preferences locally and uses a cache for offline play. The current GitHub Pages host logs visitor IP addresses. | Inspect the signed AAB's permissions and dependencies and observe first launch and ordinary play from a Play-installed build. Review the final host's logging and provider roles. Keep the form open until those checks establish the correct declarations. |
| Accounts, ads and purchases | The reviewed game has no account creation or ads. Shop coins are earned in-game and do not involve real-money in-app purchases. | Confirm the final build and pricing model before declaring these answers. |
| IARC content rating | Single-player fishing and exploration with stylized bow and rifle hunting, animals that can be wounded or killed, charging bears that can knock down the player, and harpoon fishing for large creatures. The game has no player chat or online multiplayer. | Play the final build and answer the actual questionnaire, including visual intensity, any blood or injury depiction, and the currency and interaction questions. Let IARC assign the rating. |
| Target audience | Intended age groups remain an owner decision. Content rating and target audience are separate entries. | Choose age groups based on the game and marketing. Check Families requirements if including children. |
| Trader declaration and terms | Prepare a public per-app Terms of Service URL if the app is offered as a trader. | Confirm trader status, seller, pricing and applicable consumer rights before writing final terms or self-certifying. Enter verified contact details in Play Console. |
| Digital Asset Links | Use the package above and the final HTTPS origin. Current project Pages config uses `/fishing/`. | Serve `/.well-known/assetlinks.json` at the origin root with the **Play app signing** SHA-256 fingerprint. Install from a Play test track and verify fullscreen navigation. |
| Android build and testing | Generate a signed AAB from Bubblewrap and target API 36 or later under the current Play requirement. | Verify the actual target SDK, publish to the applicable test track, and meet the 12-tester / 14-day closed test if required for the account. |

[Play privacy policy](https://support.google.com/googleplay/android-developer/answer/10144311?hl=en) · [Data safety](https://support.google.com/googleplay/android-developer/answer/10787469?hl=en) · [IARC and content ratings](https://support.google.com/googleplay/android-developer/answer/9859655?hl=en) · [Target audience](https://support.google.com/googleplay/android-developer/answer/9867159?hl=en) · [Trader declaration](https://support.google.com/googleplay/android-developer/answer/17594752?hl=en) · [Trusted Web Activities](https://developer.android.com/develop/ui/views/layout/webapps/guide-trusted-web-activities-version2) · [Target API level](https://support.google.com/googleplay/android-developer/answer/11926878?hl=en) · [Closed testing](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en)

Before commercial use, confirm the hosting terms for the actual PWA delivery. If using a different domain, update the TWA manifest and asset links for that origin. Existing browser saves belong to the old origin. Verify the German classification and display requirements for the directly playable website as well as completing IARC in Play Console. [GitHub Pages terms](https://docs.github.com/en/site-policy/github-terms/github-terms-for-additional-products-and-features#pages) · [German youth protection for providers](https://usk.de/fuer-unternehmen/pflichten-fuer-anbieter/) · [§ 5c JMStV](https://www.gesetze-bayern.de/Content/Document/JMStV-5c)

Record Google Gemini as the source the owner reported for pre-generated artwork and music, and retain the original exports and generation history privately. Confirm the final app still ships static assets when reviewing Google Play's policy for apps that generate AI content. [Google Play AI-generated content policy](https://support.google.com/googleplay/android-developer/answer/14094294?hl=en)
