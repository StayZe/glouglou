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

Nécessite le SDK Android, un JDK et une clé de signature décrite dans
`~/.glouglou/signing.env` (voir l'en-tête de `scripts/build-apk.sh`).

```bash
./scripts/build-apk.sh
```

L'APK signée est écrite dans `dist/glouglou-<version>.apk`.

Les icônes de `assets/` sont générées par `python3 scripts/make-icons.py` (Pillow).

## Licence

MIT
