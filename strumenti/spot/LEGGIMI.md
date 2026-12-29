# Spot di Diaframe (60 secondi, 1920×1080)

Il filmato si costruisce da solo dai file di questa cartella; immagini e musica sono originali e i dati mostrati sono inventati.

- `arte.js` disegno del bambino, opere e aste di prova · `mondo.js` scene 3D · `film.html` montaggio, testi e tempi · `musica.py` musica
- `riprese.mjs` apre Diaframe come ospite (senza Firebase) e fotografa le schermate · `prepara.mjs` piccolo server locale

Per rifarlo (servono Playwright, ffmpeg, numpy, carattere Inter), con `SPOT_OUT` = cartella di lavoro:

1. `node provini.mjs foto` dopo aver creato le immagini con `node riprese.mjs` (la prima volta: riprese, foto, riprese)
2. `qr.svg` nella cartella di lavoro: codice QR di `https://ildiaframmafoto-rgb.github.io/diaframe-app/app/?prova`
3. `python3 musica.py $SPOT_OUT/musica.wav`
4. `node gira.mjs 0 4` … `node gira.mjs 3 4` insieme (fotogrammi in `fot/`), poi ffmpeg a 30 fotogrammi al secondo.

Provini di singoli istanti: `node gira.mjs t 4.6 23.6 54`.
