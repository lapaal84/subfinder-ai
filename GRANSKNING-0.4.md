# SubFinder AI 0.4 – granskningsrapport

Utgångspunkt är index.html från lapaal84/subfinder-ai på main vid aed77bd. Ändringarna är avsedda för granskning före publicering. Inga verkliga bankuppgifter har använts.

## Analys och kostnader

- Troliga abonnemang kräver en känd tjänst eller abonnemangstext, ett regelbundet mönster och stabilt pris eller en tydlig höjning. Förvalet tas bort om betalningen verkar avslutad vid utdragets slut.
- Möjliga abonnemang är omarkerade. Här ingår bland annat betalningar via Apple, Google, PayPal och Klarna med ett mönster, stora prisvariationer hos kända tjänster och enstaka betalningar med uttrycklig årstext. En enda hög utgift räcker inte. En årsavgift kan också vara exempelvis en kortavgift.
- Övriga återkommande betalningar saknar en tydlig abonnemangssignal. De kan räknas med manuellt. Kända butiksköp, sparande, egna överföringar och boendeposter filtreras utifrån text.
- Senaste beloppet multipliceras med 52, 12, 4 eller 1. Månadsbeloppet är årssumman delad med tolv. En missad månad dras inte av från prognosen. Historiken kan öppnas för kontroll.
- Minst fyra veckobetalningar, tre månads- eller kvartalsbetalningar eller två årsbetalningar krävs normalt. Två dragningar med månadsavstånd kan visas som möjliga för en känd tjänst eller förmedlare. En lucka på cirka två månader tillåts per tre månadsbetalningar.
- Stabilt betyder att högsta belopp är högst 20 procent över det lägsta. Ett prissteg upp till 60 procent kan accepteras om minst två tidigare betalningar finns och nivåerna före och efter är stabila inom 5 procent. Den nya nivån kan bestå av ett enda belopp.

## Testresultat

Playwright på Linux med Chromium 156.0.8078.79 och WebKit 26.5, pekskärmsemulering vid 320, 390 och 820 CSS-pixlar. Alla sex körningarna godkändes.

| Område | Resultat |
|---|---|
| Handelsbanken-liknande utdrag med 42 syntetiska transaktioner | 42/42 importfall i sju filvarianter över sex miljöer. 36 utgifter, sex övriga, 278 kr/mån för Spotify och Netflix |
| CSV | Windows-1252, UTF-8 med BOM, UTF-16, semikolon, komma, tabbar och svensk decimal godkända |
| XLSX och ZIP | Två Excel-datumsystem, delade strängar, andra bladet samt ZIP med CSV eller XLSX godkända |
| Klassificering | BookBeat, TV4 Play, Microsoft 365, Disney+, Podme och NordVPN med prissteg 99 till 129 kr och saknad månad förvaldes. Förmedlare var omarkerade. Enskilda förmedlarköp utan årstext gav ingen träff |
| Osäkerhet | Netflix med stora variationer och en ensam årsprenumeration blev möjliga. Okänd verkstad blev övrig. Engångsköp hos Spotify gav ingen träff |
| Undantag | Egen överföring, månadssparande, BRF, hyra, bolån, Avanza och ICA filtrerades |
| Regression | Svenska datum och belopp, skottår, dubbletter, teckenval, kryssrutor, rensning, historik och sidbredd godkända |
| Säkerhet | Fel CRC, trasig ZIP och flera utdrag avvisades. HTML-liknande namn skapade inget bildelement. Inga oväntade sidförfrågningar observerades |
| PWA | Chromium klarade omladdning offline och demo vid alla tre bredder. Appcachen innehöll exakt fem statiska resurser |

## Lokal behandling och säkerhet

Ingen extern API-tjänst, inloggning, spårning eller avgift. Import, dekomprimering och analys körs i webbläsaren. Transaktioner används i minnet och rensas ur gränssnittet vid rensning eller pagehide. Detta garanterar inte säker minnesradering. Systemets filsynk och tillägg ligger utanför appens kontroll.

CSP har separata SHA-256-värden för stil och skript, connect-src none och begränsar bilder, manifest och service worker till egen origin. Appens service worker lagrar bara index.html, manifest och tre ikoner vid installation. Den läser aldrig valda bankfiler. Värdservern kan se normala anrop efter appfiler. En komprometterad värd kan byta ut både kod och policy. Använd betrodd HTTPS. Vid kommande ändringar behöver nya skript- och stilhashar beräknas och cacheversionen i sw.js höjas.

## Kvar för manuell granskning

1. Kontrollera mot anonymiserade verkliga Handelsbanken-exporter. SEK antas om valuta saknas. Binär XLS, krypterad ZIP, flera utdrag per fil och indata över 8 MB stöds inte.
2. Installera från Safari på fysisk iPhone och iPad via Dela → Lägg till på hemskärmen. Kontrollera ikon, stående och liggande läge, filväljare och omstart i flygplansläge efter första onlineöppningen. WebKit på Linux täcker inte iOS-installation. Webbläsaren kan rensa offlinecachen.
3. Olika tjänster med identisk förmedlartext kan blandas. Ändrad text, långa avbrott och flera debiteringar per period kan göra att serier missas. Textfilter kan dölja riktiga tjänster. Okända boendeposter kan fortfarande synas. Granska förval och belopp mot avtal. Syntetiska tester mäter inte verklig träffsäkerhet.

## Reproduktion

Kör från projektroten i en Python-miljö med Playwright, openpyxl och XlsxWriter. Testerna skapar temporära syntetiska filer och startar en lokal server på 127.0.0.1. Testberoenden används bara under utveckling.

```sh
python -m pip install playwright openpyxl XlsxWriter
python -m playwright install chromium webkit
python tests/test_app.py
```

Variabeln CHROMIUM kan ange sökväg till systemets Chromium. I testmiljön användes systemets Chromium och tillfälliga WebKit-bibliotek med överhoppad automatisk värdkontroll.
