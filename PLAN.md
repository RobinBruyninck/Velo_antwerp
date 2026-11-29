# PLAN.md · **Velo Antwerpen**

Minor Visual Code · AP · Robin Bruyninckx · opdracht 2 (MONO-02)
Status: **fase 3, bouwen** (schermen, kaart en login staan; favorieten en check-ins volgen)

---

## 1. Concept

Een Velo-app voor Antwerpen die in één oogopslag toont waar een fiets klaarstaat of waar een plaats vrij is, in een eigen, opvallende stijl: **neon, zwart en wit, grote typografie en "pixel"-blokken**, gecombineerd met echte foto's van Antwerpen (vooral 's nachts) en een donkere kaart van de stad. Dat is een totaal andere look dan de rood-witte huisstijl van Velo.

De twist ten opzichte van de officiële app:
- **Pixelstation:** elk station wordt getoond als een raster van blokjes. Een gevuld blokje is een fiets, een leeg blokje een vrije plaats. Hoe vol een station is, zie je zonder cijfers te lezen.
- **Eén schakelaar "Fiets / Plaats"** bepaalt wat de hele app toont: sortering, kleuren en markers op de kaart.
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
| # | Scherm | Route | Inhoud | API / Supabase |
|---|---|---|---|---|
| 0 | **Onboarding** (first open) | `/onboarding` | 3 schermen met een Antwerpen-beeld en pixelovergang: wat de app doet, de schakelaar fiets/plaats, toestemming voor je locatie | — |
| 1 | **Login** | `/login` | e-mail, wachtwoord, Log in / Sign up, Continue with Google | Supabase Auth |
| 2 | **Dichtbij** | `/(tabs)/nearby` | kaart van Antwerpen bovenaan met pixelmarkers, daaronder een genummerde lijst (01, 02 …) van dichtstbijzijnde stations; schakelaar **Fiets / Plaats**; zoekveld (naam, straat, nummer); filter "minstens X" | API (stations), locatie |
| 3 | **Stationdetail** | `/station/[id]` | grote naam, nummer en adres, **pixelraster** (fietsen/plaatsen), grote cijfers, afstand, "laatst bijgewerkt", knop **Route** (opent Apple/Google Maps), ☆ favoriet, check-in-knoppen, alternatief als het leeg of vol is | API (cache), Supabase favourites + checkins |
| 2b | **Kaart** (start) | `/(tabs)/index` | donkere kaart van Antwerpen met alle stations als pixelmarkers (aantal erin; neon = 3+, wit = 1–2, outline = 0), je eigen gps-positie live met knop Mijn locatie, schakelaar Fiets / Plaats, tik op marker → kaartje met raster en knop naar detail | API (stations), locatie |
| 4 | **Favorieten** | `/(tabs)/favourites` | je vaste stations als grote kaarten met live aantallen | API + Supabase favourites |
| 5 | **Profiel** | `/(tabs)/profile` | voortgang (ritten, X/323 stations), instellingen (standaardmodus, naam), uitloggen | Supabase profiles + checkins |

Navigatie: een **tabbalk** onderaan (Kaart · Dichtbij · Favorieten · Profiel). De kaart is het startscherm en de back-gesture voor de detailpagina, zoals mensen dat gewoon zijn.

### User flow
```
App openen
  └─ eerste keer? ──ja──▶ Onboarding (3 schermen) ──▶ locatie toestaan?
  │                                                     ├─ ja  → sorteren op afstand
  │                                                     └─ nee → sorteren vanaf Groenplaats + zoeken
  ▼
Ingelogd? ──nee──▶ Login (e-mail of Google) ──▶ sessie bewaard
  ▼
Dichtbij: kaart + lijst, gesorteerd op afstand
  ├─ schakelaar Fiets / Plaats → sortering en kleuren wisselen
  ├─ zoeken / filteren
  └─ tik op station of marker
        ▼
     Stationdetail
        ├─ ☆ → favoriet opgeslagen (Supabase)
        ├─ Route → Apple/Google Maps
        ├─ "Ik nam hier een fiets" → check-in (voortgang)
        └─ leeg/vol → tik op het voorgestelde alternatief
  ▼
Favorieten-tab: vaste stations in één oogopslag
Profiel-tab: voortgang, instellingen, uitloggen → terug naar Login
```

## 7. States

| State | Wat de gebruiker ziet |
|---|---|
| **Loading** | pixelblokjes die zich vullen (skeleton in de vorm van de lijst), nooit een leeg wit scherm |
| **Empty** | geen zoekresultaat → "Niets gevonden voor '…'" + zoekterm wissen; geen favorieten → uitleg + knop naar de kaart; geen check-ins → "Nog geen ritten, tik op een station om te starten" |
| **Error: offline** | banner "Geen verbinding". De laatst bekende data blijft zichtbaar met "laatst bijgewerkt om 14:02", plus een knop Opnieuw |
| **Error: API down** | "Velo-data is even niet bereikbaar" + Opnieuw |
| **Error: 429 (te veel verzoeken)** | "Even rustig, probeer over een minuut opnieuw", met de cache zichtbaar |
| **Locatie geweigerd** | lijst gesorteerd vanaf het centrum (Groenplaats) + zoekveld, met een kleine knop "Locatie aanzetten" |
| **Station leeg / vol** | raster enkel in outline, het woord **LEEG** of **VOL** groot in beeld (niet enkel via kleur) en "Dichtstbij: … (200 m)" |
| **Station gesloten** (`status` ≠ OPN) | gedimd, label "Gesloten" |
| **First open** | onboarding (zie scherm 0) |
| **Niet ingelogd / sessie verlopen** | loginscherm |
| **Login mislukt** | duidelijke foutmelding onder het veld ("Fout wachtwoord", "Account bestaat al") |

## 8. Look

Inspiratie: de referentie "Arch Guide" (zie `moodboard/`): felle neonvlakken, blokkerige pixelovergangen tussen foto en kleur, enorme vette titels, kleine labels en genummerde items. Wij vertalen dat naar **Antwerpen**: echte foto's van hoge kwaliteit (Grote Markt, De Keyserlei, MAS, Havenhuis, Centraal Station, Kathedraal), vaak bij nacht, die in pixelblokken overgaan in neon, plus een donkere kaart van de stad.

- **Palet: enkel drie kleuren**

  | Rol | Kleur |
  |---|---|
  | Neon (accent, actieve staat, fietsen) | `#D4FF1E` |
  | Zwart (achtergrond, tekst op neon) | `#000000` |
  | Wit (tekst op zwart, vlakken) | `#FFFFFF` |

  Geen blauw, oranje of andere kleuren. Voor lijnen en uitgeschakelde elementen gebruiken we enkel wit of zwart met transparantie. **Fietsen tegenover plaatsen** onderscheiden we zo: fietsen = gevulde neonblokjes, plaatsen = lege blokjes met een witte outline.

  **Contrastregel:** op neon altijd **zwarte** tekst, nooit wit.
- **Toon van de teksten: niet "AI-achtig"**
  - Kort, direct en concreet, zoals een Antwerpenaar het zou zeggen: "7 fietsen", "Leeg. Probeer Meir, 200 m."
  - Geen marketingwoorden ("Ontdek", "naadloos", "jouw ultieme …", "Klaar om te …?"), geen emoji, geen uitroeptekens.
  - Cijfers eerst, woorden daarna. Foutmeldingen zeggen wat er misloopt en wat je kan doen: "Geen internet. We tonen de stand van 14:02."
- **Typeface:** **Inter Tight** (Google Font, via `@expo-google-fonts/inter-tight`): ExtraBold/Bold voor titels en grote cijfers, met strakke letterspatiëring; Regular/Medium voor body. Body minstens 16px; kleine labels (12–13px) alleen voor bijzaken zoals "Residential"-achtige tags.
- **Vormtaal:** pixelblokken (vierkanten op een raster van 8 pt), genummerde items (01, 02), outline-"pills" voor kenmerken, ruime marges.
- **Kaart (iPhone):** `react-native-maps` met Apple Maps (standaard in Expo Go op iOS), in **donkere modus** (`userInterfaceStyle="dark"`, `mapType="mutedStandard"`). Zo krijg je een bijna zwarte kaart van Antwerpen waarop de **neon pixelmarkers** (vierkant, met het aantal erin) eruit springen.
  - Een volledig eigen kaartstijl (`customMapStyle`) kan niet op iOS in Expo Go. Donker Apple Maps met eigen markers past wel goed bij zwart en neon. Dit testen we in fase 2 op je iPhone.
- **Mobiel:** knoppen minstens 44pt, de schakelaar en de belangrijkste knoppen onderaan binnen duimbereik, sterk contrast voor buiten, en het antwoord (dichtstbijzijnde station) meteen op het eerste scherm.
- **Foto's van Antwerpen:** echte foto's van hoge kwaliteit van Wikimedia Commons (CC BY / CC BY-SA), met fotograaf en licentie in de README en een creditsscherm in de app. Ze zijn bewerkt naar zwart-wit met een hoog contrast, zodat neon het enige kleuraccent blijft.
- **Testtoestel:** iPhone met Expo Go.

## 9. Techniek (kort)

- Expo (SDK zoals in Expo Go) + **Expo Router** + TypeScript.
- `@supabase/supabase-js` + AsyncStorage voor de sessie; `expo-web-browser` + `expo-auth-session` (`makeRedirectUri`) voor Google.
- `expo-location` (afstand met de haversineformule), `react-native-maps`, `expo-image`, `@expo-google-fonts/inter-tight`.
- Eén `StationsProvider` (Context): fetch, cache, verversen (max. 1×/min), offline-fallback.
- Kleine componenten: `StationCard`, `PixelGrid`, `ModeToggle`, `StationMarker`, `FavouriteButton`, `StateView` (loading/empty/error).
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

- **Must:**
- **Should:**
- **Could:**

## 12. Volgende stap

**Fase 2, opzet:** Expo-project in `Robin_Bruyninckx_MONO-02_Velo_App`, `git init`, PLAN.md en het moodboard als eerste commit, AGENTS.md, en de app draaien op de telefoon met Expo Go. Daarna fase 3: eerst de stationslijst en de detailpagina.
