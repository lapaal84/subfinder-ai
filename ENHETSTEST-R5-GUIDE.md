# Testguide för iPad och iPhone · 0.7.6-r5

Alla uppgifter i paketet är påhittade. Importera inga egna kontoutdrag och anslut inget eget konto i testinstallationen. Rapportera bara provets nummer och "fungerar" eller vad som avvek. Inga prov nedan har körts på en fysisk enhet ännu.

## Förbered en separat testadress

Appen kräver en HTTPS-adress. Den startar inte rätt från Filer.

1. Packa upp testpaketet på en dator.
2. Välj själv, eller godkänn Codex förslag i [granskningen](CODEX-SLUTVERIFIERING-R4.md). Lägg upp mappens hela innehåll hos en tjänst för statiska webbsidor, på en **ny egen adress**.
3. Använd inte förrådet subfinder-ai. Använd helst inte heller en annan sida under lapaal84.github.io, eftersom sidor där delar webbläsarens lagringsområde med den publicerade appen.
4. Öppna adressen i Safari. Rubriken ska vara "Enhetstest 0.7.6-r5".

Den publicerade appen påverkas inte. Adressen kan öppnas av alla som känner till den, men innehåller bara påhittade uppgifter. **Tryck aldrig på + Gmail i den vanliga appen under länk 1.** Den kan kontakta Google. Använd bara mejlsimuleringen under länk 2. Har du kvar en testinstallation av r4, ta bort den först.

## Prov 1 · Appen

| Nr | Gör så här | Förväntat | iPad | iPhone |
|---:|---|---|---|---|
| 1 | Välj Öppna appen, läs Diagnostik | 0.7.6 överallt | | |
| 2 | Dela → Lägg till på hemskärmen. Döp den till SF TEST | Öppnas som egen app | | |
| 3 | Slå på flygplansläge, stäng och öppna SF TEST | Appen startar, exempeldata ger 419 kr per månad | | |
| 4 | Kör säkerhetsdiagnostik med nätet på | Inget är Underkänt. "Kunde inte verifieras" för arbetarens nätspärr är väntat | | |

## Prov 2 · Bankfil

Hämta bankfilerna på startsidan. Börja med CSV och prova sedan XLSX och ZIP. Resultatet ska vara detsamma.

| Nr | Kontrollera | Förväntat | iPad | iPhone |
|---:|---|---|---|---|
| 5 | Raden under filvalet | 197 utgifter, 24 övriga belopp, 0 ogiltiga rader, 2 möjliga dubbletter | | |
| 6 | Summorna | **576,58 kr per månad, 6 919 kr per år, 6 medräknade** | | |
| 7 | Listan | Exakt de nio serierna i tabellen nedan | | |

| Post | Typ | Pris nu | Per år | Räknas direkt |
|---|---|---:|---:|---|
| NORDLJUS STREAM | Månadsabonnemang | 119 | 1 428 | Ja |
| FJÄLLKARTAN | Årsabonnemang | 499 | 499 | Ja |
| BOKVIK LJUDBOK | Höjning från 149 | 169 | 2 028 | Ja |
| MOLNHYLLAN LAGRING | Sänkning från 99 | 79 | 948 | Ja |
| TONARK MEDIA, serie 1 | Två avtal, samma leverantör | 109 | 1 308 | Ja |
| TONARK MEDIA, serie 2 | Två avtal, samma leverantör | 59 | 708 | Ja |
| GYMHUSET | Upphörde i maj 2026 | 299 | 3 588 | Nej, kan vara avslutad |
| PAYPAL PIXELVERKET | Betalningsförmedlare | 89 | 1 068 | Nej, ska bekräftas |
| KLARNA GLASHYTTAN | Betalningsförmedlare | 45 | 540 | Nej, ska bekräftas |
| **Summa som räknas** | | | **6 919** | |

Ska **inte** finnas i listan: Kopparboden, Vinterverkstan och Lyktan (engångsköp), överföringen till sparkonto och lönen. Två rader är exakta dubbletter och räknas en gång.

| Nr | Ändra status i den övre listan | Förväntat per år | iPad | iPhone |
|---:|---|---:|---|---|
| 8 | PIXELVERKET → Bekräftat abonnemang | 7 987 kr | | |
| 9 | PIXELVERKET → Appens bedömning | 6 919 kr | | |
| 10 | BOKVIK → Avslutat | 4 891 kr | | |
| 11 | BOKVIK → Appens bedömning | 6 919 kr | | |
| 12 | TONARK 59 kr → Dölj betalningen | 6 211 kr | | |
| 13 | Återställ den dolda posten | 6 919 kr | | |

Bankfilen har fasta datum till och med 2026-12-19. Den nedre översikten kan därför skriva "Äldre utdrag". Det är väntat och ändrar inte de övre summorna.

## Prov 3 · Mejl, helt simulerat

Gå till startsidan och hämta **Bankfil för mejlprovet**, som får dagens datum. Välj sedan Öppna mejlsimuleringen. Rubriken "SIMULERAD GMAIL" ska synas. Inget lösenord behövs. Skriv aldrig in något. Välj Grundlig sökning.

| Nr | Gör så här | Förväntat | iPad | iPhone |
|---:|---|---|---|---|
| 14 | + Gmail → Fortsätt → konto-a. Upprepa för konto-b, konto-c och konto-d | Fyra separata konton | | |
| 15 | Sök i alla konton | Fyra Spotify-kort, **5 220 kr/år**. Kortet från konto-d har osäker kostnad | | |
| 16 | Importera bankfilen för mejlprovet | Fortfarande 5 220 kr/år | | |
| 17 | Bekräfta på kortet från konto-d | **6 960 kr/år** | | |
| 18 | Markera avslutat på kortet med AVT-1001 | 5 220 kr/år | | |
| 19 | Återställ status på båda korten | 5 220 kr/år | | |
| 20 | Ladda om sidan och importera bankfilen **före** kontona. Upprepa 14–19 | Samma summor | | |
| 21 | Anslut även kontot reklam och sök | Netflix 119 kr och Storytel 99 kr är Aktiva. Viaplay ligger under Avbetalningar. Summan ökar till 7 836 kr/år | | |
| 22 | Anslut kontot avkortat och sök | "1 lästes bara delvis" | | |

Steg 21 förutsätter att steg 19 är gjort.

## Prov 4 · Prisändring på samma avtal

Hämta **Bankfil för prisändring** på startsidan. Den visar fyra betalningar på 145 kr och en senaste på 155 kr, med samma avtalsnummer som kvittot i konto-a. Ladda om mejlsimuleringen, välj Grundlig, anslut **bara konto-a** och sök.

Valen i steg 33–36 finns på kortet under Klassificera eller dela upp. Tryck Spara för sessionen efter varje ändring.

| Nr | Gör så här | Förväntat | iPad | iPhone |
|---:|---|---|---|---|
| 31 | Läs summan före bankfilen | 145 kr/mån, 1 740 kr/år | | |
| 32 | Importera bankfilen | **155 kr/mån, 1 860 kr/år**. Kortet säger "Räknas en gång · 155,00 kr per månad enligt senaste bankbetalningen" | | |
| 33 | Klassificering: Bekräfta att det är ett abonnemang. Konto enligt dig: konto-a | **Fortfarande 155 kr/mån, 1 860 kr/år** | | |
| 34 | Hör ihop med mejl: Samma som Spotify · AVT-1001 | 155 kr/mån. "Kopplingen är vald av dig" | | |
| 35 | Hör ihop med mejl: Separat abonnemang | 300 kr/mån, 3 600 kr/år. Bankserien får ett eget kort | | |
| 36 | Återställ bankserie på det kortet | 155 kr/mån, 1 860 kr/år | | |
| 37 | Markera avslutat på Spotify-kortet | Kostnaden försvinner ur summan | | |
| 38 | Återställ status | 155 kr/mån, 1 860 kr/år | | |
| 39 | Dölj kortet och visa det igen under Dolda | Kostnaden försvinner och kommer tillbaka | | |
| 40 | Ladda om, importera bankfilen **före** konto-a och upprepa 32–33 | Samma summor | | |

## Prov 5 · Kopiering

Öppna Uppsägningshjälp på ett Spotify-kort, välj Utkast och ersätt texten i rutan.

| Nr | Text i rutan och åtgärd | Förväntat | iPad | iPhone |
|---:|---|---|---|---|
| 23 | "Lösenord: Nu!2345". Tryck Kopiera | Inget kopieras. En maskerad text visas | | |
| 24 | Samma text. Markera allt → Kopiera i iOS-menyn, klistra in i Anteckningar | Den nya texten hamnar inte i Anteckningar | | |
| 25 | Samma text. Markera allt → Klipp ut | Texten står kvar i rutan | | |
| 26 | "Kundnummer: C-129. Jag har glömt mitt lösenord." Tryck Kopiera | Kopieras oförändrat | | |
| 27 | Samma text som i 23. Markera → Dela | Notera bara vad som händer. iOS styr detta, och appen kan inte garantera något stopp | | |

## Prov 6 · Lås och städning

| Nr | Gör så här | Förväntat | iPad | iPhone |
|---:|---|---|---|---|
| 28 | Öppna appen (inte simuleringen), importera bankfilen, skapa bankminne med en påhittad fras och spara serierna | Status upplåst | | |
| 29 | Stäng och öppna | Låst. Öppnas med frasen | | |
| 30 | Radera bankminnet, ta bort SF TEST och rensa testadressens webbplatsdata i Safari | Inget kvar | | |

Provet är godkänt när alla nummer utom 27 fungerar på båda enheterna. Nummer 31–40 är nya i r5. Lämna inte vidare till prov med riktig Gmail förrän Codex har verifierat r5 och du har godkänt det. De proven finns i [checklistan](ENHETSTEST-0.7.6.md).
