# Testresultat 0.7.6

2026-12-22, kod-commit 4cdeb5d, Linux. Allt är syntetiskt och simulerat. **Inga fysiska enheter och inget riktigt Gmail.**

| Kontroll | Motor | Utfall |
|---|---|---|
| Tidigare Node-tester, oförändrade | Node 22 | 149 av 149 |
| Nya Node-tester | Node 22 | 40 av 40 |
| tests/test_project.py | Python | Godkänt |
| tests/test_app.py, 320, 390 och 820 px | Chromium 159 | Godkänt |
| tests/test_mail.py | Chromium 159 | Godkänt |
| POLICY_TEST=1 och SMART_TEST=1 | Chromium 159 | Godkänt |
| tests/test_upgrade.py, tio äldre versioner | Chromium 159 | Godkänt |
| tests/test_security_center.py | Chromium 159 | Godkänt |
| tests/test_webkitgtk.py | WebKitGTK 2.52.6 | Godkänt |
| Playwrights WebKit | – | **Inte kört**, nedladdningen var blockerad i miljön |

WebKitGTK-provet omfattar offlinepaket, nätspärr, bankimport, bankminne, Balanserad, förlängning och återkallelse. Det ersätter inte de äldre WebKit-sviterna. Codex bör köra test_app, test_mail, test_upgrade och test_security_center med Playwrights WebKit.

Nytt i testerna: tests/test_shield.cjs (14), tests/test_email_hunter.cjs (17) och tests/test_bank.cjs (9). Av de 26 i de två sista faller 21 mot 0.7.5. De övriga skyddar beteende som redan fungerade.

## Fel som testerna hittade under arbetet

- Fuzztestet hittade låsningen vid många radbrytningar.
- Säkerhetsdiagnostiken visade att IBAN följt av personnummer maskerades ofullständigt.
- WebKit-provet visade att knapparna i säkerhetscentret aktiverades för sent.

```sh
node --test tests/*.cjs
python tests/test_project.py
python tests/test_app.py
python tests/test_mail.py
POLICY_TEST=1 python tests/test_mail.py
SMART_TEST=1 python tests/test_mail.py
python tests/test_upgrade.py
python tests/test_security_center.py
xvfb-run -a python tests/test_webkitgtk.py
```

## Efter korrigering, c53ac08

Tabellen ovan gäller den första leveransen. Resultat efter korrigeringen, 2026-12-23:

| Kontroll | Chromium 159 | WebKitGTK 2.52.6 | Playwrights WebKit |
|---|---|---|---|
| test_app.py | Godkänt | Ej tillämpligt | **Inte kört** |
| test_mail.py, även POLICY_TEST och SMART_TEST | Godkänt | Ej tillämpligt | **Inte kört** |
| test_upgrade.py, elva äldre byggen | Godkänt | Ej tillämpligt | **Inte kört** |
| test_security_center.py | Godkänt | Ej tillämpligt | **Inte kört** |
| test_correction_browser.py | Godkänt | Ej tillämpligt | **Inte kört** |
| test_webkitgtk.py: paket, nätspärr, modulfel, bank, minne, tvåsteg, förlängning, återkallelse | Ej tillämpligt | Godkänt | Ej tillämpligt |

Node: 215 av 215. 189 tidigare, varav ett ändrat enligt H3, och 26 nya. Mot den granskade koden faller 19 av de 26. De sju övriga skyddar beteende som redan höll, bland annat kvottakten. Historiska uppgraderingar provas bara i Chromium. Kvotprovet är en simulering av kön, inte en mätning mot Google.
