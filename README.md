# SNES HD Remaster

Lauf 50400725550 erzeugte native Objekte. GitHub Actions kompiliert nun mit
emcc und em++ und verlinkt den Core mit dem Browser-Frontend. Der Branch
`browser` wird automatisch erzeugt.
Render veröffentlicht über render.yaml nur dessen Verzeichnis `web` als Static Site.

## Lokal testen

    git fetch origin browser
    git worktree add --detach ../snes-player origin/browser
    python3 -m http.server 8123 --bind 127.0.0.1 --directory ../snes-player/web

Unter http://127.0.0.1:8123 den Spieltest starten, mit Links/Rechts bewegen
und HD abwechselnd ein- und ausschalten. Das Testprogramm entsteht im Browser
aus demo.js. Die eigene .sfc- oder .smc-Datei über „ROM öffnen“ auswählen.
Keine ROM in den Projektordner legen. Die Anwendung lädt die Datei in den
Arbeitsspeicher. Neu oder Neuladen verwirft den Zustand einschließlich Spielständen.

## Texturersatz

Im pausierten Bild oben links auf ein 8×8-Motiv tippen und unter
„Eigene HD-Textur“ ein eigenes 32×32-PNG wählen. Die gelbe Markierung zeigt
die Auswahl. Einfarbige Muster sind ausgeschlossen. Alle pixelgenauen Treffer
im fertigen Bild werden ersetzt, auch außerhalb des ursprünglichen Rasters.
Gleiche Motive teilen sich die Ersetzung. Für andere Animationsphasen, Paletten
oder teilweise verdeckte Motive sind weitere Vorlagen nötig. Kein Zugriff auf
einzelne PPU-Ebenen. Die Zuordnungen gelten bis zum Neuladen.

Snes9x unterliegt den [Lizenzbedingungen des Projekts](https://github.com/libretro/snes9x/blob/af870e0e46e02c64818d02db221040cc06d4aafc/LICENSE).

Automatischer Test bei laufendem lokalem Server mit Python, Playwright und Chromium

    python3 tests/player.py

## Wiese in 2,5D

Die Option HD ×4 aktiviert automatisch die neue Gras- und Erdtextur auf
erkannten Plattformen, Stufen und einzelnen Schrägen. Das Material folgt dem Bildlauf, solange
die typische Graskante sichtbar bleibt. Stehende grüne, gelbe, blaue und graue
Röhren bekommen eine Schattierung in ihrer Originalfarbe. Verdeckungen, andere Paletten und abgeschnittene Ränder können die Erkennung unterbrechen. Die PNG-Datei enthält nur das neue Material.

Optionaler lokaler Test mit der europäischen 512-KiB-Version außerhalb des Repos

    python3 tests/meadow.py ../snes-player/web /privat/spiel.sfc

Der Test verwendet Chromium mit lokal abgefangenen Anfragen. Er startet
einen Spielstand und kontrolliert den Boden, Stufen, einen Busch und vier Röhrenfarben nach Bewegung und Sprüngen.

## Android

Android 10 oder neuer, System WebView aktuell halten. Die App startet im
Querformat und benötigt keine Internetberechtigung. Über „ROM öffnen“ eine
lokale SFC, SMC oder eine ZIP mit SFC/SMC als erstem Eintrag auswählen.
Die ROM muss bei jedem Start neu ausgewählt werden. Reguläre Speicherstände
(SRAM) werden pro ROM lokal gesichert. Eine Deinstallation löscht sie.
„Neu“ beendet den laufenden Durchgang. Die App bietet keine Sofortspeicherung.
Licht, Sprungschatten und Röhrenspiegelungen sind angenäherte Bildschirmeffekte
für die unterstützte Spielversion. Figuren und Hintergründe bleiben im Original.

Der Workflow erzeugt im Branch browser unter out/player.apk ein **unsigniertes**
Paket. Für eine Installation mit Android SDK apksigner und eigenem Keystore
signieren. Den Schlüssel für Updates privat sichern. Der Emulator-Test nutzt
einen separaten Einmalschlüssel und ausschließlich das eingebaute Testspiel.

## Android 0.2 · Panorama

In Yoshi’s Island 1 und 2 nutzt der Renderer im Außenbereich zusätzlich die
Tiefenwerte von Snes9x. Die Landschaft scrollt langsamer als das Gelände.
Lichtpunkte auf dem See, Pollen, goldene Blöcke und Staub beim Landen folgen
dem Spieltakt. HD ×4 schaltet den Austausch ab und wieder an. Die Ebenenerkennung
ist an den festgelegten Core und die getesteten Farben gebunden. Bei abweichenden
Szenen bleibt der ursprüngliche Hintergrund erhalten. Figuren sind weiterhin
Originalsprites. Der Wasserfall gehört zur Panoramagrafik.

## Android 0.3 · Figuren und Karte

HD ×4 rekonstruiert Konturen aus den Originalfarben und schattiert sichtbare
Objekte anhand des Snes9x-Tiefenpuffers. Diese Stufe ist für die unterstützte
Version in allen normalen 256-Pixel-Szenen verfügbar. Die Karte erhält eigene
Land- und Wasserfarben. Titel und Spielauswahl verwenden das Panorama.
Für erkannte Bilder des kleinen Mario, laufende rote Koopas, rote Panzer,
offene Pflanzen und frontal sichtbare Münzen zeichnet art.js zusätzliche
Formen. Der Renderer verwendet die sichtbaren Originalpixel als Anker.
Andere Posen und Verdeckungen können zwischen den Detailstufen wechseln.
Die zusätzlichen Formen sind keine vollständigen Animationssätze.
Die Erkennung der beiden Außenlandschaften bleibt auf Yoshi’s Island 1 und 2
begrenzt. HD deaktivieren zeigt das unveränderte SNES-Bild.

## Android 0.4 · Power-ups und Yoshi

Die HD-Ansicht erkennt seitliche Posen von großem Mario, Cape- und Feuer-Mario
an Mütze und Sprite-Tiefe. Die Handschuhposition folgt den sichtbaren Pixeln.
Auf Yoshi gibt es eigene Kopfpositionen und eine neue Zeichnung für seine
aufrechte Pose. Bei anderen Posen bleiben Teile der Originalgrafik sichtbar.
Die Änderungen betreffen nur die Bildausgabe.

## Android 0.5 · Reitpose und Beeren

Bei aufrechter Kopfhaltung des gelben Yoshi folgen Schuhe und Reitpose den
sichtbaren Farbbereichen. Rote Beeren erhalten eine glänzende Oberfläche.
Bei laufenden roten Koopas werden Sohle und Glanz pro Fuß positioniert.
