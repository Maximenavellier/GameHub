# DESIGN_GUIDELINES.md — GameHub

Ce document fixe la direction artistique et les règles d'interface strictes pour **GameHub** (Hub principal et chaque mini-jeu). Toute nouvelle page ou tout nouveau pack de jeux doit respecter ces règles.

---

## 1. Principes Non-Négociables (Zéro "AI Slop")

### Interdit
- Dégradés violet / indigo / cyan génériques façon SaaS IA.
- Effets *glassmorphism* abusifs (`backdrop-blur` sur chaque carte ou panneau).
- Ombres portées néon ou floues excessives (`shadow-2xl` colorées).
- Textes en dégradé (`bg-clip-text text-transparent`).
- Emojis utilisés comme icônes d'interface (utiliser exclusivement `lucide-react` ou des SVG géométriques nets).
- Grilles de cartes toutes identiques sans hiérarchie visuelle.
- Sur-titres décoratifs en majuscules espacées au-dessus de chaque bloc.

### Obligatoire
- **Palettes intentionnelles et contrastées** (WCAG AA minimum sur tous les textes et boutons).
- **Sensation tactile ("Game Feel")** : boutons et tuiles avec bordures franches (`1.5px` ou `2px`), ombre dure verticale (`0 3px 0 0 ...`) qui s'enfonce physiquement au clic (`active:translate-y-[2px]`).
- **Respiration** : sur une page de jeu (`/play/[gameId]`), au moins **80 % du viewport** est consacré à la zone de jeu. Le HUD reste minimaliste, fixe en hauteur, sans encombrement.
- **Hiérarchie claire** : le jeu solo / à deux sur le même écran (Défi du Jour) est l'action principale. Les modes Duo, Duel et Soirée sont accessibles proprement en un clic sans noyer le catalogue.
- **Mouvement utile** : animations Framer Motion réservées aux feedbacks de jeu (retournement de tuiles, secousse d'erreur, transition anti-spoil, ouverture de modale). Pas d'animations gratuites sur chaque carte au scroll.

---

## 2. Système de Couleurs

### Hub — Mode Clair (Défaut, esprit *GuessDash* tactile)
| Token | Valeur | Rôle |
|---|---|---|
| `--bg-canvas` | `#F7F5F0` | Fond crème papier mat |
| `--bg-surface` | `#FFFFFF` | Cartes actives, clavier, modales |
| `--bg-subtle` | `#EFECE4` | Encarts secondaires, filtres inactifs |
| `--ink-primary` | `#181A1F` | Titres, textes principaux, bordures d'accent |
| `--ink-secondary` | `#595E6B` | Descriptions, métadonnées |
| `--border-soft` | `#D8D3C8` | Séparateurs, cartes secondaires |
| `--accent-primary` | `#2558F5` | Action principale (Jouer, Valider) |
| `--accent-primary-shadow` | `#1638A8` | Ombre dure bouton principal |
| `--accent-j2` | `#D94E2A` | Couleur par défaut Joueur 2 / Duel |
| `--state-success` | `#16803C` | Bonne lettre / Défi réussi / Badge "Fait" |
| `--state-warning` | `#D48806` | Lettre mal placée / Streak |
| `--state-error` | `#C82829` | Erreur / Défaite |

### Hub — Mode Sombre (Toggle, esprit *Plain Daily Game* mat)
| Token | Valeur | Rôle |
|---|---|---|
| `--bg-canvas` | `#121316` | Anthracite mat 35mm |
| `--bg-surface` | `#1B1D22` | Cartes actives, tuiles |
| `--bg-subtle` | `#24272F` | Encarts secondaires |
| `--ink-primary` | `#F4F2EC` | Texte principal chaud |
| `--ink-secondary` | `#9DA3B0` | Texte secondaire |
| `--border-soft` | `#323642` | Séparateurs nets |
| `--accent-primary` | `#4C7BFF` | Action principale lisible sur sombre |
| `--accent-primary-shadow` | `#1E40AF` | Ombre dure bouton principal |

---

## 3. Typographie (`next/font/google`)

Chaque famille a un rôle précis et est chargée via variables CSS dans `src/app/layout.tsx` :

| Variable CSS | Police | Usage |
|---|---|---|
| `--font-display` | `Space Grotesk` | Titres du Hub, boutons, badges de jeu |
| `--font-sans` | `Plus Jakarta Sans` | Corps de texte, descriptions, règles |
| `--font-mono` | `JetBrains Mono` | Scores, chronos, dates, seeds, data-viz |
| `--font-serif` | `Fraunces` | Identité éditoriale des jeux de mots (Wordle FR) et musée |
| `--font-pixel` | `Silkscreen` | Réservée exclusivement aux futurs jeux rétro (Krillion, Statlas) |

---

## 4. Identité Propre par Jeu (`GameTheme`)

Le Hub conserve une identité unifiée et épurée. Dès l'ouverture d'un jeu (`/play/[gameId]`), le conteneur applique le thème défini dans `GameConfig.theme` :
- **Wordle FR Multi-thèmes** : ambiance *journal de jeux éditorial* — titre en `Fraunces`, grille tactile à bordures nettes, tuiles en `JetBrains Mono` gras, fond papier légèrement quadrillé/pointillé selon le thème, couleurs de feedback franches (vert `#1F8A4C`, ambre `#D99B26`, ardoise `#646A78`).
- **Futurs jeux Cinéma** : ambiance salle obscure mate 35mm, touches ambre pellicule.
- **Futurs jeux Géographie / Data (Statlas)** : fond papier millimétré discret, accents cartographiques.
- **Futurs jeux Rétro (Krillion)** : police `Silkscreen`, rendu pixel net (`image-rendering: pixelated`).

---

## 5. Composants Tactiles & Standards

- **Bouton Primaire** : `rounded-xl border-2 border-[#181A1F] bg-[var(--accent-primary)] text-white font-display font-semibold shadow-[0_3px_0_0_var(--accent-primary-shadow)] hover:brightness-105 active:translate-y-[2px] active:shadow-[0_1px_0_0_var(--accent-primary-shadow)] transition-transform`.
- **Bouton Secondaire** : `rounded-xl border-2 border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-[0_3px_0_0_var(--border-strong)] active:translate-y-[2px] active:shadow-[0_1px_0_0_var(--border-strong)]`.
- **Focus clavier** : anneau visible `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]`.
- **Responsive** : jouable au pouce sur 360px (clavier AZERTY pleine largeur, boutons min `44px` de hauteur) et au clavier physique + souris sur desktop.

---

## 6. Checklist d'Auto-Critique Visuelle (Avant chaque livraison)

1. Contraste texte/fond suffisant en mode clair ET en mode sombre.
2. Zéro bouton mort : tout jeu non encore implémenté est clairement étiqueté `Bientôt disponible` et non cliquable comme faux lien.
3. Alignement des tuiles, clavier et HUD sur mobile (375px) et desktop (1280px+).
4. États `hover`, `focus-visible`, `active` et `disabled` présents sur chaque contrôle.
5. Respect strict de la langue française (accents corrects, orthographe soignée).
