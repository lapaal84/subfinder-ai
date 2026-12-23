# SubFinder AI 0.7.6-r5 – oberoende slutverifiering

**E4 är verifierat åtgärdat i de prövade fallen. Gå vidare till fysiska prov med syntetiska data.** Denna riktade granskning av [PR 12](https://github.com/lapaal84/subfinder-ai/pull/12) omfattar inga privata data, riktiga Google-inloggningar, betalda anrop eller driftsättningar.

## Leverans

Git-basen var 1c49e2200aaebfb0389de88fa665557f7124dd86, kodändringen b1bbfcd och leveransen d3ed32a62024fa2acd7a448ea91727b8a78d4e03. Git bundle verify, objektkontroll vid hämtning och git fsck --strict godkändes. Grenen gick att flytta fram utan merge. Tidigare CODEX-rapporter har oförändrat innehåll. Alla 107 källfiler motsvarade Git-trädet byte för byte. Även lös guide och korrigeringsrapport stämde. Projektkontroll och separat återskapande av integritetshashar gav samma resultat. Båda appvarianternas skripthashar och nio poster per offlinepaket stämde.

| Leverans | SHA-256 |
|---|---|
| Git-paket | 795317214550c780067eb85e7e07d60cd9c8d6de31464d040a772c4b7fed28da |
| Käll-ZIP | 80af036db2ca10714cb8870793dc2529caa88ed1acf3f9350598912e3e402531 |
| Enhetstest-ZIP | 3cc3a4816b18606a8bbc86b0439fabafaac955098237c1957b74965254b04900 |
| Lokalt ompackad Pages-ZIP | aeaf3e16ce48103733f0518b8c20c252b0fa87cc5cf4809028c9fd8a5e8f5471 |

## Resultat och metod

- Node 24.22.3 på Linux. Samtliga 313 tester godkända, inga överhoppade. [R5-sviten](tests/test_round5.cjs) gav 18 av 18. Samma testfil mot R4 gav tre godkända och 15 underkända.
- Eget reproducerbart stickprov med hjälpfunktionerna i samma fil. Startvärde 765, LCG med multiplikator 1664525 och tillägg 1013904223 modulo 2³². Två steg per prov. Tidigare pris 80 + första rest modulo 180, förändring 1 + andra rest modulo 14, växelvis minus och plus. Fyra gamla betalningar, en ny, kvitto med gamla priset, samma avtalsnummer och manuellt bekräftat konto. Samtliga 3 000 höjningar och 3 000 sänkningar gav senaste priset en gång. Detta prövar en bestämd struktur.
- Playwright Chromium och WebKit godkändes i [R5](tests/test_round5_browser.py), R3, R4, correction_browser, security_center och test_mail i vanligt läge och policyläge. Bland annat prövades isolering, flikar, modulfel, kopiering, Gmail-spärr, återkallad åtkomst med simulering och krypterat bankminne. WebKitGTK har inte körts om separat.
- 14 äldre versioner till R5 i varje motor. För WebKit anpassades uppgraderingsprovet för att köra historiken där och utelämna Chromiums offlineväxling och inloggningskontroll i den delen. Separat prov i båda motorerna med bifogat paket, stoppad lokal server, omladdning och fungerande bankdemo. Detta säger inget om iOS kan rensa lagring.
- Egen kontroll med testpaketets genererade prisfil, aktiverat bankminne, kontoval och explicit koppling. Efter dekryptering var kontolistan tom och manuella bankval innehöll bara namn och klassificering i båda motorerna. Se [email.js](email.js#L2406) och [memory.js](memory.js). Permanent Gmail-lagring förblir spärrad.

## E4 och de 40 momenten i [testguiden](ENHETSTEST-R5-GUIDE.md)

Guiden är granskad mot kod, provdata och webbläsarprov. Fysiska kryssrutor återstår. Vid ombyggnad med [testkit.py](tools/testkit.py) matchade 28 av 30 filer exakt, inklusive alla tolv ordinarie appfiler. Bankens ZIP och XLSX hade olika arkivrepresentation men identiska uppackade filer. Alla 223 bankrader kunde återskapas syntetiskt.

| Moment | Kontroll |
|---|---|
| 1–4 | Start, version och offline, demo 419 kr/mån. Verklig hemskärm och iOS återstår. |
| 5–13 | 197 utgifter, 24 övriga, två möjliga dubbletter, nio serier och sex medräknade. 576,58 kr/mån, 6 919 kr/år. Ändringar ger 7 987, 4 891 respektive 6 211 kr/år och återställning ger 6 919. |
| 14–22 | Fyra syntetiska konton, 5 220 kr/år även efter bankimport, 6 960 vid separat bekräftelse och tillbaka till 5 220. Reklam och ofullständigt mejl kontrollerade. Lokal kontoväljare utan lösenordsfält. Inga Google-anrop observerades med utgående trafik övervakad och spärrad. |
| 23–27 | Kopieringsskydd i webbläsare. Systemmenyer och verkligt iOS-urklipp återstår. |
| 28–30 | Bankminne, lås och återöppning i simulerad miljö. Kontroll av rensning på respektive enhet återstår. |
| 31–34 | 145 kr/mån och 1 740 kr/år före import. Därefter 155 och 1 860 även efter bekräftelse, kontoval och valet Samma som. Förklaringen anger en bankbetalning i summan. |
| 35–36 | Separat abonnemang ger 300 och 3 600. Återställning ger 155 och 1 860. |
| 37–40 | Avslut och döljning tar bort kostnaden, återställning tar tillbaka den. Samma utfall med banken först. |

Sänkning till 135 gav 1 620 kr/år. I separat kontroll med samma kontoval gav AVT-1001 i båda underlagen 155, medan AVT-9999 i banktexten gav två poster och 300. Ett nyare kvitto kan ersätta en äldre bankkostnad. Fel konto för vald koppling avvisades. Förklaringar och summor följdes åt. Se [matchning](email.js#L2142) och [kostnadsförklaring](email.js#L2212).

## Riskbedömning och beslut

Inga nya säkerhetsbrister eller betydande funktionsfel påvisades inom avgränsningen. Vid två avtal à 145 och en höjning till 155 utan identifierande referens visas försiktigt 290 tills rätt avtal väljs. Texten förklarar varför banken inte adderas. Rätt koppling ger 300. Ett felaktigt uttryckligt val av separat avtal kan dubbelräkna. Att enbart dölja bankunderlaget avslutar inte ett självständigt mejlavtal. Det är dokumenterade begränsningar. En framtida förbättring är att visa även möjlig differens i kronor vid oklart avtal. Ingen ytterligare kodomgång krävs för enhetsproven.

| Användning | Beslut |
|---|---|
| Fysisk iPad och iPhone | Ja, enbart syntetiskt efter separat godkännande av testinstallationen. |
| Privata banktester | Villkorat ja efter godkända syntetiska bank-, offline- och rensningsprov. Använd separat granskad ordinarie app, börja utan permanent minne. |
| Privata Gmail-tester | Avvakta godkända syntetiska prov och separat klartecken för ordinarie app på godkänd OAuth-adress. Kontrollera återkallelse, rätt konto och frånvaro av lagring. |
| Produktion | Ingen kvarstående E4-spärr efter godkända praktiska prov. Kräv dokumenterade resultat och uttryckligt beslut före merge och publicering. |

## Förberedd testinstallation

Lokal ZIP med alla 30 verifierade filer och index.html direkt i roten för [Cloudflare Pages Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/) på gratisnivån. Föreslagen adress https://subfinder-r5-lab.pages.dev/ om namnet är ledigt. Ingen adress har skapats eller reserverats. Efter godkännande används ett separat projekt utan analysinjektion eller ny OAuth-adress. Kontrollera version, hashfel, nätverk och offline på HTTPS innan provstart. Testplatsen kan vara offentlig.

Använd endast simuleringen under /mejl/ för mejl. Ordinarie /app/ har verklig inloggningskod. Underkatalogerna har separata cachenamn men delar webbursprung med varandra. Håll hela installationen skild från produktion och använd aldrig privata data där. Archive Hunter och PayPal Hunter ligger kvar för senare, med flera PayPal-konton från första versionen.
