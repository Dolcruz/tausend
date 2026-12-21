# Tausend

Ein VR-Spiel für die Quest im Browser. Reines JavaScript mit three.js (liegt bei), kein Build, keine Bilddateien, keine Audiodateien.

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

## Aufbau

`js/cranes.js` Schwarm, `js/foes.js` Gegner, `js/whale.js` Endgegner, `js/game.js` Ablauf und Balance, `js/world.js` Papiertheater, `js/palette.js` Tageszeiten, `js/audio.js` Musik und Klang, `js/input.js` Controller, Hände, Maus.

Schriften: Dela Gothic One, Zen Kaku Gothic New (beide SIL Open Font License). three.js: MIT.
