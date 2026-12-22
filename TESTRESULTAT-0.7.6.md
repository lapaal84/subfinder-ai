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
