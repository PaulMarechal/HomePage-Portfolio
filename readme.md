# WebSite HomePage 

## Realize with three.js / Gsap / scss 

- Dark mode 
- Particles 
- gsap scroll 
- IcosahedronBufferGeometry ( custom )
- Cursor & circle rotation text when hover link ( custom )
- Mix-Blend-Mode text & Text-Fill-Color

## Setup

Download [Node.js](https://nodejs.org/en/download/).
Run this followed commands:

``` bash
# Install dependencies (only the first time)
npm install

# Run the local server at localhost:8080
npm run dev

# Build for production in the dist/ directory
npm run build
```

## Interaction de la forme centrale

Le survol déclenche une légère déformation et un changement de teinte. Un clic
ou un tap enfonce localement la surface au point touché, avec un sursaut plus marqué.
En maintenant l'appui, le creux suit le curseur ou le doigt avec une légère inertie
qui adoucit les changements de direction. Le glissement étire aussi légèrement
la matière dans la direction du curseur, avec une amplitude limitée. Un glissement
rapide accentue progressivement l’étirement et son rebond ; les gestes lents restent
doux, et une pause atténue cet élan supplémentaire. Au relâchement,
le creux reste attaché à la forme et les deux déformations reviennent au repos
avec un petit rebond élastique amorti, puis disparaissent complètement en 3,2 secondes.
Chaque nouvel appui fait varier légèrement sa largeur, sa profondeur et son
contour ; ce profil reste stable pendant le glissement. Plusieurs contacts
conservent chacun leur emplacement, avec une profondeur limitée. La forme
est aussi accessible au clavier avec Entrée ou Espace. Avec la réduction des
animations activée, seule la variation de couleur est conservée.

Les tests du retour au repos et des interactions répétées se lancent avec
`npm test` (Node.js 18 ou ultérieur).

## Hébergement

La page d’accueil est publiée sur Vercel, dans le projet `homepage-portfolio`
de l’équipe `pauls-projects-606e9840`, avec le domaine `paulmarechal.xyz`.
Le déploiement utilise le dossier `dist/` après `npm run build`.

`static/vercel.json`, copié dans `dist/` à la compilation, conserve les chemins
`/new_cv/` et `/portfolio/` en les relayant vers l’hébergement OVH sur
`www.paulmarechal.xyz`. Ce sous-domaine doit rester sur OVH tant que ces pages
n’ont pas été migrées. L’alias `ftp` pointe également vers `www` pour conserver
sa destination OVH.
