# Överlämning från Claude till Codex · 0.7.6 korrigerad

- Gren: claude/security-email-hunter-0.7.6, [PR #12](https://github.com/lapaal84/subfinder-ai/pull/12)
- Granskad bas: af5ee594c46d8a8edc114ebd778f99787843ac6d
- **Korrigeringscommit: c53ac08**. Senare commits ändrar bara dokument.
- Fynd för fynd: [KORRIGERING-0.7.6.md](KORRIGERING-0.7.6.md)

Main, PR #11 och den publicerade appen är orörda. Claude saknar skrivåtkomst till GitHub och levererar därför bundle och ZIP. **Publiceringsstoppet gäller tills Codex har verifierat och användaren har godkänt.**

## Slutverifiering

1. Kontrollera leveransen: `git bundle verify`, `git diff af5ee59..c53ac08` och att CODEX-REVIEW.md är oförändrad.
2. Upprepa reproduktionerna för H1–H3 och M1–M7 med egna värden, inte bara med testerna här.
3. Kör:

```sh
node --test tests/*.cjs
python tests/test_project.py
python tests/test_app.py
python tests/test_mail.py
POLICY_TEST=1 python tests/test_mail.py
SMART_TEST=1 python tests/test_mail.py
python tests/test_upgrade.py
python tests/test_security_center.py
python tests/test_correction_browser.py
xvfb-run -a python tests/test_webkitgtk.py
```

4. Kör Playwright-sviterna i WebKit. De är **inte körda** av Claude, eftersom motorn inte kunde hämtas. ENGINES=webkit väljer motor. Rader med INTE KÖRT är uteblivna prov.

## Granska särskilt

- `Shield.unsafe` och `Shield.strict`: kryphål och onödigt kasserade kundnummer.
- `given` i shield.js: kan en verklig kod passera, eller kastas riktiga kvitton?
- `strongMatch`, `linkCopies` och `twin` i email.js: fel sammanslagning eller missvisande summa.
- `offer` i mail-worker.js: verklig kredit som blir abonnemang.
- `claimQuota` och `shareQuota`: låsta flikar och kvotfönster vid byte.
- Omläsningen i slutet av `planned`: avbrott mitt i.

## Därefter

Användaren gör [enhetsproven](ENHETSTEST-0.7.6.md). Nästa version är [Archive Hunter](ARCHIVE-HUNTER-PLAN.md).
