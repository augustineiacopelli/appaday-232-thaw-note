# Thaw Note (AppADay 232)

A message frozen in a block of ice that melts at the real outdoor temperature where the reader is.

**Live:** https://augustineiacopelli.github.io/appaday-232-thaw-note/

## How it works

Write a note, pick a size (Ice Cube, Block or Glacier) and an open-by limit (1, 3, 7 or 14 days), and send the link. The reader chooses a city or ZIP, the phone's location, or an indoor shelf at 68 degrees. Warmth above 32 F melts the ice, sunshine helps a little, and time away counts. If it stays frozen the reader can bring it inside (when the sender allows it), and the limit always opens it. There is a 20 second sample on the home screen.

## Privacy

No account and no server. The message travels inside the link, so the ice is for fun and not security. The reader's place is rounded to one decimal (about 7 miles) and goes only to Open-Meteo. A typed name or ZIP goes to Open-Meteo's place search, or for some ZIPs to Zippopotam.us. The sender never sees it.

## Credit

[Weather data by Open-Meteo.com](https://open-meteo.com/), CC BY 4.0. Melt is calculated from their hourly data. Places from GeoNames. Free use is non-commercial.

## Files and tests

`index.html` is the whole app. `node test.js` checks the rules.

Part of [AppADay](https://augustineiacopelli.github.io/appaday/).
