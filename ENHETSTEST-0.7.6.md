# Checklista för iPad och iPhone · 0.7.6

Gör först [de syntetiska proven för r5](ENHETSTEST-R5-GUIDE.md). Dela aldrig skärmbilder med mejl, konton eller belopp. Rapportera bara "fungerar" eller "fungerar inte" och antal. Kräver att en testversion finns på en HTTPS-adress.

| Nr | Prov | Förväntat | iPad | iPhone |
|---:|---|---|---|---|
| 1 | Öppna i Safari, läs Diagnostik | 0.7.6 överallt | | |
| 2 | Installera på hemskärmen och öppna | Samma version | | |
| 3 | Uppdatera från 0.7.4 | Ny version utan blandade filer | | |
| 4 | Flygplansläge, öppna appen | Bankdelen fungerar | | |
| 5 | Testa med exempeldata | 419 kr per månad | | |
| 6 | Importera Handelsbanken | Samma serier som i 0.7.4 eller fler | | |
| 7 | Anslut två Gmail-konton | Två separata rader | | |
| 8 | Balanserad, 90 dagar | "Komplett för valt läge" | | |
| 9 | Jämför med Grundlig, 90 dagar | Notera om något avtal bara hittas i Grundlig | | |
| 10 | Lås skärmen under sökning, öppna igen | Fortsätter eller kan återupptas | | |
| 11 | Stäng av nätet i 20 s | Nytt försök sker automatiskt | | |
| 12 | Vänta 45 min, välj Förläng åtkomsten | Sökningen fortsätter, samma konto | | |
| 13 | Återkalla Google-åtkomst | Kontot försvinner. Notera om status är bekräftad eller okänd | | |
| 14 | Kontrollera myaccount.google.com/connections | SubFinder finns inte kvar | | |
| 15 | Skapa bankminne, stäng och öppna appen | Låst, öppnas med frasen | | |
| 16 | Vänta 5 min utan att röra appen | Minnet låses | | |
| 17 | Exportera kopia till Filer, radera, importera | Samma serier | | |
| 18 | Kör säkerhetsdiagnostik | Inget är Underkänt. "Kunde inte verifieras" för arbetarens nätspärr är väntat | | |
| 19 | Rensa allt och radera bankminnet | Inget kvar | | |

Punkt 9 och 13 är viktigast, eftersom de inte kan verifieras i simulering.

Tillägg efter korrigeringen:

| Nr | Prov | Förväntat | iPad | iPhone |
|---:|---|---|---|---|
| 20 | Sök i två flikar samtidigt | Den andra visar att den väntar och fortsätter när den första är klar | | |
| 21 | Spara ett namn för sessionen, lås och öppna minnet | Namnet är borta | | |
| 22 | Spara ett namn i bankminnet, lås och öppna | Namnet finns kvar | | |
| 23 | Skriv "Lösenord: EXEMPEL" i ett utkast och kopiera, både med knappen och genom att markera texten | Kopieringen stoppas och en maskerad text visas | | |
