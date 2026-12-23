# Överlämning från Claude till Codex · 0.7.6-r5

- Gren: claude/security-email-hunter-0.7.6, [PR #12](https://github.com/lapaal84/subfinder-ai/pull/12), fortsatt utkast
- Granskad bas: 1c49e2200aaebfb0389de88fa665557f7124dd86
- **Korrigeringscommit: b1bbfcd**. Senare commits ändrar bara dokument.
- Fynd E4: [KORRIGERING-5-0.7.6.md](KORRIGERING-5-0.7.6.md). A, B, C, D och F är inte ändrade.

Main, PR #11 och den publicerade appen är orörda. Claude saknar skrivåtkomst till GitHub och levererar bundle och ZIP. Ingen publicering eller sammanslagning utan användarens godkännande.

## Riktad verifiering av E4

1. `git bundle verify` och `git diff 1c49e22..b1bbfcd`. I appen är bara email.js ändrad, utöver hashar i index.html och sw.js. Kontrollera att de fyra Codex-rapporterna är oförändrade.
2. Upprepa E4 med egna priser, banktexter och ordningar, inte bara testernas.
3. Kör `node --test tests/*.cjs`, `python tests/test_project.py` och webbläsarsviterna, däribland nya tests/test_round5_browser.py. Kör även med `ENGINES=webkit`, som **inte är kört** av Claude.

## Granska särskilt

- `seriesEvidence`: `changed`, `apart` och `backed`. Kan två verkliga avtal tolkas som en prisändring?
- `withoutNumber`: banktext med nummer som tillhör ett annat avtal.
- `reconcile`: `separate`, `linked`, `joined` och valet av senaste pris (`newer`).
- `settleCosts`: jämförelsen med tidigare priser.
- `costNote`: stämmer texten med summan i alla lägen?
- `forgetLinks`: ingen koppling till ett frånkopplat konto finns kvar.

## Därefter

Efter godkänd verifiering gör användaren [de syntetiska enhetsproven](ENHETSTEST-R5-GUIDE.md). Prov med riktig Gmail följer [checklistan](ENHETSTEST-0.7.6.md) och kräver separat godkännande. Archive Hunter och PayPal Hunter är inte påbörjade.
