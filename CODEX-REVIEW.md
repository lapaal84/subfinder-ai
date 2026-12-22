# Granskningsunderlag för Codex · 0.7.6

- Gren: claude/security-email-hunter-0.7.6
- Kod-commit: 4cdeb5d. Senare commits på grenen ändrar bara dokument och .gitignore.
- Bas: 115c805 (0.7.5, PR #11). Jämför med `git diff 115c805..4cdeb5d`.

## Ändrade appfiler

mail-worker.js, email.js, index.html, memory.js, mail-queue.js, oauth.js, sw.js, tools/seal.py och nya shield.js. oauth.html har bara ny version och hash.

## Granska helst detta

1. `Shield.mail`: kan en verklig kod passera nu när hela mejlet inte alltid kastas? Reglerna är medvetet mindre grova än i 0.7.5.
2. `phishing`: listan är smalare än tidigare. Bedöm om något viktigt försvann.
3. `renew` och `revoke`: kan en åtkomst bytas till fel konto, läcka till huvudfliken eller leva kvar efter återkallelse?
4. `planned`, `lanes` och `screen`: avbrott, dubbletter och risken för falskt "Komplett".
5. `workerPolicy` i sw.js: är sökvägarna rätt, och gäller den i Playwrights WebKit?
6. `detect` i index.html: risk för falska serier vid täta köp.
7. `linkCopies`: kan två verkliga avtal slås ihop?
8. mail-queue.js: högst 6 000 enheter per rullande minut även med fyra samtidiga lätta svar.

## Kända risker och åtgärder

Se [säkerhetsgranskningen](SAKERHET-0.7.6.md) och [hotmodellen](HOTMODELL.md).

## Tester

Kommandon och utfall finns i [testresultaten](TESTRESULTAT-0.7.6.md). Playwrights WebKit är inte kört och bör köras av Codex. Bedöm också testernas kvalitet: Google-svar är simulerade.

## Lämna tillbaka

Ange allvarlighetsgrad, fil, rad, konkret indata och följd. Kritiska och höga brister blockerar publicering. Efter rättning räcker riktade kontroller av berörda delar.
