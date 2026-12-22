# Email Hunter 0.7.6

## Sökläge

| Läge | Läser | Lämpligt för |
|---|---|---|
| Snabb | Hela mejl som matchar ett brett urval av ord och avsändare | Första överblick |
| Balanserad (ny) | Samma som Snabb först, sedan ämnesrad, avsändare och förhandstext i alla övriga | Långa perioder |
| Grundlig | Varje mejl i sin helhet | Störst säkerhet, längst tid |
| Djupsökning | Fasta ord och kända förmedlarnamn utifrån vald bankserie | Okända betalningar |

Alla lägen omfattar arkiv, skräppost och papperskorg. Gmails kategorier utesluts aldrig. Perioderna 30, 90 och 365 dagar, 2 år, 5 år och hela historiken finns kvar.

Rubrikgranskade mejl sparas i en egen mängd (`screened`) och räknas aldrig som fullständigt analyserade. En senare grundlig sökning läser dem på riktigt.

## Rättade orsaker till missade abonnemang

1. Ord som "Glömt lösenord?", ett nummer med minst 13 siffror eller "token" någonstans i mejlet gjorde att hela kvittot kastades. Nu tas bara den berörda meningen bort. Mejl med faktiska koder eller lösenord kastas fortfarande.
2. BankID, presentkort eller lösenord i sidfoten gjorde att mejlet stämplades som osäkert. Nu krävs en formulering som liknar nätfiske.
3. HTML-entiteter, äldre teckenkodning, mjuka bindestreck och delade å, ä och ö gjorde att ord eller perioder inte kändes igen.
4. En kort textversion som bara hänvisade till HTML-versionen användes ensam.
5. Den snabba sökningen saknade vanliga svenska böjningar och sammansättningar.

## Åtkomst och avbrott

- Googles åtkomst gäller normalt en timme. Under de sista 15 minuterna visas **Förläng åtkomsten utan avbrott**. Den nya åtkomsten används först när arbetaren har verifierat att den tillhör samma konto.
- Vid nätavbrott försöker appen igen efter 8, 20 och 60 sekunder. Vid kvotpaus fortsätter den efter den väntetid Google anger. Båda kräver att appen är synlig.
- Skärmen hålls tänd under sökning där webbläsaren stödjer det.
- Nekad åtkomst mer än två minuter före sluttiden behandlas som möjlig återkallelse. Uppgifterna rensas efter tio minuter om kontot inte återansluts.
- **Återkalla Google-åtkomst** skickar begäran inifrån arbetaren och bekräftar den genom att samma åtkomst nekas med 401. Utan bekräftelse sägs det tydligt. Lokala uppgifter rensas alltid.

## Förlopp

Balanserad hämtar hela ID-listan först och ger därför ett exakt antal. Återstående tid räknas i kvotarbete, eftersom rubriksvar går fortare än hela mejl. "Komplett för valt läge" visas bara när allt i urvalet är behandlat utan överhoppade delar.

## Dubbelräkning

Samma kvitto i två brevlådor kopplas via order-, transaktions- eller fakturanummer, eller via samma avsändare, belopp och tid inom tio minuter. Olika avtalsnummer eller registrerade adresser slås aldrig ihop.

## Kod

`planned`, `screen`, `worthReading`, `readFull`, `lanes`, `renew` och `revoke` i mail-worker.js. `retryLater`, `revokeAccess` och `linkCopies` i email.js. Tester i tests/test_email_hunter.cjs och tests/test_security_center.py.
