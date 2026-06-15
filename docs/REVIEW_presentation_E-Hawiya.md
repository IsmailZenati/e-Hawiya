# Revue complète — `presentation_E-Hawiya.pptx.pptx`

**Date de revue :** 19 slides · fichier analysé tel quel (aucune modification)  
**Référence :** critique de l'encadrante (plan simplifié, sous-parties sur les diapos, BF réalisés, BNF complets, perspectives + schéma cible, synthèse)

---

## Verdict global

| Critère encadrante | Statut | Commentaire |
|-------------------|--------|-------------|
| Plan moins détaillé (titres principaux) | ⚠️ Partiel | Plan slide 2 OK (9 parties), mais titres « PRELIMINARY STUDY » répétés sur plusieurs diapos |
| Sous-parties développées sur les diapos | ✅ Oui | Problématique, existant, solution, BF, BNF, acteurs bien détaillés |
| Structure demandée | ⚠️ Partiel | Bon ordre global ; « Conception » pas nommée ; contexte projet mal rangé |
| BF = fonctionnalités réalisées | ✅ Oui | Slide 9 conforme |
| BNF = perf, sécu, dispo, maint., scalabilité | ✅ Oui | Slide 10 conforme |
| Acteurs | ✅ Oui | Slide 11 |
| Diagrammes UML pertinents seulement | ⚠️ Partiel | Use case + séquence OK ; slide 13 problématique (voir ci-dessous) |
| Perspectives claires + schéma cible | ❌ Non | Texte OK slide 18, **pas de diagramme d'architecture cible** |
| Présentation synthétique et claire | ⚠️ Partiel | Slides 12–14 et 13 surchargées ; démo sans visuels |
| Langue française (jury CNI) | ❌ Non | **100 % anglais** — à trancher avec l'encadrante |

**Score estimé vs critique : ~65–70 %** — fond solide, finitions et quelques écarts structurels à corriger.

---

## Correspondance plan encadrante ↔ vos slides

| Plan encadrante | Vos slides | OK ? |
|-----------------|------------|------|
| Introduction | 3 (+ partie de 4) | ⚠️ |
| Étude préliminaire → Problématique | 5 | ✅ |
| → Analyse existant | 6 | ✅ |
| → Solution proposée | 7 | ✅ |
| Analyse des besoins | 8 (intro) | ✅ |
| → BF | 9 | ✅ |
| → BNF | 10 | ✅ |
| → Acteurs | 11 | ✅ |
| Conception → UML pertinents | 12, 13, 14 | ⚠️ |
| Méthodologie | 15 | ✅ |
| Architecture et technologies | 16 | ⚠️ |
| Démonstration | 17 | ❌ |
| Conclusion et perspectives | 18 + 19 | ⚠️ |

---

## Slide par slide

### Slide 1 — Titre
**Contenu actuel :** E-Hawiya · sous-titre EN · PFE CNI 2026 · `[Name]` / `[Names]` placeholders

| Critère | Statut |
|---------|--------|
| Encadrante | ✅ Diapo titre standard |

**À faire :**
- [ ] Remplacer `[Name]` et `[Names]`
- [ ] Traduire en français si soutenance FR (*Plateforme de vérification d'identité numérique sécurisée*)
- [ ] Vérifier logo CNI / école si exigé

**Notes orateur :** inutilisables (`1` seulement) → à rédiger

---

### Slide 2 — Plan
**Contenu actuel :** 9 parties EN : Introduction · Preliminary Study · Requirements · Design UML · Methodology · Architecture · Demo · Conclusion

| Critère | Statut |
|---------|--------|
| Plan moins détaillé | ✅ Bon — pas de sous-points dans le plan |
| Structure encadrante | ✅ Équivalent (BF/BNF/Acteurs sous « Requirements » — acceptable) |

**À faire :**
- [ ] Traduire en français pour cohérence jury
- [ ] Optionnel : renommer « Preliminary Study » → *Étude préliminaire* (aligné encadrante)
- [ ] Vérifier que vous annoncez à l'oral les sous-parties (problématique, existant, solution) sans les mettre sur cette diapo

**Manque :** rien de bloquant

---

### Slide 3 — Introduction
**Contenu actuel :** CNI · objectif · livrable Docker

| Critère | Statut |
|---------|--------|
| Introduction (contexte stage, organisme) | ✅ |

**À faire :**
- [ ] Français
- [ ] À l'oral : durée du stage, encadrants, lien avec la mission CNI

**Manque :** contexte stage très court sur la diapo (OK si développé à l'oral)

---

### Slide 4 — Contexte (intitulé « PRELIMINARY STUDY »)
**Contenu actuel :** Fraude · onboarding distant · conformité

| Critère | Statut |
|---------|--------|
| Encadrante | ⚠️ Ce contenu relève plutôt de l'**Introduction** (contexte & objectifs), pas « étude préliminaire » |

**À faire :**
- [ ] Changer le bandeau « PRELIMINARY STUDY » → *Introduction* ou *Contexte et objectifs*
- [ ] Français

**Manque :** pas de objectif projet explicite en une phrase (ex. *Automatiser la vérification d'identité pour la CNI*)

---

### Slide 5 — Problématique
**Contenu actuel :** Question centrale + sécurité / précision / scalabilité

| Critère | Statut |
|---------|--------|
| Étude préliminaire → Problématique | ✅ |

**À faire :**
- [ ] Français
- [ ] À l'oral : lire la question centrale clairement (diapo clé jury)

**Manque :** rien

---

### Slide 6 — Analyse de l'existant
**Contenu actuel :** Workflow manuel + 4 limites

| Critère | Statut |
|---------|--------|
| Analyse existant | ✅ |
| Synthèse | ⚠️ Beaucoup de blocs (workflow + 4 cartes) — encore acceptable |

**À faire :**
- [ ] Retirer ou unifier le doublon « PRELIMINARY STUDY » (déjà slide 4)
- [ ] Français
- [ ] S'assurer que le flux est lisible à 3 mètres (taille police)

**Manque :** rien de majeur (critique fusionnée ici — bien)

---

### Slide 7 — Solution proposée
**Contenu actuel :** E-Hawiya · 4 modules IA

| Critère | Statut |
|---------|--------|
| Solution proposée | ✅ |

**À faire :**
- [ ] Corriger typo « Liveness  Detection » (double espace)
- [ ] Français
- [ ] Optionnel : seuils décision (≥0,85 / ≤0,50) → **à l'oral** seulement

**Manque :** rien

---

### Slide 8 — Analyse des besoins (intro)
**Contenu actuel :** Métier · technique · sécurité

| Critère | Statut |
|---------|--------|
| Analyse des besoins | ✅ |

**À faire :**
- [ ] Français

**Manque :** rien — bonne diapo de transition

---

### Slide 9 — Besoins fonctionnels (BF)
**Contenu actuel :** 6 fonctionnalités implémentées + pondération décision

| Critère | Statut |
|---------|--------|
| BF = réalisé au stage | ✅ Excellent |
| Titres courts + détail | ✅ |

**À faire :**
- [ ] Français
- [ ] Vérifier à l'oral que chaque ligne = démo ou capture d'écran
- [ ] Pondération 30/40/30 : OK sur slide OU à l'oral selon temps

**Manque :** rien vs critique encadrante

---

### Slide 10 — Besoins non fonctionnels (BNF)
**Contenu actuel :** Sécurité · Performance · Disponibilité · Scalabilité · Maintenabilité

| Critère | Statut |
|---------|--------|
| BNF complets | ✅ Conforme à la liste encadrante |

**À faire :**
- [ ] Français
- [ ] Préparer réponse jury : pourquoi MongoDB, pourquoi microservices

**Manque :** traçabilité/audit — plutôt BF ; peut être mentionné sous Sécurité à l'oral

---

### Slide 11 — Acteurs
**Contenu actuel :** 4 rôles + responsabilités

| Critère | Statut |
|---------|--------|
| Acteurs | ✅ |

**À faire :**
- [ ] Français
- [ ] Notes orateur = `1` → inutile, à réécrire

**Manque :** rien

---

### Slide 12 — Diagramme de cas d'utilisation
**Contenu actuel :** Image + légende acteurs + **long paragraphe** d'interactions

| Critère | Statut |
|---------|--------|
| UML pertinent | ✅ |
| Synthèse | ❌ Trop de texte (redondant avec slide 11) |

**À faire :**
- [ ] **Supprimer ou raccourcir** le bloc « Actor Interactions » (4 lignes détaillées) — le diagramme suffit
- [ ] Garder : titre + noms des acteurs + une ligne de légende
- [ ] Français
- [ ] Vérifier lisibilité du diagramme (texte UML pas trop petit)

**Manque :** rien si texte allégé

---

### Slide 13 — « Container Diagram » ⚠️ PROBLÈME MAJEUR
**Contenu actuel :** Titre Container · sous-titre « Domain Model » · entités Identity, Artifacts, Scores, AuditLog avec descriptions

| Critère | Statut |
|---------|--------|
| Diagrammes pertinents | ❌ **Incohérent** : contenu = modèle de domaine (type classe), pas conteneurs |
| Classe diagram supprimé | ⚠️ Vous l'avez retiré mais le **texte de classe est revenu** sur cette diapo |

**À faire :**
- [ ] **Choisir UNE option :**
  - **A (recommandé)** : Garder le **vrai diagramme de conteneurs** (React, Gateway, Identity, IA, MongoDB) → supprimer tout le texte Identity/Artifacts/Scores/AuditLog
  - **B** : Si l'image est en fait un diagramme de classes → renommer la diapo et supprimer la diapo si l'encadrante ne veut pas la classe
- [ ] Ne pas mélanger titre « Container » + contenu « Domain Model »
- [ ] Français

**Manque :** diagramme de conteneurs clair et seul sur la diapo

---

### Slide 14 — Diagramme de séquence
**Contenu actuel :** Image + 4 étapes détaillées en texte

| Critère | Statut |
|---------|--------|
| UML pertinent | ✅ Bon choix de le garder |
| Synthèse | ⚠️ Texte un peu long (technologies dans chaque étape) |

**À faire :**
- [ ] Raccourcir légende : *Upload → OCR → Face match → Vivacité → Décision*
- [ ] Détails techniques (ArcFace, FastAPI) → **à l'oral**
- [ ] Français

**Manque :** rien si allégé

---

### Slide 15 — Méthodologie
**Contenu actuel :** Cycle 5 phases + sprints thématiques

| Critère | Statut |
|---------|--------|
| Méthodologie | ✅ |
| Sprints Agile | ✅ Bonus demandé implicitement |

**À faire :**
- [ ] Français
- [ ] À l'oral : exemple 1 sprint (ex. biométrie : embed → compare → seuil)

**Manque :** rien

---

### Slide 16 — Architecture et technologies
**Contenu actuel :** Texte runtime + stack + note Cursor hors runtime

| Critère | Statut |
|---------|--------|
| Architecture | ⚠️ Contenu correct mais **pas d'image détectée** — risque diapo « mur de texte » |
| Justification choix | ⚠️ Absente sur slide (OK à l'oral) |

**À faire :**
- [ ] **Ajouter un schéma d'architecture** (celui de votre ancien deck ou draw.io)
- [ ] Réduire le texte si le schéma est présent
- [ ] Français
- [ ] Garder la note Cursor = outil dev uniquement ✅

**Manque :** schéma visuel architecture (important pour le jury)

---

### Slide 17 — Démonstration
**Contenu actuel :** Timeline 5 étapes · **aucune capture d'écran**

| Critère | Statut |
|---------|--------|
| Démonstration | ❌ Pas de visuels — diapo la plus faible |
| Valeur métier | ⚠️ Mentionnée en sous-titre seulement |

**À faire :**
- [ ] **Ajouter 3–5 captures** : login, OCR, selfie, dashboard opérateur, audit
- [ ] Ou prévoir démo live et mettre « Démo live » + 1 capture de secours
- [ ] Français
- [ ] À l'oral : insister gain de temps / traçabilité (objectifs CNI)

**Manque :** screenshots ou vidéo — **priorité haute**

---

### Slide 18 — Perspectives
**Contenu actuel :** Court / moyen terme / intégration / architecture cible en **texte seul**

| Critère | Statut |
|---------|--------|
| Perspectives claires | ✅ Contenu pertinent |
| Schéma architecture cible | ❌ **Exigence explicite encadrante non remplie** |

**À faire :**
- [ ] **Ajouter un petit diagramme cible** : Load balancer → K8s → services → MongoDB répliqué + monitoring
- [ ] Peut être simple (3 blocs + flèches)
- [ ] Français : *Perspectives d'évolution*
- [ ] Optionnel : fusionner avec slide 19 si temps court

**Manque :** diagramme cible (critique encadrante directe)

---

### Slide 19 — Conclusion
**Contenu actuel :** Bilan · 4 valeurs CNI · limites · Questions

| Critère | Statut |
|---------|--------|
| Conclusion | ✅ |
| Limites | ✅ Très bien (peu de candidats le font) |
| Conclusion + perspectives | ⚠️ Perspectives sur slide 18 séparée — acceptable |

**À faire :**
- [ ] Français
- [ ] Remplacer « Thank You » par *Merci — Questions ?*
- [ ] Notes orateur : remercier CNI + encadrants

**Manque :** rien de majeur

---

## Problèmes transversaux (toutes les slides)

| Problème | Gravité | Action |
|----------|---------|--------|
| Langue anglaise | 🔴 Haute | Traduire tout en français (ou confirmer soutenance EN) |
| Notes orateur = chiffres 1–9 | 🔴 Haute | Rédiger vraies notes (quoi dire / quoi ne pas lire) |
| Slide 13 incohérente | 🔴 Haute | Corriger container vs domain model |
| Démo sans images | 🔴 Haute | Captures obligatoires |
| Pas de schéma cible slide 18 | 🟠 Moyenne | Diagramme simple |
| Architecture slide 16 text-only | 🟠 Moyenne | Ajouter schéma |
| « PRELIMINARY STUDY » x2 | 🟡 Faible | Unifier intitulés |
| Redondance acteurs slide 11 ↔ 12 | 🟡 Faible | Alléger slide 12 |
| Placeholders slide 1 | 🟡 Faible | Noms |

---

## Checklist finale avant soutenance

### Must fix (encadrante + jury)
1. [ ] Slide 13 : vrai container OU supprimer contenu « domain model »
2. [ ] Slide 17 : captures d'écran démo
3. [ ] Slide 18 : diagramme architecture cible
4. [ ] Slide 16 : schéma architecture runtime
5. [ ] Français (si jury FR)
6. [ ] Noms sur slide 1

### Should fix
7. [ ] Slide 12 & 14 : moins de texte
8. [ ] Slide 4 : bandeau « Introduction / Contexte » pas « Preliminary Study »
9. [ ] Notes orateur complètes
10. [ ] Typo slide 7 (Liveness)

### Nice to have
11. [ ] Diapo transition « Conception » avant slide 12 (optionnel)
12. [ ] Numérotation des pages
13. [ ] Export PDF secours

---

## Réponse directe : avez-vous répondu à la critique ?

| Demande encadrante | Répondu ? |
|--------------------|-----------|
| Plan simplifié | **Oui** (slide 2) |
| Sous-parties sur diapos | **Oui** (slides 5–11) |
| BF réalisés | **Oui** (slide 9) |
| BNF pertinents | **Oui** (slide 10) |
| Acteurs | **Oui** (slide 11) |
| UML pertinents seulement | **Partiel** (slide 13 à corriger) |
| Perspectives + schéma cible | **Non** (texte oui, schéma non) |
| Synthèse / clarté | **Partiel** (démo, archi, slides 12–14) |

**En résumé :** le fond répond bien à l'encadrante (structure, BF, BNF, acteurs, séquence). Il reste surtout de la **mise en forme** (visuels, slide 13, langue, notes) et **2 exigences explicites non cochées** : schéma architecture cible + démo visuelle.

---

*Fichier généré par analyse automatique du .pptx — à valider visuellement dans PowerPoint (tailles, contrastes, diagrammes).*
