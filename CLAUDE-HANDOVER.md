# Överlämning från Claude till Codex · 0.7.6-r4

- Gren: claude/security-email-hunter-0.7.6, [PR #12](https://github.com/lapaal84/subfinder-ai/pull/12), fortsatt utkast
- Granskad bas: ffa25650e4b61863b60109a3b09dde4f0d1fb4dd
- **Korrigeringscommit: 812883c**. Senare commits ändrar bara dokument.
- Avvikelser i A, C, D och E: [KORRIGERING-4-0.7.6.md](KORRIGERING-4-0.7.6.md). B och F är inte ändrade.

Main, PR #11 och den publicerade appen är orörda. Claude saknar skrivåtkomst till GitHub och levererar bundle och ZIP. Ingen publicering eller sammanslagning utan användarens godkännande.

## Riktad verifiering

1. `git bundle verify` och `git diff ffa2565..812883c`. Kontrollera att de tre Codex-rapporterna är oförändrade.
2. Upprepa de fyra avvikelserna med egna indata, inte bara testernas.
3. Kör `node --test tests/*.cjs`, `python tests/test_project.py` och webbläsarsviterna, däribland nya tests/test_round4_browser.py. Kör även med `ENGINES=webkit`, som **inte är kört** av Claude.

## Granska särskilt

- `dropValues`, `fieldValue` och `clauseValue` i shield.js: finns ett lösenord som undantas, eller legitim text som stoppas i onödan?
- `supported`, `prospect` och `completed` i mail-worker.js: verklig kredit som tolkas som erbjudande.
- `gmailBody`: exakt storleksjämförelse och status för format som inte stöds.
- Överlappningsblocket i `reconcile`: blandade priser, valutor, flera serier och serier som användaren själv har bekräftat.
- tools/testkit.py: att app/ är oförändrad och att mejl/ aldrig kan nå Google.

## Därefter

Efter godkänd verifiering gör användaren [de syntetiska enhetsproven](ENHETSTEST-R4-GUIDE.md). Prov med riktig Gmail följer [checklistan](ENHETSTEST-0.7.6.md) och kräver separat godkännande. Archive Hunter och PayPal Hunter är inte påbörjade.
