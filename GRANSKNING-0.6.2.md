# SubFinder AI 0.6.2 – granskning av sökning och kvothantering

Utgår från main vid 79a3ea1. Granskningsgren är codex/email-hunter-0.6.2. Användaren har rapporterat att två Gmail-konton kunde anslutas på iPad i föregående version men att sökningen avbröts. Den här versionen har testats med syntetiska brevlådor. Vi har inte kontrollerat användarens Google Cloud-kvot eller reproducerat händelsen på en fysisk iPad.

## Kvot och belastning

[Googles dokumentation för Gmail API](https://developers.google.com/workspace/gmail/api/reference/quota) läst 12 december 2026 anger 6 000 kvotenheter per minut per användare och projekt samt 1 200 000 per minut per projekt. getProfile och labels.list kostar 1 vardera, messages.list 5 och messages.get med format=full 60. Metadata kostar 20 men saknar brödtext. Vi använder en hämtning av innehållet per utvalt mejl för att kunna matcha belopp utan ett separat metadataanrop. Kontrollera alltid projektets faktiska kvoter i Google Cloud. Inga betaltjänster eller uppgraderingar av kvotnivå har aktiverats.

Den tidigare gränsen 100 ms mellan starter per konto tillät teoretiskt 36 000 enheter per minut vid kort svarstid och hela mejl. Det är en sannolik förklaring men ett 403-svar kan också bero på behörighet eller projektpolicy.

- En gemensam kö per öppen appflik ger alla konton tur att starta ett anrop åt gången. Minst 110 ms mellan starter. Konton som väntar på sin tur stoppar inte andra redo konton. Maximal väntan på nätverkssvar är 45 sekunder per anrop.
- Kostnadsviktad takt motsvarar cirka 4 800 enheter/minut per Gmail-konto, normalt minst 750 ms mellan hela mejl. Högst cirka 80 hela mejl/minut per konto i idealfallet. En full genomgång av 12 500 mejl kan därför ta över 2 timmar och 36 minuter och kräva ny inloggning. Andra flikar, enheter och användare av samma projekt kan förbruka ytterligare kvot.
- HTTP 429 och kvotrelaterade 403 ger exponentiellt ökande väntan med slumpmässigt tillägg. Retry-After tolkas i sekunder eller som HTTP-datum. Kontots anropstakt sänks och återhämtas gradvis efter lyckade svar. Identifierade projektfel pausar Gmail gemensamt. Rena behörighetsfel upprepas inte automatiskt.
- Högst fem automatiska omförsök. Vid mer än två minuters väntan eller uttömda försök visas en paus med delresultat. Kön respekterar fortfarande väntetiden vid återupptagning. Långa dagliga begränsningar kan inte lösas genom upprepade försök.

## Lägen och resultat

Snabb är förvalt. Gmail använder en riktad svensk och engelsk sökfråga med bland annat prenumerationer, kvitton, provperioder, uppsägningar och Segpay. Grundlig avstår från nyckelordsfiltret. Båda använder in:anywhere, includeSpamTrash=true och eventuellt datumvillkor. Utkast undantas. Resultatsidor hämtas med upp till 500 ID:n. Etiketter återanvänds inom anslutningen. Ett ID behandlas bara en gång per körning även om sidor överlappar.

Microsoft går igenom samma mappträd i båda lägena, inklusive skräppost, papperskorg, arkiv och undermappar. Snabb använder ämne och förhandsvisning i sidor om upp till 100. Grundlig begär meddelandetext i sidor om 25. Snabb kan missa exempelvis belopp längre ned i ett mejl. Grundlig omfattar tillgängliga meddelanden i perioden med samma tidigare begränsningar för MIME, textlängd och bilagor.

Kontorader visar läge, period, lästa mejl, väntetid och om resultatet är komplett för den valda sökningen. Gmail kan ge ett uppskattat antal, annars visas obestämd indikator. Komplett betyder att läget gick igenom sina sidor utan registrerade överhopp. Det är ingen garanti om att alla abonnemang upptäckts. Träffar visas löpande per status med senaste signal, datum, belopp när det finns, källkonton och detaljer. Segpay ingår i både bank- och mejlregler. Mejlfynd ändrar inte kostnadssummorna.

## Återupptagning och integritet

Avbryt och tryck Återuppta för samma sökperiod och läge. Gmail behåller aktuell ID-sida, position och nästa sidtoken. Graph behåller återstående mappar och sidlänkar. Misslyckat anrop kan göras om utan att tidigare framgångsrika anrop måste upprepas. Vid utgången åtkomst kan samma verifierade konto anslutas på nytt i samma flik. Position och träffar återförs först när leverantör och kontoadress stämmer. Gemensam sökknapp fortsätter pausade sökningar och undviker att köra om redan kompletta konton med samma inställningar. Ny sökning ersätter resultatet på det enskilda kontot.

Allt söktillstånd hålls i minnet. Omladdning, stängning, rensning, frånkoppling eller att iPad stänger fliken i bakgrunden tar bort positionen. Sidtoken kan upphöra att gälla och brevlådan kan ändras under körningen. I så fall kan en ny sökning krävas. Lång historik använder mer minne.

Gmail-klient-ID:t jämfördes direkt mot main utan att skriva ut värdet. OAuth-sidor och behörigheter är oförändrade. Kömeddelanden behöver varken token, adresser eller mejltext. CSP, SRI, isolerade workers, fast adresskontroll, blockerade omdirigeringar och lokal bankmatchning finns kvar. Uppdaterade hashvärden samt cache 0.6.2 med åtta statiska resurser. Inga autentiseringssidor, API-svar eller bankuppgifter läggs i appcachen.

## Testresultat

| Test | Resultat |
|---|---|
| 12 500 unika mejl, 26 överlappande Gmail-sidor, 403 och 429, avbrott vid 6 155 | Alla unika mejl behandlades en gång. Ingen redan hämtad listsida behövde läsas om. |
| Gemensam kö med tre konton och 2 000 tillstånd i simulerad tid | Viktad takt och kontospecifik väntan godkända. Separat test av projektpaus och frånkoppling. |
| Riktad Segpay-sökning, 300 sekunders Retry-After, behörighetsfel, Graph med avbrott på sida två | Godkänt i isolerade tester. |
| Säkerhet | Fem tester av adresskontroll, cykler, MIME, falska kvitton och förmedlare godkända. |
| Simulerade Gmail- och Microsoft-konton i Chromium och WebKit | Inloggning, båda lägena, dubbletter, delresultat, avbrytning, återupptagning samt ny inloggning efter HTTP 401 testades. |
| Bank och PWA | 42/42 syntetiska importfall i Chromium och WebKit vid 320, 390 och 820 CSS-pixlar. Offline och cachebyte från 0.6.1 verifierade i Chromium. |

Stortestet använder simulerad transport utan verklig väntetid. Köintervallet provas separat med virtuell klocka och i webbläsartester med verkliga timers. Inga privata mejl eller autentiseringsuppgifter ingår i testerna. Kör från projektroten med Node 22+, Python, Playwright, openpyxl och XlsxWriter:

```sh
node tests/test_queue.cjs
node tests/test_security.cjs
python tests/test_mail.py
python tests/test_app.py
```

## Före godkännande

Testa två riktiga testkonton i Safari på iPad, först Snabb och 30 dagar. Kontrollera att båda går framåt, att paus och återupptagning fungerar under sökning och att väntetiden följer eventuella svar från Google. Jämför sedan med Grundlig på en kort period, särskilt arkiv, skräppost och papperskorg. Kontrollera installerad PWA, bakgrundsväxling, ny inloggning och projektets kvotdiagram. Dela inga token eller mejltexter i felrapporter.
