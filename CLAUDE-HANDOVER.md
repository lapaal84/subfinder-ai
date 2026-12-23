# Överlämning från Claude till Codex · 0.7.6, omgång 3

- Gren: claude/security-email-hunter-0.7.6, [PR #12](https://github.com/lapaal84/subfinder-ai/pull/12), fortsatt utkast
- Granskad bas: d9d46956294de1aa8d5bc39cf6bb4e395ec4d14e
- **Korrigeringscommit: 7c1f553**. Senare commits ändrar bara dokument.
- Fynd A–F: [KORRIGERING-3-0.7.6.md](KORRIGERING-3-0.7.6.md)

Main, PR #11 och den publicerade appen är orörda. Claude saknar skrivåtkomst till GitHub och levererar bundle och ZIP. Ingen publicering eller sammanslagning utan användarens godkännande.

## Riktad verifiering

1. `git bundle verify` och `git diff d9d4695..7c1f553`. Kontrollera att CODEX-REVIEW.md och CODEX-SLUTGRANSKNING-0.7.6.md är oförändrade.
2. Upprepa A–F med egna indata, inte bara testernas.
3. Kör `node --test tests/*.cjs`, `python tests/test_project.py` och webbläsarsviterna, däribland nya tests/test_round3_browser.py. Kör även med `ENGINES=webkit`, som **inte är kört** av Claude.

## Granska särskilt

- `Shield.check`: hemligheter som passerar och legitim text som stoppas i onödan.
- `draftEditor`: finns någon väg ut ur rutan som inte kontrolleras?
- `resolve`, `mailboxCells` och `groupSubscriptions`: sammanslagning i kedjor och delning vid konflikt.
- `settleCosts` och blocket med `covered` i `reconcile`: summan med blandade bankserier och egna val.
- `gmailBody` och `contentState`: MIME-strukturer där status blir fel.
- `supports`, `planEvidence` och `direct` i mail-worker.js: verklig kredit som missas.
- `claimQuota`, `shareQuota` och `ready` i kön: låsta flikar och överskriden minut.

## Därefter

Efter godkänd verifiering gör användaren [enhetsproven](ENHETSTEST-0.7.6.md), först med syntetiska data. Archive Hunter och PayPal Hunter är inte påbörjade.
