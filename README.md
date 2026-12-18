# SNES HD Remaster

GitHub Actions verlinkt den Core aus Lauf 50400725550 mit dem Browser-Frontend.
Nach Ablauf des Artefakts kompiliert der Workflow den festgelegten Snes9x-Stand
mit Emscripten 3.1.64 neu. Der Branch `browser` ist ausschließlich generiert.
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
