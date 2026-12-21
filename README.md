# Tausend

Ein VR-Spiel für die Quest im Browser. Reines JavaScript mit three.js (liegt bei), kein Build, im Browser ganz ohne Bild- und Audiodateien.

## Auf die Quest per USB

Entwicklermodus und USB-Debugging müssen an sein. In diesem Ordner:

    python -m http.server 8000
    adb reverse tcp:8000 tcp:8000

Dann im Quest-Browser `http://localhost:8000` öffnen und "In VR starten" antippen. `localhost` gilt als sichere Adresse, daher braucht es weder Zertifikat noch Chrome-Flag. Jeder HTTPS-Webspace tut es genauso.

## Steuerung

| | Controller | Hände | Maus |
|---|---|---|---|
| Schwarm schicken | Trigger halten | Daumen und Zeigefinger zusammen | linke Taste halten |
| Fächer, wirft Tinte zurück | Greiftaste halten | Faust | rechte Taste oder Leertaste |
| Bildrate anzeigen | Stick drücken | | |

Gespielt werden kann komplett mit bloßen Händen. Eine erkannte Geste färbt die Finger der Papierhand rot. Beim ersten Start gibt es eine kurze Übung, später hängt dafür ein Zettel "Üben" im Titel. Handfläche beim Kneifen nach vorn halten: zeigt sie zum Gesicht, öffnet die Quest ihr Systemmenü.

## Als App auf der Quest

Unter `app/` wird aus demselben Code eine eigenständige App (`de.zuhause.tausend`), ohne Browser und ohne Netz. Sie läuft auf [@iwer/native](https://github.com/meta-quest/immersive-web-emulation-runtime), Metas noch experimenteller nativer WebXR-Laufzeit.

```bash
cd app && npm install && npm run build
```

Danach liegt `app/tausend.apk` da. Unter Windows installiert ein Doppelklick auf `INSTALLIEREN.bat` sie per USB (die APK muss danebenliegen), sonst geht `adb install -r tausend.apk`. In der Brille steht sie unter "Unbekannte Quellen".

Die Laufzeit kennt weder Filter noch Hall noch Oszillatoren. Deshalb sind die Instrumente der App aus `js/audio.js` vorgebacken (`npm run klang`, Ergebnis in `app/klang/`), und `js/klang.js` spielt sie. Komponiert wird weiterhin live.

## Aufbau

`js/cranes.js` Schwarm, `js/foes.js` Gegner, `js/whale.js` Endgegner, `js/game.js` Ablauf und Balance, `js/world.js` Papiertheater, `js/palette.js` Tageszeiten, `js/audio.js` Musik und Klang, `js/input.js` Controller, Hände, Maus.

Schriften: Dela Gothic One, Zen Kaku Gothic New (beide SIL Open Font License). three.js: MIT.
