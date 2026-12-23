# Smart Memory 0.7.5

## Aktuell funktion efter [Google-granskningen](GOOGLE-POLICY-0.7.5.md)

1. Standardläget är enbart session. Gmail-analys, historikmarkör och mejlrelaterade val kan återanvändas tills sessionen rensas eller stängs. Därefter krävs ny sökning. Kontokopplingar sparas aldrig. Inga token lagras på disk.
2. För bankserier kan du aktivera Smart Memory med en separat unik lösenfras, minst 12 tecken. Kryssa dessutom för lagring av härledda bankserier. Då sparas normaliserad seriebeteckning, täckning, belopp, datum och egna manuella namn och klassificeringar för återkommande bankserier. Undvik att skriva kunduppgifter i namnfältet. Inga kompletta kontoutdrag sparas. Matchning mot e-post sker på nytt i sessionen.
3. Kontrollera senaste sparning. Låsning efter 5, 15 eller 60 minuters inaktivitet avslutar också e-postsessioner. Lås upp bankminnet före ny import eller inloggning. Förlorad lösenfras kan inte återställas.
4. Spara krypterad bankkopia i Filer på en plats du kontrollerar. Molnsynk styrs av dig. Import kräver ett tomt lokalt minne, originalfrasen och en komplett SF-BANK-1-fil på högst 16 MiB (sänkt i 0.7.6). Radera hela analysminnet tömmer objektlagret efter bekräftelse. Radera egna filer separat. Gamla minnen från utkastet kan raderas men är blockerade för upplåsning och import.

## Lagringsmodell

memory.js använder IndexedDB-version 2, schema 1, SF-BANK-1, regelversion 1 och position 1. Ett slumpmässigt salt på 128 bitar och PBKDF2-HMAC-SHA256 med 600 000 iterationer ger en icke exporterbar AES-256-GCM-nyckel. Varje kryptering får en ny slumpmässig 96-bitars IV och 128-bitars tagg. Format och slumpmässig identitet binds som autentiserad tilläggsdata. Salt, format, slumpidentifierare, IV och storlek är synliga. En svag lösenfras kan gissas offline.

Bankuppgifterna finns i ett krypterat manifest. Tillåtna fält kontrolleras vid skrivning och upplåsning. Meddelanderader, e-postval och konton spärras. Revisionen jämförs inuti transaktionen. En inaktuell flik stoppas vid konflikt och radering meddelas till andra flikar. Lås och ladda om vid fel. Sista osparade ändringen kan behöva göras om.

Laboratorieformatet SF-LAB-1 provas endast i isolerad testkopia med simulerad Gmail. Se [mätningarna](PRESTANDA-0.7.5.md). Ingen webbadress, fil eller användarinställning kan aktivera det i den vanliga appen.

## Säkerhetsgränser inför publicering

- Gmail-minne och export förblir blockerade tills frågorna om lagring, export och verifiering i [Google-granskningen](GOOGLE-POLICY-0.7.5.md) är lösta.

- [WebKits lagringspolicy](https://webkit.org/blog/14403/updates-to-storage-policy/) beskriver kvoter och villkorad beständighet. Appen begär persist där det stöds. Privat läge, rensning, platsbrist och byte mellan Safari och hemskärmsappen kan ge tom eller separat lagring. Ingen garanti om beständighet eller bakgrundskörning. Vid systempaus kan även låset fördröjas tills appen blir aktiv.
- Kryptering skyddar vilande data. Skadlig kod på samma origin kan läsa upplåsta data eller fånga lösenfrasen. Använd en betrodd isolerad origin. JavaScript kan inte garantera fysisk överskrivning av RAM, urklipp, disk eller säkerhetskopior. Export och upplåsning kräver plats för hela kopian i minnet. Ingen extern AI, kostnadstjänst eller ny behörighet tillkommer.
