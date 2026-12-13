# SubFinder AI 0.7.2 – granskning av gemensam abonnemangsöversikt

Utgångspunkt är 0.7.1 på main, 79a09df. Gren codex/subfinder-0.7.2. Ingen publicering utan uttryckligt godkännande. Läs [överlämning](OVERLAMNING.md), [projektminne](PROJEKTMEMORY.md) och [testlogg](TESTRESULTAT.md).

## Från enskild bankrad till betalningsserie

Den 13 december 2026 rapporterades ett fysiskt iPad-test där bankdelen hittade en återkommande serie men motsvarande mejlkort saknade pris. Koden i 0.7.1 överförde bankrader till e-postvyn, utan bankens intervallmodell. Inga verkliga mejl eller transaktioner har lästs i utvecklingen. Den exakta orsaken till det enskilda utfallet har inte verifierats.

0.7.2 överför lokalt både transaktioner och beräknade serier till översikten. Bankvyn finns kvar som egen jämförelse. Ingen bankinformation skickas till mejlarbetaren. Bankimport och e-postsökning kan göras i valfri ordning. Avstämningen upprepas när resultat ändras. Exempeldata undantas från samordning med riktiga konton.

### När blir det ett kort?

- Bankserien måste ha en underbyggd period, tillräckligt många betalningar och rimlig prisutveckling. En ensam årsmärkt betalning räcker inte. Äldre, dolda och avslutade serier räknas inte som aktuella. Gränserna för den senaste bankbetalningens ålder är 12, 55, 155 och 410 dagar för vecka, månad, kvartal respektive år.
- Namn normaliseras med hänsyn till bland annat skiljetecken, vanliga bolagssuffix och domäner. Betalningsreferenser jämförs även mot den ursprungliga transaktionstexten. En referens får hög prioritet med ytterligare stöd. En förmedlare och ett belopp på en enda dag räcker inte för en säker seriekoppling.
- Vardera sidan måste ha ett entydigt bästa alternativ. Flera avtal eller mejlkonton, motstridiga priser eller olika intervall kan lämna separata möjliga kopplingar. Två registreringar med olika identiteter ska inte automatiskt tilldelas samma betalare.
- En känd och stabil bankserie med ett entydigt motsvarande registreringsmejl kan bli sannolik även om mejlet saknar belopp. Kortet visar då kostnaden för tjänsten. Det styrker inte vem som betalat eller vem som äger kontot. För aktiv status via serie används dessutom betalningsdatum och belopp eller en stödd referens.
- Oidentifierade förmedlare hanteras försiktigt. En uttryckligt märkt förmedlare eller säljare kan ge en ledtråd. Fritext kan aldrig skapa en länk eller ensam bekräfta ett avtal.

### Pris och summering

Senaste bokförda belopp i SEK multipliceras med bankseriens årsfaktor. Om beloppet ändrats visas en jämförelse med tidigare avvikande betalning. Nästa datum är en uppskattning efter den sista bokförda betalningen. Ett gammalt utdrag kan ge ett datum som redan passerat. Ingen betalning initieras.

Samordnad kostnad räknas en gång. Översikten visar även medräknade tillräckligt aktuella separata bankserier och belagda mejlkostnader, summerade per valuta. Möjliga överlapp kan medföra att mejlbelopp utelämnas för säkerhets skull. Lägg inte ihop bankvyn och den gemensamma översikten. De kan skilja sig genom olika ålders- och säkerhetskrav.

Mejlpriser och intervall plockas aldrig från olika meddelanden. Ett tidigare aktuellt kvitto får ge hela prisunderlaget till en nyare bekräftelse utan pris bara för samma brevlåda och samma identifierade prenumeration eller avtal. Både pris och period måste finnas på kvittot. Ingen automatisk valutaomräkning görs. Vid otillräckligt stöd visas okänd kostnad.

## Klassificering och uppsägningshjälp

Gratis medlemskap, kundklubbar, bonusprogram, nyhetsbrev, registrerade konton och förbrukningsbaserade tjänster kan granskas separat. Ett registreringsmejl ensamt kan inte skapa ett betalt avtal eller ett uppsägningsutkast. Reklam, krediter, avbetalning och engångsköp är fortsatt spärrade som underlag för pris och uppsägning.

Förvalda hjälpmål tillkom för Epoch och Verotel. Verotels officiella webbplats länkade vid kontrollen till www.vtsup.com och målet visade Verotel Billing Support. Epochs webbplats svarade med HTTP 403 vid automatiserad kontroll. Endast startsidan anges, utan påstående om verifierad uppsägningsväg. Att stoppa en betalning hos en förmedlare kan lämna själva avtalet i kraft.

Utökade fältetiketter, källhänvisningar och kopierbara Gmail-sökningar hjälper till att hitta registreringar och kvitton. Välj källkonto och granska avtalet innan ett utkast används. Ingen automatisk öppning av mejllänkar, sändning eller uppsägning. Externa inloggningar och uppsägningsvägar har inte provats med verkliga konton.

## Gränssnitt och säkerhet

Analysknappen ger en synlig bekräftelse och resultatmeddelande. Samordningsstatus visar om underlaget är preliminärt. Översikten förklarar skillnaden mellan lästa meddelanden, unika kort och överlappande räknare. Osäkra träffar omfattar filtrerade meddelanden och kort med svagt stöd. De är inte ett antal unika abonnemang.

En lokal jämförelse mot 79a09df visade oförändrat Gmail-klient-ID, oförändrad nätpolicy samt identisk OAuth- och kökod förutom versionsmarkören. CSP, SRI och hashvärden för åtta statiska filer uppdaterades. Appen använder inga nya betaltjänster, AI-tjänster, behörigheter eller externa bibliotek. Kunduppgifter och utkast är tillfälliga. Kopierad text hanteras av enhetens urklipp. Inga privata användaruppgifter har tagits med i testfallen eller dokumentationen.

## Risker och nästa verifiering

Det är fortfarande en heuristisk jämförelse. Namnbyten, identiska belopp och saknade avtal kan ge missade eller felaktiga träffar. Ett okänt eller saknat underlag kan inte säkert fastställa avtalets ägare. Prishöjningar och valutaförändringar kan se likadana ut. Kontrollera mot avtalet även vid en tydlig namnmatchning.

Efter godkänd publicering, kontrollera 0.7.2 i diagnostiken på iPad och iPhone. Prova snabbsökning i 365 dagar med två konton. Importera samma underlag i båda ordningarna i separata sessioner. Jämför senaste belopp och intervall mot bankvyn. Granska möjliga kopplingar och kontrollera att rätt konto föreslås innan något kopieras. Dokumentera bara anonymiserade aggregat.

## Testutfall 2026-12-13

[Fullständig testlogg med metoder och åtgärder](TESTRESULTAT.md). Alla 69 tidigare och 19 nya Node-fall godkändes. Ett tidigare test fångade en felaktig åtkomst till ett saknat kvitto. Felet rättades före slutkörningen. Alla tre Python-baserade webbläsarsviterna godkändes, inklusive båda importordningarna, analysbesked, bankformat, simulerad OAuth och mobila bredder. Offlineuppgradering i Chromium godkänd från 0.6.1, 0.6.2, 0.6.3, 0.7 och 0.7.1. Projektkontrollen godkänd. Ingen fysisk enhetskörning eller riktig Gmail-anslutning i 0.7.2.
