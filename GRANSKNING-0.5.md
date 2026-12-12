# SubFinder AI 0.5 – granskningsrapport

Utgångspunkt är `main` vid `e5ffaea` (0.4). Granskningen gäller grenen `codex/subfinder-0.5-review`. Alla testutdrag är syntetiska.

## Vad förändras för användaren?

- Tre bedömningsgrupper finns kvar. Varje träff får också en ämneskategori, senaste belopp och datum, prognos för nästa dragning samt beräknad månads- och årskostnad. Okänd kategori visas som Övrigt.
- Välj Bekräftat abonnemang för att räkna med en träff. Räkna med styr totalsumman separat. Ursprunglig bedömningsgrupp ligger kvar som förklaring. Avslutat tar bort posten ur summorna och stoppar prognosen. Dölj betalningen tar bort hela serien ur resultatet. Återställ under Dolda betalningar återger tidigare val.
- Möjlig besparing är den del av aktuell årskostnad som användaren uttryckligen valt att undersöka för uppsägning. Den dras inte av i förväg. Markeringar påverkar aldrig en leverantör eller ett avtal. Besparingen tar inte hänsyn till bindningstid eller uppsägningsavgifter.
- Status, urval, besparingar och dolda träffar finns bara i minnet för den aktuella analysen. De nollställs vid ny analys, rensning, sidbyte eller omladdning.

## Analysregler och begränsningar

CCBill, Stripe, Paddle, FastSpring och Adyen tillkommer utöver Apple, Google, PayPal och Klarna. En förmedlare räcker inte för automatisk markering. Detsamma gäller Frisktandvård, Folktandvården och andra tandvårdstexter. Regelbundna behandlingar kan vara separata köp. Enstaka belopp kräver årstext för att visas.

Olika mottagarnamn grupperas separat. Om en förmedlares identiska text inte ger en sammanhängande serie försöker appen dela upp den i månadsserier. Den väger avstånd till en eller två månader mot relativ prisförändring (högst faktor 1,35 mellan närliggande dragningar). Minst två serier med minst tre träffar vardera krävs. Sökningen begränsas till 32 spår per text. Resultatet är en uppskattning. Identiska belopp och datum, nya referenser, korsande priser eller kort historik kan ge missade eller blandade serier. Exakta dubbletter räknas fortfarande en gång.

Bokfört SEK-belopp prioriteras framför ospecificerat belopp. Vanliga utländska belopp i betalningstexten ignoreras vid gruppering. När ett uttryckligt belopp i SEK finns kan övrig valutakolumn avse originalvalutan. Rader med annan angiven valuta utan vald SEK-kolumn hoppas över. När valuta saknas förutsätts kontot vara i SEK. Ingen kurs hämtas och appen kan inte fastställa orsaken till en prisändring. Kontrollera alltid kolumnval och tecken. Stora variationer kan fortfarande ge en möjlig träff utan automatiskt förval.

Årskostnaden extrapolerar senaste beloppet med 52, 12, 4 eller 1. Nästa datum räknas från senaste dragningen i utdraget, inte dagens datum. Veckor räknas som sju dagar. Övriga perioder använder kalendermånader med hänsyn till korta månader och skottår. Bankhelgdagar ingår inte. Äldre serier kan få osäker prognos. Textfilter för stående överföringar, sparande och egna konton kan missa bankunika förkortningar eller dölja legitima tjänster. Hemförsäkring visas nu som försäkring för granskning.

## Integritet och säkerhet

- Lokal filtolkning, analys och manuell hantering. Ingen extern API-klient, telemetri, betaltjänst eller lagring av bankuppgifter. Importgränser, ZIP-kontroll, XML-skydd och textbaserad rendering från 0.4 finns kvar.
- Externa hjälplänkar väljs ur en fast lista med HTTPS-adresser. Inget fält från utdraget läggs till i länkarna. De öppnas av användaren med noopener, noreferrer och no-referrer. Externa webbplatser har egna integritetsvillkor och ser normala anslutningsuppgifter. Hjälpen är vägledning, inte automatisk uppsägning.
- Vid separat kontroll utan bankdata svarade 11 av 12 måladresser med HTTP 200 efter eventuella omdirigeringar. FastSprings officiella konsumentadress svarade 403 och innehållet kunde inte verifieras. Vissa länkar går till allmän hjälp eller startsidor, exempelvis 1177 och PayPal. Kontrollera mottagaren mot kvitto och avtal.
- Nya SHA-256-värden för stil och skript kontrolleras i testerna. CSP behåller connect-src 'none'. Ingen öppning för externa skript, stilar eller bilder. Cachen 0.5.0 innehåller endast HTML, manifest och tre ikoner. Minnesrensning garanterar inte säker radering ur operativsystemet. Betrodd HTTPS-värd krävs för installation.

## Automatiska tester

Playwright på Linux med Chromium 156.0.8078.79 och WebKit 26.5, pekskärmsemulering vid 320, 390 och 820 CSS-pixlar. Sex körningar. Samma 42 syntetiska transaktioner används i sju positiva filvarianter. Det ger 42 importfall över de sex miljöerna.

| Kontroll | Utfall |
|---|---|
| CSV i tre kodningar, två XLSX-varianter med olika datumsystem, ZIP med CSV respektive XLSX | 42/42. 36 utgifter, sex övriga, 278 kr/mån |
| Svenska datum, belopp, omvänt tecken, dubbletter, prissteg, lucka och fyra intervall | Godkänt |
| Fem nya förmedlare, FSPRG, tidigare förmedlare och tre tandvårdstexter | Möjliga träffar utan förval |
| Två CCBill-serier med samma text och olika datum och priser, två Paddle-mottagare | Två separata träffar per test |
| Stripe med varierande USD-text och bokfört SEK-belopp | Senaste 131 kr. Tre USD-rader utan vald SEK-kolumn avvisades |
| Överföringar, sparande, butiker, sex ämneskategorier | Godkänt |
| Bekräfta, dölja, återställa, avsluta, rensa och välja besparing | Godkänt. 248 kr/mån totalt, 1 188 kr/år i vald besparing. Efter avslut 149 kr/mån och noll besparing |
| Månadsslut och skottår | 29 februari 2024 gav 31 mars i månadstestet och 28 februari 2025 i årstestet |
| Skadad ZIP, fel CRC, flera utdrag, HTML i text, hjälplänkar, CSP, webblagring och sidbredd | Godkänt. Inga oväntade sidförfrågningar observerades |
| PWA i Chromium | Offlineomladdning godkänd. Simulerad 0.4-cache togs bort, annan apps cache behölls. Inga transaktioner i appcachen |

## Köra testerna

Från projektroten i en separat Python-miljö:

```sh
python -m pip install playwright openpyxl XlsxWriter
python -m playwright install chromium webkit
python tests/test_app.py
```

Testerna skapar temporära filer och kör en server på 127.0.0.1. Testmiljön använde systemets Chromium via CHROMIUM och tillfälliga WebKit-bibliotek med överhoppad automatisk värdkontroll. Testberoenden krävs inte för appen.

## Före godkännande

Kontrollera med anonymiserade faktiska Handelsbanken-exporter och Safari på fysisk iPhone och iPad. Prova installation, uppgradering från installerad 0.4, filväljare, stående och liggande läge, offlineomstart och återgång från extern hjälp. Kontrollera även FastSpring-länken manuellt. Testerna ersätter inte dessa kontroller eller en oberoende säkerhetsrevision.
