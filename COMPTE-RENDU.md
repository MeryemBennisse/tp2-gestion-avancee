# Compte rendu — Atelier 3 : chaîne CI/CD avec GitHub Actions

**Étudiante :** Meryem Bennisse
**Module :** DevOps — Dr. BOUKIL
**Dépôt :** https://github.com/MeryemBennisse/tp2-gestion-avancee
**Application publiée :** https://meryembennisse.github.io/tp2-gestion-avancee/

---

## 1. Objectif et principe général

L'objectif de cet atelier est d'automatiser la vérification et la publication d'une
application web, afin qu'aucune modification ne puisse être intégrée ni mise en ligne
sans avoir été contrôlée au préalable.

La chaîne repose sur **GitHub Actions**, un moteur d'exécution intégré à GitHub.
Les instructions sont décrites dans des fichiers YAML placés dans
`.github/workflows/`. À chaque événement Git (un `push`, une `pull request`),
GitHub démarre une machine virtuelle neuve, y rejoue les étapes décrites, et
rapporte un résultat : vert si tout passe, rouge sinon.

Deux workflows ont été mis en place :

| Fichier | Rôle | Déclencheur |
|---|---|---|
| `ci.yml` | Intégration continue — contrôle qualité | `push` et `pull_request` sur `main` et `develop` |
| `deploy.yml` | Déploiement continu — mise en ligne | `push` sur `main` uniquement |

---

## 2. Le pipeline d'intégration continue (`ci.yml`)

Le workflow définit un job unique, `tests`, qui s'exécute sur `ubuntu-latest`
et enchaîne quatre étapes :

1. **`actions/checkout@v4`** — récupère le code source du dépôt dans la machine virtuelle.
   Sans cette étape, le runner serait vide.
2. **`actions/setup-node@v4`** — installe Node.js 22, nécessaire pour exécuter
   le code JavaScript et les tests.
3. **`npm run check`** — lance `node --check` sur `app.js` et `validation.js`.
   Cette commande analyse la syntaxe sans exécuter le code : elle intercepte
   les erreurs de frappe avant même les tests.
4. **`npm test`** — exécute `node --test`, qui lance les **six tests unitaires**
   du fichier `tests/validation.test.js`.

Ces tests couvrent la fonction `validerNom()` : nom valide, chaîne vide,
caractère unique, espaces seuls, nom entouré d'espaces, et valeur non textuelle.

### Pourquoi le pipeline passe au rouge

GitHub Actions se fonde sur le **code de sortie** de chaque commande. Une commande
qui se termine par `0` est considérée comme réussie ; toute autre valeur provoque
l'arrêt immédiat du job et marque l'exécution en échec. Lorsqu'un test échoue,
`node --test` renvoie `1`, et l'étape affiche
`Error: Process completed with exit code 1.`

---

## 3. Le pipeline de déploiement continu (`deploy.yml`)

Ce second workflow ne se déclenche que sur `main`, c'est-à-dire uniquement
lorsqu'une version jugée stable est livrée. Il comporte **deux jobs liés** :

- **`build`** — refait la vérification de syntaxe et rejoue les six tests, puis
  copie `index.html`, `app.js`, `validation.js` et `style.css` dans un dossier
  `public/`, transmis ensuite comme artefact via `actions/upload-pages-artifact@v3`.
- **`deploy`** — publie cet artefact sur GitHub Pages avec `actions/deploy-pages@v4`.

Le mot-clé **`needs: build`** est l'élément central : il subordonne la publication
à la réussite complète du job précédent. **Si un seul test échoue, le job `deploy`
n'est jamais lancé** et le site en ligne reste dans son état antérieur. C'est ce qui
garantit qu'une version défectueuse ne peut pas atteindre les utilisateurs.

Deux autres paramètres encadrent ce workflow :

- **`permissions: pages: write` et `id-token: write`** — accordent au job `deploy`
  le droit minimal nécessaire pour publier, selon le principe du moindre privilège.
- **`concurrency: group: pages` avec `cancel-in-progress: true`** — empêche deux
  déploiements simultanés : si une nouvelle livraison survient pendant qu'une autre
  est en cours, la première est annulée.

---

## 4. Démonstration réalisée

Trois situations ont été provoquées volontairement pour valider le comportement
de la chaîne.

**a) Pipeline réussi.** Le push du commit `4bda17a` sur `develop` a déclenché la CI :
les quatre étapes sont passées, avec `tests 6 / pass 6 / fail 0`, en 7 secondes.

**b) Pipeline en échec provoqué.** La fonction `validerNom()` a été remplacée par
`return true;`, qui accepte n'importe quelle valeur. Le résultat observé est
`tests 6 / pass 2 / fail 4` : les quatre tests de rejet échouent, puisque la fonction
accepte désormais la chaîne vide, un caractère unique, des espaces seuls et `null`.
L'exécution est apparue en rouge dans l'onglet Actions.

**c) Correction.** La fonction d'origine a été restaurée et repoussée ; le pipeline
est immédiatement repassé au vert, sans aucune intervention manuelle.

Cette séquence illustre le principe fondamental de l'intégration continue :
**le défaut est détecté automatiquement, en quelques secondes, et avant toute fusion**.

---

## 5. Articulation avec la stratégie de branches

La chaîne CI/CD ne fonctionne pas isolément : elle s'appuie sur la stratégie
Git Flow mise en place à l'atelier précédent.

```
feature/*  --push-->  CI  --pull request-->  develop  --pull request-->  main  --> CD --> site en ligne
```

Le cycle complet a été démontré avec la branche `feature/message-accueil` :
développement isolé, push, exécution automatique de la CI, ouverture d'une
pull request vers `develop`, vérification du statut « All checks have passed »,
puis fusion. La livraison vers `main` a ensuite déclenché le déploiement.

L'exécution de la CI **sur la pull request** est déterminante : elle fournit un
avis objectif sur la qualité du code *avant* la décision de fusion, et non après.
Le relecteur dispose ainsi d'une information factuelle en plus de sa lecture.

---

## 6. Gestion des versions

Le versionnement sémantique `MAJOR.MINOR.PATCH` a été appliqué :

- **`v1.0.0`** — première version stable, issue de la fusion de `develop` dans `main`.
- **`v1.0.1`** — correctif de validation du nom, livré par une branche `hotfix/`
  sans attendre le cycle de développement en cours.

Il convient de distinguer trois notions souvent confondues :
un **commit** est un instantané du code ; un **tag** est une étiquette fixe posée
sur un commit précis ; une **release GitHub** est une page de publication construite
autour d'un tag, enrichie d'une description et d'archives téléchargeables.

Le workflow `deploy.yml` se déclenche sur les push de la branche `main`, et non
sur la création d'un tag. Pour déployer à la pose d'un tag, il faudrait ajouter
un déclencheur `on: push: tags:` au workflow.

---

## 7. Conclusion

La chaîne mise en place rend le contrôle qualité **systématique plutôt que
volontaire** : il ne dépend plus de la rigueur de chaque développeur, mais d'un
automatisme déclenché par l'outil lui-même. Le délai entre l'écriture d'une
erreur et sa détection passe de plusieurs jours à quelques secondes, et la mise
en production devient une conséquence mécanique de la validation, et non une
opération manuelle risquée.

C'est précisément l'apport du DevOps : réduire le cycle de livraison tout en
augmentant la fiabilité, en automatisant ce qui était auparavant une
responsabilité humaine répétitive.
