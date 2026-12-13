# Smart Memory · reproducerbara mätningar

**Laboratorieunderlag.** Efter [villkorsgranskningen](GOOGLE-POLICY-0.7.5.md) är beständigt Gmail-minne avstängt. Alla mätningar över sessionsgränser gäller en separat försöksversion. Den vanliga appen kräver ny Gmail-genomgång efter stängning.

2026-12-13. Endast syntetiska data. Inga uppmätta Gmail-tider eller resultat från fysiska enheter.

## Transport och återbruk

Kör `SMART=1 node --expose-gc tools/bench.cjs` i projektroten. Node 24, ett konto, verklig kö och klassificering, virtuell klocka, simulerade svar på 200–1 300 ms, 300 ms för listor och historik. Första körningen har även 403/429 med återförsök. För övriga körningar antas stabil uppkoppling. Inloggning, profilhämtning, lokal CPU-tid, lagring och rendering ingår inte i transporttiden. Återöppning och omladdning modelleras med ny arbetare och kopierad analys. Halvvägs använder de första 50 procenten som sparade. Sista raden per grupp lägger till 50 nya meddelanden. Träffar avser alla positiva analysobjekt inklusive reklam, inte unika abonnemang.

| Antal | Läge | Simulerade sekunder | API-anrop | messages.get inkl. återförsök | Kvotenheter | Träffar |
|---:|---|---:|---:|---:|---:|---:|
|1000|första|640.72|1003|1000|60011|100|
|1000|upprepad|1.08|3|0|12|100|
|1000|omladdad|1.20|4|0|13|100|
|1000|återöppnad|1.20|4|0|13|100|
|1000|halvvägs|321.02|504|500|30013|100|
|1050|nya|33.67|55|50|3018|105|
|6000|första|3854.62|6015|6002|360181|600|
|6000|upprepad|3.90|13|0|62|600|
|6000|omladdad|4.20|14|0|63|600|
|6000|återöppnad|4.20|14|0|63|600|
|6000|halvvägs|1925.53|3014|3000|180063|600|
|6050|nya|36.14|65|50|3068|605|
|15000|första|9643.30|15038|15007|900571|1500|
|15000|upprepad|9.30|31|0|152|1500|
|15000|omladdad|9.60|32|0|153|1500|
|15000|återöppnad|9.60|32|0|153|1500|
|15000|halvvägs|4812.29|7532|7500|450153|1500|
|15050|nya|42.34|83|50|3158|1505|
|50000|första|32147.23|50125|50024|3001941|5000|
|50000|upprepad|30.63|101|0|502|5000|
|50000|omladdad|30.60|102|0|503|5000|
|50000|återöppnad|30.60|102|0|503|5000|
|50000|halvvägs|16040.58|25102|25000|1500503|5000|
|50050|nya|62.92|153|50|3508|5005|

Vid 6 000 oförändrade meddelanden undveks samtliga 6 000 innehållshämtningar. Med 50 nya behövdes 50 innehållshämtningar, 13 listsidor, historik och etiketter. Det ger 99,17 procent färre innehållshämtningar jämfört med en felfri genomgång av 6 050 mejl. Skillnaden mellan 3 854,62 och 36,14 sekunder är en modelljämförelse med olika antal meddelanden och fel. Verklig tidsbesparing hos Google är okänd. Föråldrad historik kan kräva full hämtning.

## Faktisk lokal lagring

Kör `SMART_TEST=1 python -B tests/test_mail.py` med Python Playwright, Chromium och WebKit installerade. Lokala körningar i Linux med två syntetiska ägare och negativa analyser. Krypterade delar om 500 rader. Mätning från färdig nyckel till sista databastransaktion, sedan läsning inklusive nyckelhärledning och dekryptering. En observation per storlek från en körning. Storleken är serialiserad krypterad kopia. Kolumnen för minne är en ögonblicksbild av hela JS-heapen i Chromium efter upplåsning. WebKit exponerade inget motsvarande värde.

| Rader | Byte | Chromium skriv ms | Chromium läs ms | WebKit skriv ms | WebKit läs ms | JS-heap MB |
|---:|---:|---:|---:|---:|---:|---:|
|1 000|40 620|5|85|4|100|7,9|
|6 000|241 900|23|101|48|153|9,8|
|15 000|604 204|51|131|105|274|23,7|
|50 000|2 013 164|219|305|761|365|28,1|

Detta är ett lätt lagringsfall. Längre kontoidentifierare, täta positiva resultat, avtalsuppgifter, fler små transaktioner, växande synlighetslistor och bankserier kräver mer utrymme. Upplåsning, kompaktering och export kan förbruka flera gånger filstorleken. Belastning från samtidiga webbläsartester och skillnader mellan körningar gör tiderna olämpliga som gränsvärden.

## Stängd flik med 6 000 sparade och 50 nya

tests/smart_browser.py skrev 6 000 syntetiska negativa analyser med ofullständig sökposition till krypterad IndexedDB. Fliken stängdes och en ny öppnades i samma profil. Efter upplåsning och simulerad återanslutning avvisade testtransporten alla försök att hämta gamla mejlkroppar. Både Chromium och WebKit slutförde urvalet, återanvände 6 000 analyser och sparade totalt 6 050. Webbläsarprocess och operativsystem startades inte om.
