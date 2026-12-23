# Korrigeringsomgång 5 · 0.7.6-r5

Underlag: fynd E4 i [Codex slutverifiering av r4](CODEX-SLUTVERIFIERING-R4.md), commit 1c49e2200aaebfb0389de88fa665557f7124dd86. Korrigeringscommit: **b1bbfcd**. Senare commits ändrar bara dokument. Codex rapporter är oförändrade.

E4 är åtgärdat i kod. **Det är inte oberoende verifierat.** Endast syntetiska data har använts.

| Codex fall | r4 | r5 |
|---|---:|---:|
| Kvitto 145 kr, bank 4 × 145 och senast 155 kr, samma avtalsnummer | 155 kr/mån | 155 kr/mån |
| Efter Bekräfta och koppling till samma konto | **300 kr/mån** | **155 kr/mån, 1 860 kr/år** |

## Grundorsak

Tre brister samverkade i email.js:

1. Ett kvitto på 145 kr samma dag som en debitering på 155 kr räknades alltid som en motstridighet. Kopplingen avvisades även med samma avtalsnummer och konto.
2. En bekräftad bankserie med ett annat pris än avtalet räknades som ett eget abonnemang. Valet "det här är ett abonnemang" tolkades alltså som "det här är ett till".
3. Texten på kortet beskrev vad som var tänkt, inte hur summan faktiskt hade blivit.

Ytterligare ett fel hittades: banktext som "SPOTIFY AVT-1001" jämfördes i sin helhet som företagsnamn. Hade kvittot inget avtalsnummer kopplades de inte alls, och båda räknades även vid oförändrat pris.

## Korrigering

**Prisändring.** Var kvittots pris det närmast före eller efter i bankserien är det en prisändring på samma avtal. Ett gemensamt avtalsnummer väger tyngre än en prisskillnad när serien också nämner tjänsten eller har haft kvittots pris. Avvikande avtalsnummer kopplas aldrig ihop.

**Tre skilda val** under Klassificera eller dela upp:

| Användaren vill säga | Val | Effekt på summan |
|---|---|---|
| Betalningen är ett abonnemang | Klassificering: Bekräfta att det är ett abonnemang | Lägger inte till något vid sidan av ett mejlkort som kan vara samma avtal |
| Den tillhör ett abonnemang som redan finns | Hör ihop med mejl: Samma som … | Räknas en gång, även om pris eller banktext skiljer sig |
| Den är ett eget abonnemang | Hör ihop med mejl: Separat abonnemang | Räknas alltid för sig när underlaget är aktuellt |

Valet Hör ihop med mejl är det enda nya i gränssnittet. Det behövs för att användaren ska kunna skilja de tre fallen åt. Det gäller bara sessionen, sparas aldrig i bankminnet och försvinner när kontot kopplas från.

**Pris.** Senaste bankbetalning avgör. Ett betalt kvitto går före bara när det är nyare än vad utdraget täcker. Aviserade framtida priser används inte.

**Undantag som är bevarat.** En bekräftad serie räknas utan uttryckligt val bara när underlaget visar två betalningar: samma dag, minst 25 procents prisskillnad och ingen gemensam prishistorik eller referens. Det bevarar fallet med 145 och 99 kr som Codex verifierade i r4.

**Osäkra kopior.** Ett mejlkort utan avtalsnummer jämförs nu även med avtalets tidigare priser. En kopia med det gamla priset räknas därför inte en gång till.

**Förklaringar.** Texten skapas av en funktion som utgår från det färdiga resultatet.

## Ändrade filer

- Appen: email.js. Hashar i index.html och sw.js är förnyade, cachenamn 0.7.6-r5.
- Tester: tests/test_round5.cjs, tests/test_round5_browser.py, tests/test_webkitgtk.py, tests/test_upgrade.py, tests/test_app.py och tests/test_round4_browser.py. Det sista stänger nu servern i offlineprovet, eftersom Codex fick ett internt fel i Playwrights WebKit.
- Testpaketet: tools/testkit.py och [testguiden för r5](ENHETSTEST-R5-GUIDE.md).

## Tester

| Svit | Resultat på b1bbfcd |
|---|---|
| Node | 313 av 313. De 295 tidigare är oförändrade, 18 är nya |
| tests/test_round5.cjs mot 1c49e22 | 15 av 18 faller. Övriga tre skyddar beteende som redan var rätt |
| Slumpprov, 6 000 prisändringar på ett avtal | 0 fel i r5, 2 224 fel i r4. Samma resultat i båda ordningarna. Ingår inte i Node-sviten |
| Chromium | Samtliga webbläsarsviter och uppgradering från fjorton äldre byggen, inklusive r4 |
| E4 i Chromium | Höjning och sänkning, båda importordningarna, alla tre valen, konto, döljning, avslut, återställning, summa och förklaring |
| WebKitGTK 2.52.6 | Godkänt, inklusive E4 med de tre valen |
| Projektkontroll | Godkänd |
| Syntetisk mätning, 1 000 och 6 000 mejl | Oförändrade träffar och kvotåtgång |
| Playwrights WebKit | **Inte kört.** Motorn kan inte laddas ner i Claudes miljö |
| Fysisk iPad och iPhone, verklig Gmail | **Inte kört** |

## Kvarstående begränsningar

- Två avtal med samma pris och en bankserie som har höjts, utan uppgift om vilket avtal den gäller: summan blir 290 kr i stället för 300 kr tills användaren kopplar serien till rätt kort.
- Ett verkligt separat abonnemang med liknande pris räknas inte förrän användaren väljer Separat abonnemang. Kortet säger det. En för låg summa är vald framför dubbelräkning.
- Väljer användaren Separat för något som är samma avtal räknas det två gånger. Det är ett uttryckligt val.
- Avslutat eller Dolt på en bankserie gäller bankserien. Ett aktuellt kvitto räknas då fortfarande. Markera även mejlkortet.
- Kopplingen till mejl måste göras om efter omladdning eller låsning.

## Bevarat

Spärren mot permanent Gmail-lagring, krypterat bankminne, kontoisolering, fliklås, kvotgränser, klient-ID och läsbehörighet är oförändrade. Archive Hunter och PayPal Hunter är inte påbörjade. Kravet på flera PayPal-konton från första versionen står kvar i [planen](ROADMAP.md).
