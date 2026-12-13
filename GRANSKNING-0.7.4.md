# SubFinder AI 0.7.4 · Performance Update

Utgår från 0.7.3 i 587813f, [PR #9](https://github.com/lapaal84/subfinder-ai/pull/9). Utvecklingsgren [codex/performance-0.7.4](https://github.com/lapaal84/subfinder-ai/tree/codex/performance-0.7.4). Publicering kräver separat godkännande.

## Utgångsläge och vägval

Det [anonymiserade iPad-provet](TESTRESULTAT.md) av 0.7.3 visade åtkomstavbrott vid en femårig djupsökning, bevarade delresultat och risk för oavsiktlig omstart. Ett konto slutförde med 6 029 lästa mejl. Uppgiften minst en timme är en användaruppskattning. Ingen instrumentering av verklig Gmail eller enhet finns.

I 0.7.3 kunde en långsam hämtning blockera alla konton. En ny ordinarie sökning hämtade om tidigare lästa mejl. Växande översikter byggdes om även när enstaka träffar tillkom. [Prestandarapporten](PRESTANDA-0.7.4.md) innehåller metoder, rådata, mätvärden och Googles officiella källor.

| Område | Ändring och avgränsning |
|---|---|
| Transport | En arbetare per konto som tidigare. Separata anropsbiljetter, avtappning per konto med upp till två samtidiga hämtningar och högst åtta i fliken. Kvot per metod och gemensam projektpaus. |
| Felvägar | Försiktigare takt vid hög latens och fel. Vid stopp bevaras sidan och mängden redan behandlade ID:n. Vänta in avbrutna hämtningar innan jobbläget lämnas tillbaka. Nyckeln för återupptagning är färdigbehandlade ID:n, inte senast inkomna svar. |
| Analys | Snabb och djup använder sina tidigare riktade sökord. Grundlig listar alla tillgängliga meddelanden i perioden utom utkast, även arkiv, kampanjer, skräp och papperskorg. Bilagor öppnas inte. Tidigare skydd och storleksgränser för MIME kvarstår. Ingen ytterligare bortfiltrering för att spara tid. |
| Återbruk | Ny ID-inventering och kontroll av Gmail-historik inom kontots arbetare. Återbruk av fullständiga sammanfattningar mellan lägen, även negativa resultat. Ändrade meddelanden hämtas på nytt vid träff. Historikfel 404 tömmer återbruket. Vid ofullständig läsning kan hel omstart behövas. |
| Lokal prestanda | Direkt byteavkodning och lokalt index över bankdatum, belopp och historik. Fördröjda uppdateringar under sökning, knapp för senaste delresultat, högst 25 vanliga e-postkort per sida. Totalsummor beräknas över samtliga grupper. Övriga källor efter de fem första byggs när användaren öppnar dem. |
| Behörighet | Använd Återanslut och fortsätt när åtkomsten gått ut. Officiell OAuth kräver användarens medverkan. Profilen måste matcha föregående konto. Samma period och läge, tidigare val, lokala resultat, väntetid och sökposition följer med. En ny biljett placeras i den delade kön. Exakt tidigare FIFO-plats reserveras inte under frånkoppling. |
| Omstart | Vid befintligt resultat visas dialog. Fortsätt tidigare sökning visas när det finns en pausad position. Sök efter nya mejl inventerar valt läge och period med återbruk. Starta om hela sökningen hämtar på nytt. Båda ersätter tidigare position vid bekräftelse. Tidigare träffar är synliga medan nya läggs till och urvalet ersätts när körningen är komplett. Djupsökning lägger till resultat. |
| Status | Hittade hittills, nyanalyserade, återanvända, återstående, hastighet, ungefärlig återstående tid när tillräckligt underlag finns samt tid i aktiv körning, kö och API. Aktiv tid avser förfluten tid med sökjobb inklusive kvotväntan. Överlappande anrop summeras separat. Delvis slutförd mätare når inte fullt utslag. |

## Tester och säkerhetsgranskning

139 Node-tester godkändes inklusive tidigare 129. Webbläsarsviterna i Chromium och WebKit omfattar bankimport, sökflöden, felaktigt och korrekt kontoval, manuella ändringar, uppsägningshjälp, omstartsval och simulerade avbrott. Sju uppgraderingar samt offlineomladdning provades i Chromium. Se [testlogg](TESTRESULTAT.md) och [prestandamätning](PRESTANDA-0.7.4.md).

Gmail-ID och OAuth-kod jämfördes mot basen. Ingen ny behörighet, klienthemlighet, extern tjänst, betald nivå, automatisk förnyelse, utskick eller uppsägning. history.list på samma Gmail-värd använder befintlig gmail.readonly. Inga bankrader lämnar sidan. Befintliga förvalda förmedlarnamn kan ingå i en uttryckligt startad Gmail-fråga. Åtkomst och sammanfattningar finns i minnet. Vid byte av arbetare överförs söktillstånd och sammanfattningar via huvudtråden utan åtkomsttoken. Inget sådant går till service worker. Diagnostik och cache är versionsmärkta. Reproducerbar försegling, SRI, CSP, nätgränser, åtta offlinefiler och interna dokumentlänkar har kontrollerats.

## Kvarstående risker och godkännandeprov

1. **Prestanda på enheten.** Högre observerade tillfälliga Node-minnestoppar vid 50 000 mejl. Testa först ett mindre urval. Kontrollera sedan en lång femårig sökning med två konton i både Safari och hemskärmsläge. Håll appen i förgrunden. En stängd eller av operativsystemet avslutad flik förlorar sessionsdata.
2. **Verifiera behörighet.** Prova utgången åtkomst, välj fel konto och därefter rätt konto. Kontrollera att ny inloggning öppnas, tidigare kort finns kvar och fortsättningen använder samma sökperiod. Reell Gmail, verklig iPad/iPhone och inloggad batch har inte testats med 0.7.4.
3. **Kontrollera projektnivå och kvoter.** Kontrollera Standard och faktiska gränser i Cloud Console. Ingen ändring av Cloud-inställningar har gjorts. Den lokala kön ser inte annan projekttrafik. Långvariga jobb kan behöva ny inloggning flera gånger.
4. **Precision.** Kontrollera tidigare samordnade kort, separata bankserier och rätt konto före och efter sökning. Ändringar under en redan pågående lång inventering kan slå igenom först vid nästa körning. Vid föråldrad historik och osäkerhet om gamla tillägg från djupsökning, kör en komplett ny ordinarie sökning. Ingen exakt kontinuerlig synkronisering utlovas.
5. **Rapportering.** Dokumentera endast aggregerat antal, sökläge, period, aktiv tid, antal återbruk, feltyp och om resultatet bevarades. Publicera inga identifierbara uppgifter.
