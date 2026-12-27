# Schlagkartei

Ackerschlagkartei als Web-App: Pflanzenschutz-Dokumentation, Düngung, BVL-Mittelliste, Export für Kontrollen. Läuft auf Handy und PC, auch ohne Netz. Jeder Betrieb sieht nur seine eigenen Daten.

Solange `firebase-config.js` nicht ausgefüllt ist, läuft nur der Probelauf (Daten bleiben im Browser).

## Einmalig einrichten
1. https://console.firebase.google.com › Projekt hinzufügen, z. B. „schlagkartei“ (Analytics aus).
2. Firestore Database › Datenbank erstellen, Standort `europe-west3` (Frankfurt), Produktionsmodus.
3. Firestore › Regeln: Inhalt von `firestore.rules` einfügen und veröffentlichen.
4. Authentication › Anmeldemethode: **Google** einschalten. Unter Einstellungen › Autorisierte Domains die Adresse dieser App (`….github.io`) hinzufügen.
5. Projekteinstellungen › Meine Apps › Web-App hinzufügen, die Werte aus `firebaseConfig` in `firebase-config.js` eintragen.

## Betrieb oder Person freischalten
Firestore › Daten › Sammlung `freigabe`, Dokument-ID = Google-E-Mail in Kleinbuchstaben, zwei Textfelder:
- `betrieb`: Kennung ohne Leerzeichen, z. B. `mueller` (gleiche Kennung = gemeinsame Kartei)
- `recht`: `schreiben` oder `lesen`

Zum Sperren das Dokument löschen. Die Daten des Betriebs bleiben erhalten.

## Daten aus dem Probelauf übernehmen
Im Probelauf unter Export „Sicherung speichern“, nach der Anmeldung unter Export „Sicherung einspielen“.
