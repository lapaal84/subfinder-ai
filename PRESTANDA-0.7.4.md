# Prestanda · 0.7.4

## Underlag före appändring 2026-12-13

Bas 587813f. [Kördata](tests/perf/073.psv) och [DOM](tests/perf/dom073.txt). Den tidigare kön låste samtliga konton tills varje svar lästs klart. Ett fullständigt anrop reserverade 750 ms per konto. Programmet återskapade hela översikten efter en sekund med nya träffar. 500 kort gav 22 034 DOM-element. I WebKit tog en sådan uppdatering inklusive layout 396 ms i median.

## Officiella regler lästa 2026-12-13

[API-kvoter](https://developers.google.com/workspace/gmail/api/guides/quotas), [nivåer](https://developers.google.com/workspace/guides/quota-usage-tiers), [batch](https://developers.google.com/workspace/gmail/api/guides/batch), [fel](https://developers.google.com/workspace/gmail/api/guides/handle-errors), [format](https://developers.google.com/workspace/gmail/api/reference/rest/v1/Format).

- Gmail REST använder som standard 6 000 enheter per användare och projekt per minut samt 1 200 000 per projekt och minut. messages.list kostar 5, getProfile och labels.list vardera 1, messages.get full och raw 60, metadata och minimal 20. Kvottabellen nämner också html för 60 men det står inte i formatlistan. Även felsvar belastar minutkvoten. Ytterligare bandbredds- och samtidighetsgränser gäller per användare över klienter. Inget garanterat antal parallella anrop anges.
- Projekt med aktivitet november 2025–april 2026 kan ha äldre gränser. Nya projekt från 1 maj 2026 fick de nya basvärdena. Från 24 november kräver höjningar Scaled eller godkänt internt undantag. 1 april 2027 anger Google återgång till standard för ej anslutna projekt och start för Scaled-debitering. Kontrollera själv projektets nivå och faktiska gränser i Cloud Console, Gmail API → Quotas & System Limits och Workspace Dashboard. Publikt klient-ID avslöjar inte dessa. Ingen fakturering aktiverad. Behåll Standard som är kostnadsfri.
- Ingen generell daglig REST-gräns anges där för Standard. 5 000 per dag gäller MCP. Scaled har separata avgiftsfria dygnspotter per faktureringskonto för lyckade REST-anrop, 70 miljoner Light, 10 miljoner Medium och 1 miljon Premium, nollställning vid midnatt Pacific Time. List är Light och get Medium. Dessa är inga budgetar för appen. Kontrollera också framtida agentvillkor inför februari 2027 om produkten ändras. Appen använder lokala regler och Gmail REST.
- 6 000 fullständiga svar, 12 listsidor, profil och etiketter ger 360 062 enheter. Vid jämnt flöde cirka 60,01 minuter på ett konto eller 30,01 för jämnt fördelade två. Exakta fönster kan tillåta korta toppar. 15 minuter kräver omfattande återbruk eller färre nya svar. Metadata för alla 6 000 kostar redan 120 000 enheter, cirka 20 minuter. Därefter kostar varje fullständigt svar ytterligare 60. Vid mer än två tredjedelar fullhämtning förlorar tvåstegsmetoden även i kvot. Enbart rubriker kan missa avtal.
- Batch tillåter högst 100 delar, rekommenderat högst 50. Varje del debiteras separat och kan misslyckas individuellt. Samma OAuth krävs. multipart/mixed skulle kräva ny parser, separat position per svar, större buffert och kontroll av CORS för POST och preflight under befintlig CSP. Avbrott kan förlora hela svaret. Ingen verifierad inloggad CORS- eller Safari-mätning. Ingen kvotvinst och ingen belagd hastighetsvinst mot individuella anrop. Batch införs inte.

## Metod

Kör från projektroten med fullständig Git-historik, Node 24, Python och Playwright med Chromium och WebKit. Ange CHROMIUM om Chromium ligger utanför /usr/bin/chromium. Baslinjen ovan mättes innan appkoden ändrades. Vid slutjämförelsen kördes båda versionerna igen i följd.

```sh
for ref in 587813f WORK
do
  node --expose-gc tools/bench.cjs "$ref"
  WARM=1 node --expose-gc tools/bench.cjs "$ref" 2
  RETAIN=1 node --expose-gc tools/bench.cjs "$ref"
  python tools/bench_ui.py "$ref"
done
for cap in 1 2 4 8
do
  node --expose-gc tools/bench.cjs WORK "$cap"
done
node tools/bench_updates.cjs
```

[Transportmätaren](tools/bench.cjs) kör produktionskön och arbetarkoden i separata Node-kontexter med simulerade svar, klocka och meddelandetransport. Antalet mejl är totalt, jämnt delat vid två konton. En listsida innehåller upp till 500 ID:n. Listning och etiketter tar 300 ms per anrop. Detaljsvar tar 200–1 300 ms enligt samma deterministiska följd. Vart tvåtusende positivt ID får först 429 eller 403 med två sekunders Retry-After. Återförsök räknas. Samma konto får inte samma fel två gånger. Inloggning och manuell förnyelse ingår inte. Simulerad behörighet upphör aldrig i hastighetsprovet. Utgången behörighet provas separat.

**Tiderna i minuter är virtuell förfluten tid för transport och kö.** Lokal CPU, verkliga överföringskostnader mellan trådar, popup, bakgrundspaus och skärmritning ingår inte. Nätet omfattar svaret inklusive nedladdning. Ingen separat verklig TCP-, server- eller nedladdningstid kan utläsas. MB avser okomprimerade konstruerade JSON-svar utan HTTP-huvuden och felkroppar. Samma kod som i appen bearbetar HTML, klassificerar och grupperar. CPU-tider mäts separat med performance.now. Simuleringen har små mejl, 1 % konstruerade abonnemang med unika syntetiska domäner, 9 % reklam och 90 % neutralt innehåll. 14 syntetiska bankserier saknar avsiktligt gemensamma tjänster. Korrekta verkliga samordningar prövas i regressionsfallen.

## Kall grundlig sökning

[Omkörning 0.7.3](tests/perf/repeat073.psv) · [Omkörning 0.7.4](tests/perf/repeat074.psv) · [Första körning 0.7.4](tests/perf/074.psv)

| Mejl | Konton | Minuter 0.7.3 → 0.7.4 | Mejl/s före → efter | Anrop båda | Enheter båda | MB båda | Rätt / miss / falska båda |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 000 | 1 | 14,81 → 10,68 | 1,13 → 1,56 | 1 003 | 60 011 | 0,72 | 10 / 0 / 0 |
| 1 000 | 2 | 12,74 → 5,34 | 1,31 → 3,12 | 1 004 | 60 012 | 0,72 | 10 / 0 / 0 |
| 6 000 | 1 | 89,02 → 64,24 | 1,12 → 1,56 | 6 015 | 360 181 | 4,31 | 60 / 0 / 0 |
| 6 000 | 2 | 76,53 → 32,13 | 1,31 → 3,11 | 6 016 | 360 182 | 4,30 | 60 / 0 / 0 |
| 15 000 | 1 | 222,77 → 160,72 | 1,12 → 1,56 | 15 038 | 900 571 | 10,78 | 150 / 0 / 0 |
| 15 000 | 2 | 191,32 → 80,33 | 1,31 → 3,11 | 15 038 | 900 512 | 10,77 | 150 / 0 / 0 |
| 50 000 | 1 | 742,69 → 535,79 | 1,12 → 1,56 | 50 125 | 3 001 941 | 35,98 | 500 / 0 / 0 |
| 50 000 | 2 | 637,82 → 267,88 | 1,31 → 3,11 | 50 126 | 3 001 942 | 35,96 | 500 / 0 / 0 |

Rätt avser klassificeringen Abonnemang mot generatorns facit. Detta är ett regressionstest, ingen validering av verklig precision. De anonyma iPad-uppgifterna för 0.7.3 är inte jämförbara med en sådan körning.

### Vilka åtgärder gav effekt?

[Samtliga tak](tests/perf/caps.psv) har taket som första kolumn, därefter samma kolumner som i transportmätningen. Effektivt antal samtidiga anrop beror på svarstider och kvotavstånd.

| Tak per konto | 6 000 på ett konto, min | 6 000 totalt på två, min |
|---:|---:|---:|
| 1 | 83,97 | 41,99 |
| 2 | 64,24 | 32,13 |
| 4 | 64,24 | 32,13 |
| 8 | 64,24 | 32,12 |

Den gemensamma kön släpper nu fram andra konton före svar. Den ändrade kön och tak 1 sparade 5,05 respektive 34,54 minuter. Tak 2 sparade ytterligare 19,73 respektive 9,86. Högre tak ökade summerad kötid utan praktisk vinst. Högst två samtidiga per Gmail-konto valdes, åtta totalt. Start med ett, ökning efter sex lyckade svar, minskning vid fel eller svar över 2,5 s. 640 ms mellan fullstarter vid stabil drift, högst 94 fullstarter i ett rullande minutintervall. Separat minimiavstånd 40 ms över fliken. En flik kan inte mäta projektets övriga klienter. Individuella fel bromsar kontot, uttryckliga projektfel pausar Gmail gemensamt. Dagligt stopp ger ingen automatisk omstart. 429, kvotrelaterade 403 och övergående serverfel hanteras med exponentiell väntan, slumpmässigt tillägg och respekt för Retry-After.

Vid 6 000 på ett konto tog listning och etiketter 3,9 s, sammanlagd nätverkstid 4 504 s och summerad köväntan 837 → 3 192 s. Två samtidiga anrop kan vänta parallellt. Tiderna ska därför inte läggas ihop. Två återförsök ingick. Antal poster från arbetaren sjönk från 13 846 till 13 548. Ingen minskad kall kvotförbrukning.

### Upprepad full sökning, 6 000 oförändrade mejl

| Konton | Virtuell transporttid i sekunder | Anrop | Enheter | Byte |
|---:|---:|---:|---:|---:|
| 1 | 5 328,77 → 3,90 | 6 012 → 13 | 360 060 → 62 | 4 305 732 → 83 639 |
| 2 | 4 587,46 → 2,14 | 6 012 → 14 | 360 060 → 64 | 4 303 488 → 82 522 |

[0.7.3](tests/perf/warm073.psv) · [0.7.4](tests/perf/warm074.psv). Alla 600 träffar inklusive reklam återkom. Den nya versionen hämtar historik och listar om meddelande-ID:n. Alla tre Gmail-lägen läser fullformat vid första behov. Oförändrade fullständiga analyser återbrukas i samma kontos session. Ändringar ogiltigförklarar tidigare sammanfattningar. Ingen förhandsfiltrering på metadata i grundligt läge. Bortfall av historikmarkör med 404 ger ny fullhämtning. Ny appversion, ny session och aktivt vald omstart återanvänder inte äldre reglers analyser. Nya mejl och ändrade etiketter ökar tiden. De korta tiderna gäller transporten vid upprepning och är ingen prognos för verklig Gmail.

### Lokalt arbete och gränssnitt

[DOM före](tests/perf/dom073.txt) · [DOM efter](tests/perf/dom074.txt) · [Uppdateringar](tests/perf/updates.txt). Median av tre lokala renderingar vid 390 px inklusive layout. Kort per sida högst 25 i 0.7.4. Kolumnen uppdateringar spelar separat upp refreshSoon med en träff per tio mejl och 750 ms per mejl i båda versionerna, synlig flik utan tangentbordsfokus. Slutrendering ingår.

| Mejl | Chromium ms | WebKit ms | Översiktsuppdateringar | DOM-element |
|---:|---:|---:|---:|---:|
| 1 000 | 22 → 29 | 24 → 16 | 100 → 100 | 964 → 964 |
| 6 000 | 61 → 47 | 47 → 29 | 600 → 141 | 3 114 → 1 963 |
| 15 000 | 116 → 46 | 87 → 40 | 1 500 → 216 | 6 984 → 2 863 |
| 50 000 | 351 → 93 | 396 → 70 | 5 000 → 508 | 22 034 → 6 363 |

Vid 6 000 mejl på ett konto minskade avkodning och MIME från 194 till 45 ms. HTML tog 24 → 26 ms, klassificering 292 → 308 ms, bankradsmatchning 1 → 1 ms och gruppering inklusive seriematchning 12 → 13 ms. Ingen belagd vinst i klassificering eller gruppering per körning. Bankindex återbrukas i appen, separat effekt ej isolerad. För små listor blev Chromium långsammare i detta stickprov. Vid stora listor är även 70–93 ms tillräckligt för märkbara pauser. Inga verkliga beröringslatenser är uppmätta.

### Batch och metadata

Tomma OPTIONS-anrop till https://gmail.googleapis.com/batch och https://gmail.googleapis.com/batch/gmail/v1 med syntetiskt ursprung gav HTTP 200 och tillät POST, authorization och content-type. Detta verifierar bara preflight. Ingen inloggad batchkörning eller mätning av faktisk hastighet, delfel eller iPad-minne gjordes. Vid samma 6 000 meddelanden är kvotkostnaden minst 360 000 även i 120 grupper om 50. Metadata följt av full hämtning av samtliga kostar 480 000 enheter och 12 000 detaljanrop. Därför används riktad inventering i snabb- och djupfrågan, sedan full hämtning av nya ID:n. Jämförelsen av dessa alternativ gäller kvotmatematik, inte observerad nätverkstid.

## Minnesrisk

[Separat prov 0.7.3](tests/perf/heap073.txt) och [0.7.4](tests/perf/heap074.txt). Första kolumnparet är högsta observerade ökning av Node heapUsed vid periodiska stickprov i omkörningen ovan. Andra paret är ökning efter framtvingad skräpsamling i separat körning, med sammanfattningar och testobjekt kvar. Värden avser MB, inklusive mätverktygets egna objekt. Skillnader i tidpunkt för skräpsamling kan påverka topparna kraftigt.

| Mejl | Konton | Stickprov före → efter | Efter skräpsamling före → efter |
|---:|---:|---:|---:|
| 1 000 | 1 | 4 → 4 | 1,7 → 1,8 |
| 1 000 | 2 | 3 → 2 | 1,2 → 1,2 |
| 6 000 | 1 | 7 → 6 | 2,0 → 2,0 |
| 6 000 | 2 | 12 → 16 | 0,6 → 2,1 |
| 15 000 | 1 | 14 → 19 | 3,3 → 3,4 |
| 15 000 | 2 | 23 → 18 | 3,5 → 3,4 |
| 50 000 | 1 | 29 → 96 | 8,3 → 8,0 |
| 50 000 | 2 | 41 → 90 | 8,5 → 8,5 |

Den nya versionen har högre observerade toppar i de största proven. Ingen belagd generell minnesvinst. Parallella svar, tillfälliga objekt och överföring av sammanfattningar vid återanslutning kräver marginal. Node-provet mäter varken Safari-processen eller dess gräns för att stänga en flik. Verifiera särskilt långa körningar och återanslutning på en fysisk iPad.
Googles [API-schema](https://gmail.googleapis.com/$discovery/rest?version=v1) anger batch som batchPath och bekräftar att history.list stöder gmail.readonly.
