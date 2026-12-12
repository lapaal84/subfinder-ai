# SubFinder AI 0.7 – abonnemangsanalys och uppsägningshjälp

Utvecklingsgren `codex/subfinder-0.7` utgår från `main` vid `e7f13d8` (0.6.3). Förslaget kräver granskning och godkännande före publicering.

## Etapp 1 – tolka betalningar och händelser

- Den lokala analysen letar efter svenska och engelska tecken på registrering, abonnemang, provperiod, förnyelse, prishöjning och uppsägning. Flera händelser kan visas för samma mejl. Tydligt märkta engångsköp sorteras bort. Enbart kvitton eller välkomstmeddelanden utan abonnemangssignal räcker inte för ett eget kort.
- Ett märkt säljarfält hos en känd betalningsförmedlare prioriteras framför andra varumärken i meddelandet. Förmedlare och avsändardomän visas som underlag. Namn och domän ger ledtrådar men styrker inte identiteten.
- Ett förnyelsedatum eller slutdatum för en provperiod visas om det kan tolkas och ligger i dag eller senare. För prisändringar söker analysen efter det nya beloppet. Månadspris multipliceras med tolv och årspris används direkt. Om perioden är okänd utelämnas årskalkylen. Beräkningen gäller SEK.
- Den befintliga bankmatchningen jämför belopp, datum inom fyra dagar och namn eller förmedlare. En unik match är en indikation. En förmedlare kan debitera flera tjänster med samma belopp. Kortens uppskattningar adderas aldrig till bankens totalsumma.

Första kontrollen omfattade fem nya analysfall, sju kötester och fem säkerhetstester. Den simulerade e-postanslutningen kördes i Chromium och WebKit. En synkron testleverantör stängde ibland popupfliken innan pektrycket var klart. Testsvaret är nu asynkront. Produktionskoden för OAuth är oförändrad utöver versionsmarkören.

## Etapp 2 – uppgifter, källor och uppsägningshjälp

Tolv namngivna fält stöds. De omfattar användarnamn, registrerad e-postadress, kundnummer, ordernummer, prenumerationsnummer, medlemsnummer, transaktionsnummer, avtalsnummer, bindningstid, uppsägningstid, kontaktadress för kundtjänst och telefon. Identifiering kräver igenkännbara etiketter och värdeformat. Uppgifter från misstänkta mejl, skickat, skräppost och papperskorg fylls inte i. Källraden visar konto, mapp, avsändardomän, dag och typ av händelse.

Möjliga registreringsmejl har en kopierbar Gmail-sökning med domän och datumintervall. Användaren letar upp originalet i rätt brevlåda. Appen behåller varken hela originalet eller någon inloggningslänk. För lösenord hänvisas användaren till Apples app Lösenord och leverantörens återställningsfunktion. Meddelanden med identifierade lösenords-, kod- eller återställningsmarkörer hoppas över. Det kan även utesluta legitima bekräftelser.

Utkast skapas först vid tryck för ett valt källkonto. Endast entydiga identifierare från det kontot tas med. Kontrollera alltid mottagare, avtal och namn före manuell användning. Kundtjänstadresser från mejl visas som obekräftad text. Det finns ingen sändfunktion, ingen automatisk uppsägning och ingen skrivbehörighet till Gmail.

Efter denna etapp gick 23 tester igenom. Ett fel där ändelsen i bindningstid misstolkades som ID rättades. Testerna omfattar även falska domäner, indata med lösenord eller koder, alla tolv fält och tillåtna uppgifter i utkast.

## Etapp 3 – kort, status och flera konton

- Tydliga avtals- eller prenumerationsnummer skiljer tjänstens avtal åt. Registrerad adress hjälper när nummer saknas. Samma identifierade avtal kan samlas från flera brevlådor. Uppgifter och utkast är uppdelade per källkonto även inom ett samlat kort.
- Om en brevlåda innehåller flera möjliga avtal behålls mejl utan identifierare separat när de inte kan kopplas säkert. Om alla identifierare saknas grupperas träffar per tjänst. Då kan olika abonnemang hamna tillsammans.
- **Aktivt** kräver aktuell bekräftelse med stöd av bankmatchning eller tydlig period och matchande tjänstedomän. En återkommande matchad faktura eller förnyelse kan också ge aktiv status. Gränserna är 45 dagar och 370 dagar för årsperiod. Provperioder markeras försiktigt.
- **Avslutat** bygger på ett identifierat uppsägningsbesked med stöd i källan eller ett manuellt val. Kontrollera att avtalet faktiskt upphört. Ett slutdatum kan ligga i framtiden. **Möjligt** används vid svagare eller äldre underlag. Ett nyare bekräftat abonnemang kan ändra statusen igen.
- Användaren kan bekräfta, markera avslutat, återställa status, dölja och åter visa kort. Manuella val ändrar bara den lokala visningen. Utkast kan redigeras och kopieras. Vid ny sökning eller bortkoppling rensas utkasten. Bortkoppling rensar också manuella kortval. Uppgifterna sparas inte i appens permanenta lagring.
- Möjlig besparing är en övre gräns vid ett helt avgiftsfritt år efter avslut. Varken kvarvarande bindningstid, uppsägningsavgifter eller framtida prisändringar dras av. Provperioder kan visa ett framtida pris.

Ett regressionstest i webbläsaren upptäckte att den nya grupperingen saknade beräkning av antal källkonton. Felet stoppade kortvisningen. Beräkningen återställdes och testet kontrollerar nu JavaScript-fel direkt efter sökning.

## Säkerhetsgranskning

Gmail-klientens meta-element, läsbehörigheten och huvudsidan med `connect-src 'none'` har jämförts med main. Klient-ID och behörigheter är oförändrade. Kölogik, återupptagning, diagnostik och lokalt bankflöde är kvar. Inga nya externa bibliotek eller betaltjänster infördes. Ingen ny e-postleverantör har aktiverats. Befintlig Microsoft-kod ligger kvar utan utbyggnad.

Länkar från mejl görs aldrig klickbara. Identifierade mejllänkar får en varning. Förvalda länkar använder HTTPS och kontrolleras mot fasta värdar och sökvägar i hjälpkatalogen. Vissa förmedlare använder bankdelens befintliga fasta länkar. Externa länkar visar domän och öppnas först vid tryck med avskild flik utan referensadress. Ingen adress från mejlet används i länken. Innehåll visas med textnoder. Appen validerar inte följande omdirigeringar och kan inte garantera att externa sidor är oförändrade.

Kunduppgifter och redigerade utkast hanteras i minnet. En kopiering placerar text i operativsystemets urklipp, som kan synkroniseras mellan enheter. Ange inga hemligheter i fritexten. Ingen automatisk insamling av lösenord eller engångskoder ingår. Felmärkta data kan inte alltid identifieras. Offlinepaketet innehåller enbart statiska appfiler. Cacheversionen är 0.7 och CSP-, SRI- och offlinehasharna uppdaterades med `python tools/seal.py`.

## Testprotokoll

| Körning | Omfattning |
| --- | --- |
| `node tests/test_analysis.cjs` | 14 godkända fall för analys, status, uppgifter, länkar, utkast och grupper |
| `node tests/test_queue.cjs` | 7 godkända fall, bland annat 12 500 mejl, dubbletter, 403/429, avbrott och återupptagning |
| `node tests/test_security.cjs` | 5 godkända fall för nätverksgränser, paginering, bilagor och förfalskade avsändare |
| `python tests/test_mail.py` | Simulerade konton, popup, bankmatchning, källor, kortval, utkast, kvotfel, återanslutning och rensning |
| `python tests/test_app.py` | Bankregression med syntetiska CSV-, Excel- och ZIP-filer, gränssnitt, integritet och offlinefunktion |
| `python tests/test_upgrade.py` | Uppgradering från 0.6.1, 0.6.2 och 0.6.3 med avsiktligt felaktig fil, följd av korrekt installation. Separata startfel, uteblivet popupsvar och fortsatt bankanalys |

Slutkörningen av alla tre webbläsarsviterna godkändes. Chromium 156 och WebKit 26.5 testade bankgränssnittet vid 320, 390 och 820 pixlar och simulerad e-post vid 390 pixlar. Uppgradering och offlineomstart provades i Chromium. Båda motorerna provade startfel vid 390 och 820 pixlar.

Python-testerna använder Playwright, Chromium och WebKit samt lokal webbserver. Uppgraderingstestet behöver tidigare Git-objekt. Inga privata mejl, bankfiler eller riktiga inloggningar behövs.

## Jämförelse med 0.6.3

| Underlag | Period | Lästa eller analyserade mejl | Tjänster eller grupper |
| --- | --- | ---: | ---: |
| Rapporterat från två riktiga Gmail-konton i 0.6.3 | 30 dagar | 259 | 20 möjliga |
| Rapporterat från samma användare i 0.6.3 | 365 dagar | 935 | 41 möjliga |
| Konstruerat test av 0.7 med två brevlådor | 30 dagar | 72 | 1 aktiv |
| Samma konstruerade test av 0.7 | 365 dagar | 864 | 1 aktiv och 1 avslutad |

Inga API-fel rapporterades från 0.6.3. De syntetiska brevlådorna innehåller medvetet ett dubblerat abonnemang, ett tidigare avslutat årsavtal, engångsköp och nyhetsbrev. Testet mäter förväntad gruppering och tidsfiltrering. Det mäter inte träffsäkerhet på riktiga konton. Varken referensantal eller testantal styr produktionens logik. Utökade sökord kan ändra antalet lästa mejl i snabb sökning.

## Kvarstående kontroll före offentlig användning

1. Kontrollera på fysisk iPad och iPhone i Safari och hemskärmsappen att version 0.7 visas i diagnostiken efter uppdatering.
2. Anslut samma två Gmail-konton, använd jämförbara perioder och söklägen och kontrollera att sökningarna är kompletta. Anteckna antal lästa, unika tjänster, felklassificeringar och kvotpauser utan att publicera privata uppgifter.
3. Granska ett känt engångsköp, en provperiod, en prisändring och ett avslutat avtal. Kontrollera att rätt konto används i utkastet och att kopiering fungerar med enhetens behörigheter.
4. Kontrollera länkmålen manuellt före användning. Specifika instruktioner finns för ett urval av tjänster. För övriga visas generell vägledning. Alla datumformat, språk, valutaangivelser, komplicerade HTML-tabeller och avtalsvillkor stöds inte. Bilagor läses aldrig.
