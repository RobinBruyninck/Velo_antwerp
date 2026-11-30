# Velo Antwerpen

Een Velo-app voor Antwerpen: zie meteen waar een fiets klaarstaat of een plaats vrij is.
Minor Visual Code · AP · Robin Bruyninckx · opdracht MONO-02.

- Plan, schermen en states: [PLAN.md](PLAN.md)
- Moodboard: [moodboard/moodboard.html](moodboard/moodboard.html)
- Live data: [citybik.es](https://api.citybik.es/v2/networks/velo-antwerpen) (Velo Antwerpen, geen key)

## Starten

```bash
npm install
npx expo start            # thuis, telefoon op dezelfde wifi
npx expo start --tunnel   # op de campus
```

Scan de QR-code met de Camera-app van je iPhone en open de app in Expo Go.

## Credits

Foto's van Wikimedia Commons, bewerkt naar zwart-wit: zie [moodboard/fotos/CREDITS.md](moodboard/fotos/CREDITS.md).
Letter: systeemletter van iOS (SF Pro). Iconen: SF Symbols. Routes: Mapbox Directions API. Adressen zoeken: Mapbox Geocoding API.
