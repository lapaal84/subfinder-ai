# SubFinder AI · projektminne

## Ursprung och nuläge

Från lokal granskning av återkommande bankbetalningar till kombinerad sökning efter glömda abonnemang och hjälp att säga upp dem. Verifierbar historik börjar med 0.3.1 i index.html. Se [versioner, rapporter och PR](CHANGELOG.md). Version 0.7.3 har provats på fysisk iPad enligt [anonymiserade resultat](TESTRESULTAT.md). Main är 0.7.4. Smart Memory utvecklas på codex/smart-memory-0.7.5. Följ [överlämningen](OVERLAMNING.md) och [planen](ROADMAP.md).

## Karta för riktad läsning

- [index.html](index.html) innehåller svenska gränssnittet, lokal bankimport, grupper, kostnader och diagnostik. [manifest](manifest.webmanifest) och [sw.js](sw.js) hanterar installation och offlinepaket.
- [email.js](email.js) kopplar konton, jämför bankrader lokalt och bygger granskningskort och utkast. [mail-worker.js](mail-worker.js) läser meddelanden per konto och returnerar strukturerade signaler. [mail-queue.js](mail-queue.js) fördelar anrop.
- [OAuth](OAUTH.md), [inloggningsflik](oauth.html) och [oauth.js](oauth.js) beskriver och genomför läsbehörighet. [tools/seal.py](tools/seal.py) räknar om integritetsskyddet.
- [Tester](tests) täcker bank, e-post, kö, klassificering, säkerhet och uppgradering. [Incidenter och lösningar](KANDA-PROBLEM.md) anger skyddande test. [Beslut](BESLUT.md) motiverar lokalt arbetssätt. [Arbetsrutin](AGENTS.md) gäller varje ändring.

## Kontrollpunkter 0.7.1

- 0. Historik granskad mot Git och tidigare rapporter. Minnesdokumenten skapade före appändringar.
- 1. Kampanjsignaler och separata meddelandedelar. Node-sviter godkända.
- 2. Klasser för avtal, erbjudanden och förmedlade betalningar. Node-sviter godkända.
- 3. Priser per meddelande och konservativ bankmatchning. Node-sviter godkända.
- 4. HTML-fält, konfliktkontroll, utkast och fasta hjälplänkar. Node-sviter godkända.
- 5. Översikt, granskning, filter och sortering med simulerad kopiering i Chromium och WebKit. Node-sviter godkända.
- 6. Säkerhetskontroller och regression i Chromium samt WebKit, även cachebyte från 0.7. Node-sviter godkända.
- 7. Versionsrapport och minnesdokument för 0.7.1 färdigställda för granskning. Se [ändringarna och begränsningarna](GRANSKNING-0.7.1.md).

## Underhåll efter 0.7.1

Vid klassificeringsfel börja med reviewMessage, contextOf och pricing i mail-worker.js. För summering och bankmatchning se assess, currencyTotals och matchAll i email.js. För sammanblandning se groupSubscriptions, suggestMerchants och draftFields. Testa först med [syntetiska precisionsfall](tests/test_precision.cjs). Vid uppdateringar kontrollera även [projektets integritet](tests/test_project.py).

[PR #7](https://github.com/lapaal84/subfinder-ai/pull/7) sammanfogades till main som 79a09df.

## 0.7.2 · codex/subfinder-0.7.2

- 0. [Fysisk iPad 2026-12-13](TESTRESULTAT.md) med 0.7.1, två Gmail-konton och 365 dagars snabbsökning. 1 010 lästa, inga rapporterade API-fel. Handelsbanken fungerade. Prioritera rätt koppling och kostnad framför fler kandidater. 0.7.1 skickade enskilda rader till mejlanalysen, utan bankens periodmodell.
- 1. Medlemskap, konton, förbrukning och förmedlare. Node-sviter och projektkontroll godkända.
- 2. Avstäm hela betalningsserier med ömsesidigt entydig koppling. Node-sviter och projektkontroll godkända.
- 3. Gemensam översikt och analysbesked, båda importordningarna godkända i Chromium och WebKit. Node-sviter och projektkontroll godkända.
- 4. Kontroll av prisstöd, ålder och identitet samt slutlig regression i Chromium och WebKit. Node-sviter och projektkontroll godkända.
- 5. [Granskningsrapport](GRANSKNING-0.7.2.md) och överlämning. Se [beslut](BESLUT.md) och [öppna frågor](KANDA-PROBLEM.md). För serier börja i classify och publishBank i index.html, därpå seriesEvidence, reconcile och overview i email.js. Testa med [seriefallen](tests/test_series.cjs). Läsbehörighet, klient-ID och kö bevarade.

[PR #8](https://github.com/lapaal84/subfinder-ai/pull/8) sammanfogades till main som c5f75cc.

## 0.7.3 · Payment Hunter

- 0. Läst projektminnet och kontrollerat basen c5f75cc. [Fysisk iPad 2026-12-13](TESTRESULTAT.md) bekräftar 0.7.2 i ett fall. 882 utgifter, 14 serier, ett samordnat kort, 13 separata och 719 träffar efter filter. Prioritera bankserier utan mejl.
- 1. Bank Hunter med utdragstäckning, utgiftstyper och originalvaluta. Node-sviter och projektkontroll godkända.
- 2. Förmedlaralias, separata avtalsnycklar och lokala referenser. Node-sviter och projektkontroll godkända.
- 2b. Syntaxkontroll av inbäddad bankkod och korrigerat radslut. Node-sviter och projektkontroll godkända.
- 3. Riktad Gmail-sökning med eget tidsval, delresultat och återbruk per konto. Node-sviter och projektkontroll godkända.
- 4. Apple-kvitton, portalvägledning och villkorade utkast. Node-sviter och projektkontroll godkända.
- 5. Manuell seriedelning, kontoval och återställning i minnet. Node-sviter och projektkontroll godkända.
- 6. Betalningskort, uppsägningscentral och separata kostnadsgrupper. Node-sviter och projektkontroll godkända.
- 7. 129 Node-tester, Chromium, WebKit, uppgraderingar och säkerhetskontroller godkända. Node-sviter och projektkontroll godkända.
- 8. [Granskningsrapport](GRANSKNING-0.7.3.md), [tester](TESTRESULTAT.md) och [överlämning](OVERLAMNING.md) uppdaterade. Fortsätt med fysisk verifiering.
- [PR #9](https://github.com/lapaal84/subfinder-ai/pull/9) sammanfogad i 587813f.

## 0.7.4 · Performance Update

Bas 587813f, PR #9 sammanfogad. [iPad-provet](TESTRESULTAT.md) gav uppskattningsvis minst en timme för cirka 6 000 mejl.
- 0. Dokumenterat iPad-avbrott och bevarade delresultat. Node och projektkontroll godkända.
- 1. Mätt 0.7.3 före kodändring och kontrollerat Gmail-kvoter. Node och projektkontroll godkända.
- 2. Två samtidiga anrop per Gmail-konto efter stabil start, separata biljetter och återupptagning. Node och projektkontroll godkända.
- 3. Återbruk per konto, ändringskontroll, snabbare avkodning och lokalt bankindex. Node och projektkontroll godkända.
- 4. Glesare automatiska uppdateringar och högst 25 synliga e-postkort per sida. Node och projektkontroll godkända.
- 5. Kontospecifik återanslutning med bevarade träffar, cache och sökposition. Node och projektkontroll godkända.
- 6. Omstartsbekräftelse, fortsatt visning av tidigare träffar och sökstatistik. Node och projektkontroll godkända.
- 7. 139 Node-tester och webbläsarprov godkända, mätvärden och minnesrisk dokumenterade. Node och projektkontroll godkända.
- 8. [Granskning](GRANSKNING-0.7.4.md), [prestanda](PRESTANDA-0.7.4.md), [testlogg](TESTRESULTAT.md) och [överlämning](OVERLAMNING.md). För fortsatt arbete läs createMailQueue i mail-queue.js, changes och gmail i mail-worker.js samt choose, start, connect och refreshSoon i email.js. Testdata och körsätt i prestandarapporten.
- [PR #10](https://github.com/lapaal84/subfinder-ai/pull/10) sammanfogad i 9010f77.

## 0.7.5 · Smart Memory

Bas 9010f77. [Kvotkontroll](TESTRESULTAT.md) visar 15 000 respektive 6 000 per användare, faktisk tillämpning okänd. Ingen ändring av kön.
- 0. Läst projektminnet och granskat kvoter, användardataregler och synkronisering. Node och projektkontroll godkända.
- 1. Krypterade delar, atomära versionskontroller och nytt offlinepaket. Node och projektkontroll godkända.
- 2. Ogiltigförklara etikettändringar och flytta historik först vid slutförd bearbetning. Node och projektkontroll godkända.
- 3. Infört frivillig sparning, återställning, lås och krypterad kopia. Node och projektkontroll godkända.
- 4. Mätt fyra storlekar och provat sparning, synk och återställning i Chromium och WebKit. Node och projektkontroll godkända.
- 5. Skärpt fälturval och kontrollerat databasavbrott, kvotfel, flikar, bankval och automatlås. Node och projektkontroll godkända.
- [memory.js](memory.js) hanterar krypto och lagring. Läs [specifikationen](SMART-MEMORY.md) innan ändringar. I email.js finns setupMemory, state, flush och resumeStored. I mail-worker.js finns changes och gmail. Se [granskningen](GRANSKNING-0.7.5.md) och [mätningarna](PRESTANDA-0.7.5.md). Före publicering måste Google-villkor, lagring och export klarläggas.
- 6. Verifierat stängd flik, 6 000 plus 50, säkerhet och dokumentation. Node och projektkontroll godkända.

[PR #11](https://github.com/lapaal84/subfinder-ai/pull/11) är ett öppet utkast för 0.7.5.
- 7. Villkorsgranskning 2026-12-13. Efter granskning av Googles API-villkor §5 och Workspace-policyn spärrades Gmail-minne inklusive äldre kopior. Aktuellt format SF-BANK-1. 146 Node-fall och projektkontroll godkända. Nästa steg är särskild provning av lagringsgränsen.
- 8. [Google-granskning](GOOGLE-POLICY-0.7.5.md). Lokala standarddirektiv i Diagnostik, inga riktiga 200-svar verifierade. 149 Node-fall och POLICY_TEST godkända i båda motorerna. Tidigare beständigt mejlminne endast i syntetisk testkopia.
- 9. Aktuellt beslut ersätter etapp 0–6 för Gmail. Endast bankminne kan användas över sessionsgränser. Se [användning](SMART-MEMORY.md), [policy och öppna frågor](GOOGLE-POLICY-0.7.5.md), [testlogg](TESTRESULTAT.md) och [överlämning](OVERLAMNING.md). Inget klartecken för publicering.

## 0.7.6 · Security & Email Hunter

Bas 115c805, gren claude/security-email-hunter-0.7.6. Claude har tagit över programmeringen.
- 0. Verifierat grenar, PR #11 och 149 tester. Kvoter och metodkostnader kontrollerade hos Google.
- 1. Integritetsfilter, linjär mejltolkning, Balanserad, förlängning, återkallelse, flera avtal per leverantör och filgränser.
- 2. Säkerhetscenter, nätspärr för arbetaren och webbläsartester.
- 3. Prov i WebKitGTK.
- 4. [Mätning](PRESTANDA-0.7.6.md) med facit. Kod-commit 4cdeb5d.
- 5. Dokumentation. Läs [granskningen](GRANSKNING-0.7.6.md), [Email Hunter](EMAIL-HUNTER.md), [filtret](PRIVACY-SHIELD.md), [hotmodellen](HOTMODELL.md) och [överlämningen](CLAUDE-HANDOVER.md).
- 6. [Oberoende granskning](CODEX-REVIEW.md) av Codex, af5ee59. Publiceringsstopp med tre höga, sju medelhöga och två låga fynd.
- 7. [Korrigering](KORRIGERING-0.7.6.md) i c53ac08. Alla tolv fynd och kvotsamordning mellan flikar. Väntar på Codex slutverifiering.
- 8. [Slutgranskning](CODEX-SLUTGRANSKNING-0.7.6.md) av Codex, d9d4695. Sju fynd verifierat åtgärdade, fem delvis. Sex medelhöga fynd A–F.
- 9. [Korrigeringsomgång 3](KORRIGERING-3-0.7.6.md) i 7c1f553. Väntar på riktad verifiering.
- 10. [Slutverifiering r3](CODEX-SLUTVERIFIERING-R3.md) av Codex, ffa2565. B och F åtgärdade, A, C, D och E delvis.
- 11. [Korrigeringsomgång 4](KORRIGERING-4-0.7.6.md) i 812883c, r4. Fyra avvikelser åtgärdade och [syntetiskt enhetstestpaket](ENHETSTEST-R4-GUIDE.md) förberett. Väntar på riktad verifiering.
- 12. [Verifiering av r4](CODEX-SLUTVERIFIERING-R4.md) av Codex, 1c49e22. A, C och D åtgärdade. Ett kvarstående fel i E, kallat E4.
- 13. [Korrigeringsomgång 5](KORRIGERING-5-0.7.6.md) i b1bbfcd, r5. E4 åtgärdat och [testguiden](ENHETSTEST-R5-GUIDE.md) utökad med prisändring. Väntar på riktad verifiering.
