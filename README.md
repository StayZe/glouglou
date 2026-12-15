# Glou Glou

Application Android ultra simple pour suivre sa consommation d'eau.

- Un objectif journalier
- Une bouteille qui se remplit au fil de la journée
- Trois gros boutons : +10 cl, +50 cl, −10 cl
- L'historique des 7 jours précédents

Pas de compte, pas de pub, pas de connexion : tout reste sur le téléphone.

## Développement

```bash
npm install
npx expo start --web        # aperçu dans le navigateur
```

## Compiler l'APK

Nécessite le SDK Android et un JDK.

```bash
npx expo prebuild --platform android
cd android && ./gradlew assembleRelease
```

L'APK se trouve dans `android/app/build/outputs/apk/release/`.

## Licence

MIT
