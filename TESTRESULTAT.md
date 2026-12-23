# Testlogg

## Verkliga tester · användarens anonymiserade rapporter

Datum okända. Fysisk iPad, två Gmail-konton, snabb sökning. Förväntan är slutförd sökning utan kvotfel och endast välgrundade kostnader.

| Version och period | Utfall | Bedömning och åtgärd |
|---|---|---|
| 0.6.3 · 30 dagar | 259 lästa, 20 möjliga tjänster, inga rapporterade API-fel | Godkänd sökning, ingen åtgärd. Precision ej mätt |
| 0.6.3 · 365 dagar | 935 lästa, 41 möjliga tjänster, inga rapporterade API-fel | Godkänd sökning, ingen åtgärd. Precision ej mätt |
| 0.7 · 365 dagar | Båda klara, 1 007 lästa, 49 kandidater, 6 filtrerade grupper, inga rapporterade API-fel | Godkänd sökning. Underkänd kostnad för förmedlare. Se [problem](KANDA-PROBLEM.md) |

Inga siffror ovan används som klassificeringsmål. Ursprungliga mejl har inte granskats. Ingen verifierad fysisk iPhone-körning i detta underlag.

## Syntetiska och simulerade tester

Tidigare körningar med metoder och versioner finns i [historikens rapporter](CHANGELOG.md). WebKit på Linux är en simulering av webbläsarmotorn. Det är inte ett fysiskt iOS-test.

## 0.7.1 · 2026-12-12 · syntetiska tester på Linux

Samtliga kommandon körs från roten. Testfiler innehåller enbart konstruerade data. Etapp 0 kontrollerade dokument och länkar. Efter etapperna 1–6 kördes de samlade Node-sviterna med respektive 34, 45, 54, 62, 66 och 69 godkända fall. Det tidigare testet av månadskostnad använder nu samma analysingång som appen.

| Metod | Förväntan | Utfall och åtgärd |
|---|---|---|
| node tests/test_precision.cjs | De 40 beställda fallen samt tre kompletterande gränsfall ska ge rätt bedömning | 43/43 godkända. Skärpt kontroll av separat kampanjpris, säljarreferens inom ett konto och datum/domän |
| node tests/test_analysis.cjs | Behåll tidigare fält, händelser och två syntetiska sökperioder | 14/14 godkända. Samma konstruerade utfall som i 0.7. Inga verkliga konton |
| node tests/test_queue.cjs | Behåll gemensam kö, 12 500 mejl, 403/429, avbrott, återupptagning och dubblettskydd | 7/7 godkända. Ingen ändring av köalgoritmen |
| node tests/test_security.cjs | Blockera otillåtna anrop, bilagor och falska avsändarsignaler | 5/5 godkända. Inga nya nätundantag |
| python tests/test_project.py | Åtta dokument nåbara, lokala länkar giltiga, versionsmarkörer, SRI och åtta offlinefiler stämmer | Godkänt. Ny kontroll infördes för återanvändning |
| Manuell kodjämförelse och lokal statisk kontroll mot 8e6f5d2 | Behåll klient-ID, åtkomstnivå, nätpolicy, inga privata uppgifter i ändringar | Godkänt. Syntetiska domänexempel förtydligades. Kontroll av källkod ersätter inte en extern revision |

### Nya syntetiska fall

Numren återfinns i [testfilen](tests/test_precision.cjs). Varje numrerat fall godkändes mot sin förväntan. Följande grupper sammanfattar de enskilda kontrollerna.

- 01–10. Månads- och årsreklam, gratiserbjudande, faktisk provperiod, förnyelse, månads- och årsbetalning, avslut, prishöjning och engångsköp. Även vecka och kvartal.
- 11–20. Klarna-reklam, lån, avbetalning, kreditgräns, tio förmedlare med säljare, okänd säljare, bekräftelse i Kampanjer, reklam i inkorg, kvitto i Kampanjer och spärrad besparing.
- 21–30. Flera belopp, okänd period, skilda avtal, gemensamt avtal, HTML-fält för kund och order, konflikt, falsk avsändare, nätfiske och länkspärr.
- 31–40. Rätt utkast, spärrat utkast, bankreferens och intervall, lika belopp, deduplicering, okänd tjänst, utländsk valuta, separata granskningsnycklar, villkor och blandad reklam. Själva återställningsknappen provades även i webbläsartestet.

## 0.7.1 · 2026-12-12 · simulerade webbläsare

Playwright på Linux, Chromium 156 och WebKit 26.5 med pekskärmsemulering. Använd en fullständig Git-klon för historiska paket, Node och Python med Playwright och installerade webbläsare. CHROMIUM kan ange lokal körbar fil.

| Metod | Förväntan | Utfall och åtgärd |
|---|---|---|
| python tests/test_mail.py | Simulerad OAuth, två samtidiga Gmail-konton, 30 och 365 dagar, all historik, snabb och grundlig sökning, mappar, bankstöd, kvotpaus, återupptagning och rensning | Båda motorer godkända. Befintlig simulerad Graph-regression kvar. 30-dagarstestet kontrollerar att äldre mejl utesluts |
| Samma körning med pektryck och simulerat urklipp | Kopiera syntetisk kunduppgift, redigera utkast, filtrera, återställa, granska mobilbredd | Godkänt i båda motorerna. Layout kontrollerad vid 320, 390 och 820 px. Operativsystemets urklipp återstår |
| python tests/test_app.py | Handelsbanken CSV, XLSX, ZIP, svensk belopps- och datumhantering, bankanalys och layout | Alla sex kombinationer godkända vid 320, 390 och 820 px. Offlineprov i Chromium |
| python tests/test_upgrade.py | Behåll gammal cache vid fel, aktivera korrekt paket och starta offline | Godkänt i Chromium från 0.6.1, 0.6.2, 0.6.3 och 0.7. Inga gamla filer i nya paketet |
| Samma uppgraderingstest med saknad kö, ändrat skript, saknat kanalstöd och uteblivet popupsvar | Synligt fel och fungerande bankdemo | Godkänt vid 390 och 820 px i båda motorerna, 16 kombinationer |

**Ej genomfört vid den ursprungliga utvecklingskörningen av 0.7.1** Fysisk iPad eller iPhone, riktiga OAuth-konton, kontroll av ursprungliga mejl, riktiga leverantörers inloggade sidor eller uppsägningar. Ingen slutsats om verklig träffprocent.

## 0.7.1 · 2026-12-13 · verklig iPad, rapporterat av användaren

Två Gmail-konton, 365 dagars snabbsökning. Förväntan var fungerande sökning, import och användbar kostnad när en återkommande serie redan finns i banken. Sökning och import godkända. 1 010 lästa mejl, inga rapporterade API-fel. Handelsbankens import fungerade.

| Räknare i 0.7.1 | Utfall |
|---|---:|
| Aktiva och sannolika | 0 |
| Möjliga | 12 |
| Avslutade | 9 |
| Provperioder | 1 |
| Okända betalningar | 14 |
| Reklammejl | 190 |
| Engångsköp | 1 |
| Osäkra träffar | 874 |
| Identifierade kunduppgifter | 9 |
| Med uppsägningshjälp | 14 |

Underkänd samordning i ett observerat fall. Bankanalysen hittade serien, medan mejlkortet visade möjlig tjänst med okänd kostnad. Räknarna har olika enheter och överlappar. Inga originaldata granskades. Åtgärd i 0.7.2 är lokal serieavstämning och förklarade räknare.

## 0.7.2 · 2026-12-13 · syntetiska tester på Linux

Inga riktiga bankfiler, kunduppgifter eller brevlådor. Node kördes efter varje etapp. Utgångsläget var 69 fall. Etapp 1 gav 78, etapp 2 och 3 gav 84 och slutkörningen gav 88 godkända fall.

| Metod | Förväntan | Utfall, problem och åtgärd |
|---|---|---|
| node tests/test_series.cjs | Korrekt seriekostnad, avgränsning av avtal, identiteter och förmedlare | 19/19 godkända. Omfattar bland annat höjt pris, två konton, två avtal, sammanfallande belopp, äldre serie, medlemskap, bonus, el, gratisalternativ, registeruppgifter och utkastsspärr |
| node tests/test_analysis.cjs | Äldre regler och två sökperioder ska fortsätta fungera | 14/14 godkända efter rättning. Testet av två brevlådor fångade läsning av saknat tidigare kvitto. Frånvaro av kvitto hanteras nu utan undantag |
| node tests/test_precision.cjs | Reklampris, kredit och osäkert intervall ska inte ge årsbelopp. Alla tidigare precisionsfall ska fungera | 43/43 godkända. Inga förväntningar sänktes |
| node tests/test_queue.cjs och node tests/test_security.cjs | 12 500 syntetiska mejl, kvoter, pauser, återupptagning och skydd mot nätfiske | 7/7 respektive 5/5 godkända. Inga ändrade behörigheter |
| python tests/test_project.py och lokal kodjämförelse mot 79a09df | Projektminne, lokala länkar, skripthashar, cache och skyddade inställningar ska stämma | Godkänt. Gmail-ID och nätpolicy bevarade. OAuth och kö identiska utöver version |

### 0.7.2 · 2026-12-13 · webbläsarsimulering med Playwright på Linux

| Metod | Förväntan | Resultat och åtgärd |
|---|---|---|
| python tests/test_mail.py i Chromium 156 och WebKit 26.5 | Simulerad OAuth, två Gmail-konton, 30 och 365 dagar, snabb och grundlig sökning, kvotpaus, kontorensning, kopiering och utkast | Godkänt i båda motorerna. Urklippet var simulerat |
| Samma körning, två nya importordningar | Registrering utan belopp och en bankserie med prishöjning ska ge ett kort, samma senaste kostnad, ett totalbelopp, prognos och synligt besked vid tryck på Analysera | Båda ordningarna godkända i båda motorerna. Ingen automatisk ifyllning av ett betalande konto |
| python tests/test_app.py | Handelsbanken, XLSX, ZIP, CSV, svenska format och bankens jämförelsevy | Sex kombinationer godkända i Chromium och WebKit vid 320, 390 och 820 pixlar |
| python tests/test_upgrade.py | Felaktig uppdatering ska avvisas före verifierad offlineinstallation | Chromium godkänt från 0.6.1, 0.6.2, 0.6.3, 0.7 och 0.7.1. Startfel och fortsatt bankanalys godkända vid 390 och 820 pixlar i båda motorerna |

Kontroll av publika hjälpdomäner utan användardata gav fungerande hänvisning från Verotel till www.vtsup.com. Epoch svarade med HTTP 403. Endast startsidan har lagts till. Den inloggade hjälpen är inte verifierad.

Vid utvecklingskörningen gjordes endast simuleringar. Se senare enhetsprov nedan.

## 0.7.2 · 2026-12-13 · verklig iPad, anonymiserad användarrapport

Förväntan var en samordnad bankserie med korrekt pris utan synlig dubbelräkning. Handelsbanken importerade 882 utgifter. 14 serier identifierades, varav en samordnades och 13 återstod som separata bankserier. Gemensamt kort, månadskostnad, årskostnad, tidigare pris, förändring, beräknad nästa betalning och återkoppling från Analysera fungerade. Ingen synlig dubbelräkning i kontrollfallet. Godkänt för detta fall. 719 träffar efter aktuellt filter är inte ett abonnemangsantal. Nästa förbättring är identifiering och granskning av osamordnade serier.

## 0.7.3 · 2026-12-13 · utvecklingsgren

| Miljö och metod | Förväntat | Utfall, problem och åtgärd |
|---|---|---|
| Node, syntetiska data. Kör varje tests/*.cjs med node | Alla 88 befintliga tester och nya fall går igenom | Godkänt, 129 av 129. 14 analys, 40 Hunter, 43 precision, 8 kö, 5 säkerhet och 19 serier. Flera av de 41 nya testerna täcker mer än ett scenario. |
| [Bank- och mejlfall](tests/test_hunter.cjs) ihop med [serier](tests/test_series.cjs) | Fall 1–9 och 18–45. Okända betalningar, Apple, valuta, tidsgränser, utgiftstyper, sekretess, motstridiga avtal och återställning | Godkänt. Ett gemensamt syntetiskt förmedlarkort räknades en gång i båda ordningarna. Uppdelade Apple-produkter hölls åtskilda och ett samlat kvitto gav inget säkert abonnemang. |
| [Simulerad Gmail-transport](tests/test_queue.cjs) | Fall 10–17 och 44. Två konton med gamla registreringar, skräp och papperskorg, avbrott, fortsättning och återbruk. Tidigare 12 500 mejl och kvotfel | Godkänt. Två färdiglästa detaljsvar per konto trots upprepad fråga. Återupptagning efter avbrott, 403 och 429 samt paginering kvar i regressionssviten. |
| [Playwright bank](tests/test_app.py), Chromium 156 och WebKit 26.5, 320, 390 och 820 px | Handelsbanken, CSV, XLSX, ZIP, svensk belopps- och datumtolkning, felvägar, mobilbredd | Godkänt i alla sex kombinationer. Offlineomladdning och åtta cachefiler kontrollerades i Chromium. En felaktig radbrytning under utveckling rättades efter syntaxkontroll. |
| [Playwright e-post](tests/test_mail.py), samma motorer, simulerad OAuth och API | Tidigare Gmail-fall inklusive flera konton, snabb och grundlig sökning, 30 och 365 dagar, båda importordningarna, kopiering, utkast. Enskild och gemensam djupsökning, manuellt konto, delning och återställning | Godkänt i båda. Efter byte av utdrag låg tidigare registreringsmejl kvar i granskningsvyn. Förväntan i testet korrigerades. Formulären fick explicita tillgänglighetsetiketter. Kortens bredd kontrollerades vid 320, 390 och 820 px. |
| [Playwright uppgradering](tests/test_upgrade.py) | Chromium från 0.6.1, 0.6.2, 0.6.3, 0.7, 0.7.1 och 0.7.2. Båda motorer vid 390 och 820 px för startfel | Godkänt. Gammal email.js avvisades med gammal cache intakt. Korrekt uppdatering gav bara 0.7.3 och start offline. Diagnostik vid modul-, popup- och kanalfel, bankanalys fungerade. |
| [Projektkontroll](tests/test_project.py), tools/seal.py och jämförelse mot c5f75cc | Interna länkar, versioner, SRI, CSP, offlinehashar, OAuth och integritet | Godkänt. Omkörning av försegling gav identiskt paket. Publik portalkontroll delvis blockerad enligt rapporten. |

Vid utvecklingsprovet användes inga verkliga Gmail-konton, inloggade betalportaler eller fysiska enheter med **0.7.3**. Nästa prov bör jämföra kostnad och källor före och efter djupsökning, även med ett gammalt utdrag och två konton. Rapportera endast aggregerat.

## 0.7.3 · fysisk iPad 2026-12-13

Anonymiserad användarrapport. Två Gmail-konton, fem års djupsökning. Åtkomsten löpte ut vid första observerade avbrottet med 4 555 lästa mejl. Delresultaten fanns kvar och båda kontona återanslöts. Ett konto slutförde med 6 029 lästa mejl. På det andra startades av misstag en ny grundlig sökning. Ett samordnat kort och 13 separata serier fanns kvar. Delvis godkänt. Fortsättning på båda kontona kunde inte verifieras. Minst en timme för cirka 6 000 mejl är användarens uppskattning utan instrumentering. Behövs tydligare återanslutning och omstartsskydd.

## 0.7.4 · 2026-12-13 · syntetiskt och simulerat på Linux

| Metod | Förväntan | Utfall och åtgärd |
|---|---|---|
| Node 24, varje tests/*.cjs | Behåll 129 tidigare tester och skydda nya kö-, avbrotts- och återbruksfall | Godkänt 139/139. Analys 14, Hunter 40, precision 43, kö 18, säkerhet 5 och serier 19. Tidigare test för rättvis kö visade att kostnadsfria köbiljetter behövde behålla sitt startavstånd. Korrigerat. |
| [Kötester](tests/test_queue.cjs) | 12 500 mejl, parallellitet, begränsning per konto och gemensamt, dagligt stopp, 403, 429, Retry-After, 401, ändrad historik och avbrott | Godkänt. Oordnade svar återupptas utan dubblering. Numeriskt test-ID noll återanvändes först inte. Normalisering till sträng och nytt test. |
| [E-posttest](tests/test_mail.py), Chromium 156 och WebKit 26.5, simulerad OAuth och Gmail | Flera konton, snabb, grundlig och djup, perioder, båda importordningarna, sökposition och bevarade resultat | Godkänt. Fel konto avvisades. Rätt konto fortsatte. Dialogens fyra val, flikbyte med simulerat nätfel, återupptagning, mätare, manuell delning och utkast provades. Ett tvetydigt testval begränsades till exakt knapptext. |
| [Bankprov](tests/test_app.py), samma motorer vid 320, 390 och 820 px | Handelsbanken, CSV/XLSX/ZIP, svensk tolkning, manuella val och säkerhetsgränser | Godkänt för alla sex kombinationer. Offlineomladdning i Chromium. |
| [Uppgradering](tests/test_upgrade.py) | Avvisa blandade filer och behåll gammal cache tills ny är komplett | Godkänt i Chromium från 0.6.1, 0.6.2, 0.6.3, 0.7, 0.7.1, 0.7.2 och 0.7.3. Båda motorer vid 390 och 820 px för startfel. |
| [Prestandaprov](PRESTANDA-0.7.4.md), syntetiskt nät och verklig lokal bearbetning | Jämför samma data i båda versionerna. Kontrollera antal och falska träffar | Godkänt för syntetiskt facit. Vid 6 000 nya mejl över två konton minskade simulerad tid från 76,53 till 32,13 minuter. 15 minuter nås inte kallt. Tillfälliga minnestoppar ökade i de största proven. |
| Projektkontroll, reproducerbar försegling, jämförelse mot 587813f | SRI, CSP, offlinepaket, versionsnummer, OAuth, inga nya lagringsgränssnitt, giltiga dokumentlänkar | Godkänt. Ingen fakturering aktiverad. Publika Google-regler och CORS-preflight granskade. |

Fysisk iPad och iPhone, verklig Gmail, inloggad batch, iOS-minnestryck, faktisk OS-frysning av arbetare och installation på hemskärm återstår. Flikbyte och stopp i simulering visar inte att iOS kan fortsätta i bakgrunden.

## 0.7.4 · användarrapporterad Google Cloud-kontroll

Tidigare och ny projektkvot var båda 1 200 000 enheter/minut. Tidigare användarkvot 15 000, ny 6 000 per minut. Formuläret för den nya gränsen tillät högst 6 000. Ingen ändring genomfördes och ingen fakturering aktiverades. Godkänt som observation av visade gränser. Faktiskt tillämpat kvotsystem är fortfarande okänt. Behåll 0.7.4:s försiktiga takt.

## 0.7.5 · 2026-12-13

- Linux, Node 24. Förväntat bibehållna 139 fall och sju nya skyddsfall. 146 godkända. Under utveckling rättades ordningen på rapporterade borttagningar och mätverktygets behandling av återförsök och virtuell tid.
- Playwright Chromium 156 och WebKit 26.5, syntetiska konton. Efter stängd flik förväntades 6 000 återanvända och 50 nyanalyserade mejl. Båda visade rätt antal och 6 050 sparade. Krypterad återställning, automatlås, separat bankval, flera flikar och säkert avbrott vid simulerat databasfel godkända.
- Import, e-post, offline, startfel, åtta uppgraderingar, dokumentlänkar och integritetsskydd godkända enligt [granskningen](GRANSKNING-0.7.5.md). [Mätningar](PRESTANDA-0.7.5.md) skiljer lokal tid från simulerad transport. Inga fysiska enhetsprov eller riktiga Gmail-anrop genomförda för denna version.

## 0.7.5 · slutlig granskning 2026-12-13

- Linux, Node 24. Samtliga 146 tidigare fall behållna. Tre nya tester verifierar blockering av Gmail-skrivningar, skydd mot äldre, experimentella och otillåtna säkerhetskopior samt begränsad Cache-Control-diagnostik. 149 av 149 godkända.
- Chromium 156 och WebKit 26.5, syntetisk Gmail och riktig lokal databas. POLICY_TEST=1 python tests/test_mail.py verifierade produktionsspärren. Efter sökning, export och omladdning fanns endast den valda bankserien. Förväntad rensning av ett konto vid 403, bibehållet annat konto, kontrollerad diagnostik, nekad äldre import och tom databas efter avvisning godkända.
- Ordinarie webbsviter för bankimport och e-post i båda motorerna godkända. Nio uppgraderingar inklusive tidigare utkast 49f0102 till nytt cachepaket i Chromium, även offline och felaktig uppdatering godkända. Projektkontroll och hashverifiering godkända.
- Separat SMART_TEST=1 gäller labbkopia med mockad transport. En tvetydig testselektor vid återanslutning träffade tillfälligt två rader. Testet väntar nu på slutförd rad. Omprov godkänt i båda motorerna. Resultatet 6 000 plus 50 gäller bara denna försöksversion efter stängning.
- Fem oautentiserade HTTP-prov gav 401 utan Cache-Control och Expires. Lyckade autentiserade svar, faktisk återkallelse, publicerad OAuth-konfiguration och fysiska Apple-enheter är ej verifierade. Se [policyunderlag](GOOGLE-POLICY-0.7.5.md).

## 0.7.6 · 2026-12-22

189 Node-tester, Chromium 159 och WebKitGTK 2.52.6 godkända med syntetiska data. Playwrights WebKit och fysiska enheter är inte provade. [Fullständigt resultat](TESTRESULTAT-0.7.6.md).

### Efter korrigering 2026-12-23

215 av 215 Node-tester, varav 26 nya för Codex-fynden. Chromium 159 och WebKitGTK 2.52.6 godkända. Playwrights WebKit är inte kört av Claude. Codex körde den tidigare versionen i WebKit 26.5.

### Omgång 3, 2026-12-23

261 av 261 Node-tester, varav 46 nya för fynden A–F. Chromium 159 och WebKitGTK 2.52.6 godkända. Playwrights WebKit är inte kört av Claude. [Detaljer](KORRIGERING-3-0.7.6.md).

## 0.7.6 · korrigeringsomgång 4 (r4)

295 av 295 Node-tester på 812883c, varav 34 nya. 19 av de 34 föll mot ffa2565. Samtliga webbläsarsviter i Chromium, uppgradering från tretton äldre byggen, WebKitGTK 2.52.6 och projektkontrollen är godkända. Syntetisk mätning gav oförändrade träffar och kvotåtgång. **Inte kört:** Playwrights WebKit, fysisk iPad och iPhone, verklig Gmail. Detaljer i [KORRIGERING-4-0.7.6.md](KORRIGERING-4-0.7.6.md).

## 0.7.6 · korrigeringsomgång 5 (r5)

313 av 313 Node-tester på b1bbfcd, varav 18 nya. 15 av de 18 föll mot 1c49e22. Samtliga webbläsarsviter i Chromium, uppgradering från fjorton äldre byggen, WebKitGTK 2.52.6 och projektkontrollen är godkända. **Inte kört:** Playwrights WebKit, fysisk iPad och iPhone, verklig Gmail. Detaljer i [KORRIGERING-5-0.7.6.md](KORRIGERING-5-0.7.6.md).
