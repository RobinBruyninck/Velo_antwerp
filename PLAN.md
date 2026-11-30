# PLAN.md · **Velo Antwerpen**

Minor Visual Code · AP · Robin Bruyninckx · opdracht 2 (MONO-02)
Status: **fase 3, bouwen**. Kaart met zwevende kaartjes en een tabbalk, navigatie in de app (Mapbox), login (e-mail + Google), favorieten, ritten en check-ins staan. Onboarding staat.

---

## 1. Concept

Een Velo-app voor Antwerpen die in één oogopslag toont waar een fiets klaarstaat of waar een plaats vrij is, in een eigen, opvallende stijl: **neon, zwart en wit, grote typografie en "pixel"-blokken**, gecombineerd met echte foto's van Antwerpen (vooral 's nachts) en een donkere kaart van de stad. Dat is een totaal andere look dan de rood-witte huisstijl van Velo.

De twist ten opzichte van de officiële app:
- **Pixelstation:** elk station wordt getoond als een raster van blokjes. Een gevuld blokje is een fiets, een leeg blokje een vrije plaats. Hoe vol een station is, zie je zonder cijfers te lezen.
- **Geen schakelaar:** elk station is een bolletje dat toont hoe vol het is (leeg, fietsen en plaatsen, vol). Lijst en detail tonen altijd beide cijfers.
- **Bij een leeg of vol station** stelt de app meteen het dichtstbijzijnde alternatief voor.

Eerst bouwen we een **sterke, volwaardige basis**. De extra, leuke functies staan onder [Later](#10-later-extras-na-de-basis).

## 2. Wie & wanneer

- **Wie:** iedereen met een Velo-abonnement. De hoofdgebruiker waarvoor we ontwerpen is iemand met een jaarabonnement die bijna dagelijks vaste ritten fietst (thuis ↔ werk/campus/station).
- **Wanneer & waar:** op straat, onderweg naar een station, gehaast, telefoon in één hand, vaak buiten in fel licht of in de regen.
- **Wat stoort nu:** je weet pas bij aankomst of er nog een fiets staat of een plaats vrij is. Bestaande apps tonen veel informatie, maar niet snel het antwoord.

## 3. Kerntaak

> **In tien seconden zien waar in de buurt een fiets klaarstaat of een plaats vrij is.**

Al de rest (favorieten, voortgang, instellingen) ondersteunt die taak.

## 4. API

- **Bron:** [citybik.es v2](https://api.citybik.es/v2/) · `GET https://api.citybik.es/v2/networks/velo-antwerpen`
- Geen key nodig, https, CORS open. Getest op 29/11/2026: status 200 en **323 stations**.

**Velden die we gebruiken** (per station):

| Veld | Voorbeeld | Gebruikt voor |
|---|---|---|
| `id` | `00be2a1d4c88…` | route `/station/[id]`, favorieten in Supabase |
| `name` | `"316 - D.E. Van Damme"` | titel (opgeschoond, zie hieronder) |
| `latitude`, `longitude` | `51.18174, 4.35805` | kaart, afstand, sortering |
| `free_bikes` | `9` | fietsen beschikbaar |
| `empty_slots` | `27` | vrije plaatsen |
| `extra.uid` | `316` | stationsnummer (zoeken, label "N° 316") |
| `extra.address` | `"Dokter Emiel Van Dammestraat"` | adres, zoeken |
| `extra.status` | `"OPN"` | open/gesloten-state |
| `timestamp` | `"2026-11-29T13:22:31.623815+00:00Z"` | "laatst bijgewerkt" |

Capaciteit per station = `free_bikes + empty_slots`, tussen 11 en 36 plaatsen. Dat is de grootte van het pixelraster.

**Aandachtspunten uit de API-check:**
1. **Ratelimiet: 300 verzoeken per uur** (`x-ratelimit-limit-hour: 300`).
   - We halen het netwerk **één keer** op en bewaren het in gedeelde state (React Context).
   - De detailpagina leest uit die cache. Er bestaat geen endpoint per station: `/station/[id]` zoekt het id op in de lijst en fetcht enkel als de cache leeg is.
   - Automatisch verversen gebeurt hoogstens **1× per minuut** terwijl de app open is, plus pull-to-refresh (met een minimale tussentijd).
   - Opgelet tijdens het ontwikkelen: veel Fast Refresh-reloads verbruiken ook verzoeken.
2. **Foutieve tijdstempel:** `+00:00Z` bevat zowel een offset als een `Z`. We knippen de `Z` eraf voor we `new Date()` gebruiken, anders krijg je Invalid Date.
3. **Rommelige namen:** de prefixen zijn niet consistent (`"316 - "` en `"077- "`). We tonen een opgeschoonde naam ("D.E. Van Damme") en het nummer apart.
4. `?fields=` maakt de download nauwelijks kleiner (±83 KB in beide gevallen), dus daar rekenen we niet op.
5. Er is geen onderscheid tussen e-bikes en gewone fietsen, en geen historiek. Een drukte-voorspelling kan dus pas als we zelf data bijhouden (zie Later).

## 5. Supabase (login + eigen data)

- **Login:** e-mail + wachtwoord, en **Continue with Google** (OAuth-webclient in Google Cloud → Supabase → app via deep link). Staat de Google-app niet in productie, dan voegen we `wim.van.aerschot@gmail.com` toe als tester.
- **Keys** staan alleen in `.env.local` (`EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_KEY` = publishable key). De secret key en de Google client secret komen nooit in de app of in git.
- **Elke tabel heeft RLS aan:** elke gebruiker ziet en wijzigt enkel zijn eigen rijen (`user_id = auth.uid()`).

| Tabel | Kolommen | Doel |
|---|---|---|
| `profiles` | `id` (= auth.uid), `display_name`, `default_mode` ('bike' \| 'slot'), `onboarding_done`, `created_at` | instellingen |
| `favourites` | `id`, `user_id` (default `auth.uid()`), `station_id`, `created_at`, unique(`user_id`, `station_id`) | favorieten ☆/★ |
| `checkins` | `id`, `user_id` (default `auth.uid()`), `station_id`, `kind` ('pickup' \| 'dropoff'), `created_at` | **voortgang** |

**Voortgang (basisversie):** de API weet niet wie fietst, dus de gebruiker tikt op de detailpagina zelf op **"Ik nam hier een fiets"** of **"Ik zette hier mijn fiets"**. Het profiel toont dan:
- het aantal ritten,
- hoeveel stations bezocht zijn, als "**X / 323 stations**" met een pixelbalk,
- het meest gebruikte station.

## 6. Schermen & user flow

### Schermen (Expo Router)

**Herontwerp (29/11/2026):** map-first, zoals de beste mobiliteitsapps. Eén startscherm met de kaart en een sleepbare sheet in plaats van een tabbalk. Minder schermen, minder tikken.

**Herontwerp 2 (30/11/2026):** het sleeppaneel was te druk en nam te veel kaart weg naast de tabbalk. Nu: geen sleeppaneel meer, maar één zwevend kaartje boven de tabbalk. Zoeken opent een wit scherm met adressen, opgeslagen stations en "In de buurt". De uitleg van de bolletjes staat in de Help-tab.

| # | Scherm | Route | Inhoud | API / Supabase |
|---|---|---|---|---|
| 0 | **Onboarding** (eerste keer openen) | `/onboarding` | 3 swipebare schermen met een foto van Antwerpen: wat de app doet, wat de bolletjes betekenen, je locatie (**Locatie toestaan** / Niet nu). Pas dan vraagt iOS om toestemming. Overslaan springt naar het locatiescherm. Onthouden op de telefoon (AsyncStorage), opnieuw te bekijken via Meer | — |
| 1 | **Login** | `/login` | zwart-witfoto van de kathedraal met pixelrand, e-mail + wachtwoord, Log in / Account maken, Doorgaan met Google | Supabase Auth |
| 2 | **Kaart** (tab, start) | `/` | lichte, ontkleurde kaart met alle stations als bolletjes; zwevende zoekbalk bovenaan; daaronder rit-balk, meldingen en knop Mijn locatie; één zwevend kaartje boven de tabbalk | API |
| 2a | ↳ Kaartje: in de buurt | (in `/`) | swipebare kaartjes met de 8 dichtstbijzijnde stations (met fietsen, of tijdens een rit met vrije plaatsen); het eerste is de beste keuze (neon label); swipen zet het station in neon op de kaart, tikken opent het | API (cache) |
| 2b | ↳ Kaartje: station | (in `/`) | naam, nummer en status, twee cijfers (fietsen, vrije plaatsen), alternatief als het leeg of vol is, **Fiets nemen** (of **Fiets zetten**) en een routeknop naast elkaar, bewaren, sluiten | API (cache), favourites + checkins |
| 2d | ↳ Kaartje: bestemming | (in `/`) | adres zoeken in de zoekbalk → reis in 3 stappen die je rit volgen: **1. neem een fiets** in het dichtstbijzijnde station met fietsen (Toon station → Fiets nemen), **2. fiets** naar het aanbevolen station bij je bestemming (min. 2 vrije plaatsen, met navigatie), **3. wandel** naar je bestemming (enkel de tijd, geen wandelnavigatie). Huidige stap in neon, andere stations bij je bestemming | Mapbox Geocoding + Directions + API (cache) |
| 2e | ↳ Rit bezig | (in `/` en `/ride`) | na **Fiets nemen**: neon balk "Rit bezig · 12:34" onder de zoekbalk, de kaartjes tonen stations met vrije plaatsen, de Rit-tab toont timer, vertrekstation en **Fiets zetten**; na **Fiets zetten**: "Rit klaar · 14 min, van A naar B". Met de neon deelknop maak je er een ritkaart van (zwart, foto van Antwerpen, minuten groot, van → naar, afstand, neon Velo-balk) die je als afbeelding deelt via het iOS-deelmenu (`react-native-view-shot` + `expo-sharing`). De rit blijft bewaard als de app sluit (AsyncStorage) | checkins + API (cache) |
| 2c | ↳ Kaartje: routevoorbeeld | (in `/`) | echte fietsroute op de kaart, minuten, afstand, aankomstuur, live aantal op het station, **Start**, en ook meteen **Fiets nemen** (of **Fiets zetten**) als je al aan het station staat; tijdens het navigeren staat die knop er ook, de navigatie stopt dan. Geen wandelroutes: het is een fietsapp | Mapbox Directions |
| 2d | ↳ Navigatie | (in `/`) | instructiebalk bovenaan (pijl, afstand tot de afslag, instructie), kaart volgt je, kaartje met resterende tijd en afstand, live aantal op het station, waarschuwing als het intussen leeg of vol is, Stop | Mapbox + gps |
| 2e | ↳ Aangekomen | (in `/`) | "Je bent er", live aantallen, check-in met één tik | API + checkins |
| 3 | **Profiel** (tab) | `/profile` | 4 tegels (ritten in neon, fietstijd, afstand, stations), grafiek "Laatste 7 dagen" (neon kaart, zwarte balken), records (langste en gemiddelde rit, dagen op rij, wanneer je meestal fietst, CO₂ tegenover de auto), stations bezocht met blokjesbalk en meest gebruikt, opgeslagen, je naam. Ritten = elke Fiets nemen gekoppeld aan de volgende Fiets zetten (`src/lib/ride-stats.ts`), afstand in vogelvlucht | profiles + checkins + favourites |
| 3b | **Rit** (tab) | `/ride` | lopende rit met timer en Fiets zetten, of Fiets nemen; stations dichtbij (tik = toon op kaart); samenvatting na de rit | checkins + API (cache) |
| 3c | **Help** (tab) | `/help` | zes tegels met een groot icoon (defecte fiets, station kapot, nemen en terugzetten, kaart verloren, de app, abonnement); tik er een aan voor korte tips: één icoon, één zin. Bellen alleen waar het nodig is (zwarte icoonrij), abonnement opent Pas kopen. Onderaan compact: bellen, mailen, website | — |
| 3d | **Meer** (tab) | `/more` | account, credits en bronnen, Velo Antwerpen, over de app, uitloggen | — |
| 4b | **Pas kopen** (vanuit Rit en Meer) | `/passes` | Dagpas € 5 (24 uur), Weekpas € 12 (7 dagen), Jaarkaart € 58 (1 jaar), prijs per dag, betalen (fictief, niets wordt betaald), geldige pas in neon met einddatum. Met een geldige pas zijn kortere of even lange passen uitgegrijsd ("Gedekt door je jaarkaart"), je huidige pas staat in neon met een vinkje, en langere passen zijn een upgrade. Met een jaarkaart is er niets te kopen. Bewaard op de telefoon (AsyncStorage) | — |
| 4 | **Credits** (vanuit Meer) | `/credits` | bron van de data, fotografen en licenties, letter | — |

**Kaartjes:** `FloatingCard` (wit, 20 pt hoeken, één schaduw, komt van onder in beeld) en `StationCarousel` (horizontaal swipen, één station per kaartje).

**Tabbalk onderaan (native iOS, `NativeTabs`):** Kaart · Rit · Profiel · Help · Meer. Tijdens het navigeren verdwijnt de tabbalk. Het Rit-icoon is gevuld zolang een rit bezig is.

**Navigatie in de app (geen Apple Maps meer):** route via de Mapbox Directions API (alleen met de fiets, echte straten, instructies in het Nederlands). Tijdens het navigeren volgt de app je gps elke 3 m; wijk je twee keer na elkaar meer dan 35 m af, dan wordt de route opnieuw berekend; binnen 30 m van het station ben je aangekomen. De kaart draait mee: met de gps-koers als je fietst (sneller dan 7 km/u), met het kompas als je stilstaat of wandelt. Het afgelegde stuk is grijs, op de route staan witte pijlen, en de camera kijkt 40 m vooruit. Bij de start of naast de route toont de balk bovenaan een neon pijl die naar de route wijst ("Rechtdoor", "Draai naar rechts", "Draai je om"); onderweg de volgende afslag en wat daarna komt. **Voor de fiets:** gesproken aanwijzingen in het Nederlands (Mapbox voice instructions via `expo-speech`, stem aan/uit in het navigatiekaartje), een dubbele trilling 40 m voor elke afslag, "Nu" vlak bij de afslag, het scherm blijft aan (`expo-keep-awake`), de camera hangt laag (160–300 m hoogte, 55° gekanteld, Apple Maps gebruikt `altitude` en niet `zoom`) en kijkt verder vooruit naarmate je sneller fietst, de volgende afslag staat als neon punt op de route, de aankomsttijd rekent met je echte snelheid, je snelheid in km/u, en vage gps-punten (meer dan 30 m onnauwkeurig) tellen niet als afwijken.

Navigatie: geen tabbalk. Alles start op de kaart; profiel en credits openen als gewone schermen met de back-gesture.

### User flow
```
App openen
  ▼
Ingelogd? ──nee──▶ Login (e-mail of Google) ──▶ sessie bewaard
  ▼
Kaart: zwevend kaartje met de beste keuze dichtbij staat meteen in beeld
  ├─ kaartje opzij swipen → volgend station dichtbij (neon op de kaart)
  ├─ zoekbalk → wit zoekscherm: adressen, opgeslagen, in de buurt
  └─ tik op een bolletje of kaartje
     Kaartje: station
        ├─ Fiets erheen → Start → navigatie → Je bent er → check-in
        ├─ Bewaren → opgeslagen (Supabase)
        ├─ Fiets nemen → rit bezig (timer) → Fiets zetten → rit klaar
        └─ leeg/vol → tik op het alternatief
  ▼
Tabbalk → Kaart · Rit · Profiel · Help · Meer (uitloggen staat onder Meer)
```

## 7. States

| State | Wat de gebruiker ziet |
|---|---|
| **Loading** | skeleton in de vorm van de lijst die zacht pulseert, nooit een leeg scherm |
| **Empty** | geen zoekresultaat → "Niets gevonden voor '…'" + zoekterm wissen; geen favorieten → uitleg + knop naar de kaart; geen check-ins → "Nog geen ritten, tik op een station om te starten" |
| **Error: offline** | banner "Geen verbinding". De laatst bekende data blijft zichtbaar met "laatst bijgewerkt om 14:02", plus een knop Opnieuw |
| **Error: API down** | "Velo-data is even niet bereikbaar" + Opnieuw |
| **Error: 429 (te veel verzoeken)** | "Even rustig, probeer over een minuut opnieuw", met de cache zichtbaar |
| **Locatie geweigerd** | lijst gesorteerd vanaf het centrum (Groenplaats) + zoekveld, met een kleine knop "Locatie aanzetten" |
| **Station leeg / vol** | zwart blok "Leeg. Dichtstbij met fietsen" met het alternatief, aantal en afstand (niet enkel via kleur); Route wordt secundair |
| **Station gesloten** (`status` ≠ OPN) | gedimd, label "Gesloten" |
| **First open** | onboarding (zie scherm 0) |
| **Niet ingelogd / sessie verlopen** | loginscherm |
| **Login mislukt** | duidelijke foutmelding onder het veld ("Fout wachtwoord", "Account bestaat al") |

## 8. Look

**Richting na het herontwerp:** rustig, functioneel en map-first, zoals een premium mobiliteitsapp. Zwart en wit dragen alles; neon is het enige accent. Van het moodboard ("Arch Guide") houden we de pixelblokken (capaciteitsbalk, voortgang, kaartpunten) en de zwart-witfoto van Antwerpen met pixelrand op het loginscherm.

- **Palet: enkel drie kleuren**

  | Rol | Kleur |
  |---|---|
  | Zwart (tekst, primaire knop, bolletjes) | `#000000` |
  | Wit (achtergrond, sheet, zwevende elementen) | `#FFFFFF` |
  | Neon (enige accent: hoofdknoppen, het cijfer dat telt, geselecteerd station, beste keuze, jouw positie, rit bezig, accenten bij titels) | `#D4FF1E` |

  Grijs = zwart met transparantie. Geen andere kleuren. Enige uitzondering: het officiële Google-logo ("G" in Google-kleuren) op de knop "Doorgaan met Google", zoals de huisstijlregels van Google vragen.

  **Contrastregel:** neon enkel als gevuld vlak met **zwarte** inhoud. Nooit neon tekst, iconen of dunne lijnen op wit (te weinig contrast).
- **Kaart, lijst en legende gebruiken hetzelfde bolletje (`StatusDot`):** het bolletje vult zich met fietsen. Open ring = leeg (geen fietsen), half zwart = fietsen en plaatsen, volledig zwart = vol (geen plaatsen), vaag = gesloten, neon = geselecteerd. Geen cijfers op de kaart; ver uitgezoomd zijn de bolletjes kleiner.
- **Typeface:** de systeemletter van iOS (SF Pro) met de tekststijlen uit de Apple HIG (Large Title 34, Title 28/22/20, Headline 17, Body 17, Callout 16, Footnote 13). Cijfers met tabulaire cijfers. Iconen: SF Symbols.
- **Toon van de teksten: niet "AI-achtig"**
  - Kort, direct en concreet, zoals een Antwerpenaar het zou zeggen: "7 fietsen", "Leeg. Probeer Meir, 200 m."
  - Geen marketingwoorden ("Ontdek", "naadloos", "jouw ultieme …", "Klaar om te …?"), geen emoji, geen uitroeptekens.
  - Cijfers eerst, woorden daarna. Foutmeldingen zeggen wat er misloopt en wat je kan doen: "Geen internet. We tonen de stand van 14:02."
- **Vormtaal:** strakke hoeken (6–10 pt, de sheet 18 pt), één schaduw voor alles wat boven de kaart zweeft, geen verlopen of decoratieve kaarten. Ritme op een raster van 4 pt.
- **Kaart (iPhone):** `react-native-maps` met Apple Maps in **lichte, ontkleurde stijl** (`mapType="mutedStandard"`), zonder POI's en gebouwen, zodat de zwarte markers het beeld dragen. Eigen positie: zwarte stip met witte rand.
- **Beweging en haptics:** veeranimatie voor de sheet, korte tik bij selecteren, zachte bump bij het vastklikken van de sheet, succes-trilling bij opslaan. Respecteert "Beperk beweging".
- **Mobiel:** knoppen minstens 44pt, de belangrijkste knoppen onderaan binnen duimbereik, sterk contrast voor buiten, en het antwoord (dichtstbijzijnde station) meteen op het eerste scherm.
- **Foto's van Antwerpen:** echte foto's van hoge kwaliteit van Wikimedia Commons (CC BY / CC BY-SA), met fotograaf en licentie in de README en een creditsscherm in de app. Ze zijn bewerkt naar zwart-wit met een hoog contrast, zodat neon het enige kleuraccent blijft.
- **Testtoestel:** iPhone met Expo Go.

## 9. Techniek (kort)

- Expo (SDK zoals in Expo Go) + **Expo Router** + TypeScript.
- `@supabase/supabase-js` + AsyncStorage voor de sessie; `expo-web-browser` + `expo-auth-session` (`makeRedirectUri`) voor Google.
- `expo-location` (afstand met de haversineformule), `react-native-maps`, `expo-image`, `@expo-google-fonts/inter-tight`.
- Eén `StationsProvider` (Context): fetch, cache, verversen (max. 1×/min), offline-fallback.
- Design system in `src/constants/theme.ts` (kleuren, typeschaal, radius, elevation) en herbruikbare componenten: `FloatingCard`, `StationCarousel`, `StationMap` (+ webversie), `StatusDot`, `StationListItem`, `StationDetail`, `Button`, `IconButton`, `StatusBanner`.
- reanimated voor de in- en uitgaande kaartjes, `expo-router/unstable-native-tabs` voor de tabbalk, `react-native-svg` voor het Google-logo, `expo-haptics` voor trillingen, `react-native-maps` Polyline voor de route (allemaal in Expo Go).
- Mapbox Geocoding API (v6) voor adressen (`src/lib/geocoding.ts`, max. 1 verzoek per typpauze van 350 ms, beperkt tot Antwerpen), stationskeuze bij een bestemming in `stationsForDestination` (`src/lib/stations.ts`).
- Mapbox Directions API voor routes (`src/lib/directions.ts`), routevoortgang en afwijking in `src/lib/route-progress.ts`, toestandsmachine in `NavigationProvider` (idle → preview → active → arrived).
- Niet gebruikt: `@rnmapbox/maps` (vraagt een development build, werkt niet in Expo Go).
- Git: een nieuwe repo met een commit na elke werkende stap (bv. "Add station detail screen"). Privé repo met `wimva` als collaborator.

## 10. Later (extra's na de basis)

1. Ritlogboek en statistieken (km, CO₂, meest gebruikte stations)
2. Badges en uitdagingen ("10 stations bezocht", "elke dag deze week")
3. Stations verzamelen: een kaart die zich vult met bezochte stations
4. Slimme vaste rit thuis → werk (fiets aan vertrek ✓, plaats aan aankomst ✓)
5. Drukte-indicator op basis van eigen historiek ("om 8u meestal leeg")
6. Lichte modus (wit als achtergrond)

## 11. Review feedback

*(wordt ingevuld na de design review: must / should / could)*

- **Must:** duidelijk maken of een station fietsen heeft, leeg is of vol zit.
  - Eerste poging (schakelaar Fiets nemen / Fiets terugzetten met uitleg) was te ingewikkeld; cijfers op de kaart waren verwarrend, zeker uitgezoomd.
  - Nu: geen schakelaar meer. Elk station is een bolletje (open = leeg, half = fietsen en plaatsen, zwart = vol), met een legende bovenaan het paneel.
  - Lijst en detail tonen altijd beide cijfers: "7 fietsen · 5 vrije plaatsen".
  - Eén knop per station: "Fiets nemen", tijdens een rit "Fiets zetten". Geen wandelroutes meer, alleen fietsroutes.
- **Must (leerkracht):** meer neon in de menu's en details, nu is het te veel zwart-wit.
  - Hoofdknoppen (Fiets nemen, Fiets zetten, Start, Fiets erheen, Inloggen) zijn neon met zwarte tekst.
  - Het cijfer dat telt is neon: fietsen als je er een zoekt, vrije plaatsen tijdens een rit (stationskaartje, swipe-kaartjes, aankomst).
  - Neon streep boven de titel van elke tab, neon streepje voor sectietitels, neon icoonvlakjes in Meer, neon voortgangsblokjes, neon bewaarknop als een station opgeslagen is.
  - Regel blijft: neon altijd als gevuld vlak met zwarte inhoud, nooit neon tekst op wit.
- **Should:**
- **Could:**

## 12. Volgende stap

1. Herontwerp 2 testen op de iPhone (kaartjes swipen, station openen, zoeken, tabbalk) en bijsturen.
2. Onboarding testen op de iPhone (Meer → Intro opnieuw bekijken).
3. Google-login afwerken: test users (wacht op antwoord leerkracht).
4. Navigatie buiten testen met een Mapbox-token: met de fiets, afwijken, aankomen, en een bestemming (fiets nemen → fietsen → fiets zetten).
