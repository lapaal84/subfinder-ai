# Granskning 0.7.6 · Security & Email Hunter

Gren claude/security-email-hunter-0.7.6 från 115c805 (0.7.5). Kod-commit 4cdeb5d. Inte publicerad.

**Uppdatering:** Codex gav publiceringsstopp. Se [korrigeringen](KORRIGERING-0.7.6.md).

## Ändringar

- Email Hunter: läget Balanserad, förlängning av åtkomst, automatiska återförsök, exaktare förlopp och bredare sökord. [Detaljer](EMAIL-HUNTER.md) och [mätningar](PRESTANDA-0.7.6.md).
- Fem orsaker till missade abonnemang är rättade.
- Bank Hunter: två abonnemang hos samma leverantör delas upp, ett abonnemang hittas trots enstaka köp, flera prissteg och prissänkningar känns igen.
- Payment Hunter: 2Checkout, Cleverbridge, Xsolla, Digital River, Qliro och Probiller känns igen som förmedlare. De har inga länkar, eftersom inga har kunnat verifieras.
- [Privacy Shield](PRIVACY-SHIELD.md), återkallelse, nätspärr för arbetaren och säkerhetscenter. [Säkerhet](SAKERHET-0.7.6.md).

## Kvarstår

- Fysiska prov enligt [checklistan](ENHETSTEST-0.7.6.md), Playwrights WebKit och verklig återkallelse.
- Balanserad kan missa avtal som varken har sökbara ord, tydlig ämnesrad eller känd avsändare.
- Två abonnemang hos samma mottagare med samma datum och belopp räknas som dubblett.
- Uppdelningen av serier hanterar månadsbetalningar, inte blandade års- och månadsavtal.
- Permanent Gmail-lagring är avstängd.

[Testresultat](TESTRESULTAT-0.7.6.md) · [Underlag för Codex](CODEX-REVIEW.md)
