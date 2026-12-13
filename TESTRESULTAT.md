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
