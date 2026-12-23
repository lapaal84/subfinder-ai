# Utvecklingsplan

- **Färdigt på main 0.7.4** Lokal Handelsbanken-import, Gmail med flera konton, återupptagning, PWA, källor och utkast.
- **Ingår sedan 0.7.1** Projektminne, reklamfilter, klassificering, kostnadsbevis, kontouppgifter, granskningsvy och tester. [Läge](OVERLAMNING.md).
- **Pågår** Granskning av [Smart Memory 0.7.5](GRANSKNING-0.7.5.md). Payment Hunter ingår sedan 0.7.3.
- **Nästa steg** Behåll Gmail-lagring avstängd. Klarlägg villkoren enligt [granskningen](GOOGLE-POLICY-0.7.5.md). Utvärdera lokal Takeout-import separat och prova bankkopior via Filer. Jämför verklig tid med och utan återbruk, kontrollera minne, återanslutning och hemskärmsläge på iPad och iPhone. Prova kontoseparation och samordnad bankkostnad. Kontrollera Gmail-projektets standardnivå.
- **Planerat 0.8** Fördjupa avstämningen efter enhetsprov. Utvärdera manuellt godkännande av osäkra kopplingar och fler namnvarianter.
- **Uppskjutet** Vidareutveckling för Microsoft, Outlook, Hotmail, iCloud och Yahoo tills kärnflödena är tillförlitliga.
- **Idéer** Fler lokala språkregler och förvalda officiella guider efter verifiering.

## Versionsplan

- **0.7.6 · korrigerad i omgång 5 (r5), väntar på Codex** Security & Email Hunter. [Läge](CLAUDE-HANDOVER.md).
- **0.7.7** [Archive Hunter](ARCHIVE-HUNTER-PLAN.md).
- **0.7.8** Bättre samordning mellan bank, mejl och arkiv.
- **0.7.9** Stabilisering och sluttestning.
- **1.0.0** Stabil version efter godkända tester och granskningar. Egen domän bör vara på plats.

## PayPal Hunter · beslutad inriktning, ej implementerad

Versionsnummer är inte bestämt. Från första versionen ska flera PayPal-konton stödjas, utan onödig gräns för antalet.

- Lokal import av betalningshistorik från flera konton, med analys per konto och gemensamt.
- Kontoisolering. Konton kan läggas till och raderas var för sig.
- Identifiering av abonnemangstjänsten bakom betalningen.
- Matchning mot bank, Gmail och framtida mejlarkiv, med skydd mot dubbelräkning. Samma krav på stark gemensam referens som mellan Gmail-konton.
- Frivillig krypterad lagring av tillåtna uppgifter.
- Officiell skrivskyddad API-åtkomst för privatkonton utreds separat. Inget är verifierat om att den finns.
- Aldrig PayPal-lösenord, betalningar, överföringar eller automatiska uppsägningar.
