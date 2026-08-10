# Synchronisation du projet EEG ERP

Ce dépôt est la source canonique de l’ERP Exploit Engineering.

## Références permanentes

- Dépôt local canonique : `C:\Users\HP\Downloads\Cabinet Nordik\3. Technologie\Exploit Suit™`
- Dépôt GitHub : `https://github.com/synaval/EEG_ERP.git`
- Branche de référence : `main`
- Projet Sites : `appgprj_6a5bb71a4da08191ac1ea8d999e0324d`
- URL de production : `https://exploit-engineering.nordikperform.chatgpt.site`

## Règle obligatoire

Avant toute modification, récupérer `origin/main` et vérifier que le dossier de travail est propre. Ne jamais utiliser de push forcé et ne jamais remplacer une version distante plus récente.

Après toute modification validée :

1. committer la source exacte sur `main` ;
2. pousser le même commit sur GitHub `origin/main` ;
3. obtenir un identifiant Sites temporaire et pousser ce même commit sur la branche source Sites `main` ;
4. compiler, enregistrer et déployer cette version avec Sites ;
5. vérifier que le déploiement a réussi et que GitHub, la source Sites et le dépôt local pointent sur le même commit.

Une publication n’est terminée que lorsque ces trois états sont alignés. Les secrets et identifiants temporaires ne doivent jamais être enregistrés dans Git ou dans les remotes.
