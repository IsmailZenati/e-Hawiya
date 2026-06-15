# E-Hawiya — Structure de la restitution PFE (19 diapositives)

Fichier généré : `Ehawiya_presentation_final.pptx`  
Source visuelle préservée : `Ehawiya_presentation_revised_backup.pptx (1).pptx`

---

## Vue d'ensemble du plan (8 sections jury)

| # | Section | Diapositives |
|---|---------|--------------|
| 1 | Introduction | 3–4 |
| 2 | Étude préliminaire | 5–7 |
| 3 | Analyse des besoins | 8–11 |
| 4 | Conception (UML) | 12–14 |
| 5 | Méthodologie | 15 |
| 6 | Architecture et technologies | 16 |
| 7 | Démonstration | 17 |
| 8 | Conclusion et perspectives | 18–19 |

**Supprimé** (redondant ou hors périmètre) : étude de faisabilité isolée, critique séparée, intro « Main Diagrams », conception générique, diagramme de déploiement, diapositives vides.

---

## Diapositive par diapositive

### Slide 1 — Titre
**Contenu slide**
- E-Hawiya
- Plateforme de vérification d'identité numérique
- PFE · CNI · 2026

**Notes orateur** (dans le fichier)
- Accueil, présentation personnelle, annonce du contexte CNI.

**Recommandation** : Vérifier nom/prénom et noms des encadrants sur la diapo titre si absents.

---

### Slide 2 — Plan de présentation
**Contenu slide** — 8 parties uniquement :
1. Introduction  
2. Étude préliminaire  
3. Analyse des besoins  
4. Conception (UML)  
5. Méthodologie  
6. Architecture et technologies  
7. Démonstration  
8. Conclusion et perspectives  

**Notes orateur** : Annoncer la durée (~20–25 min) et la démo en fin.

**Recommandation** : Ne pas lire le plan mot à mot ; survoler en 30 secondes.

---

## 1. Introduction

### Slide 3 — Introduction / CNI
**Contenu slide**
- Organisme d'accueil : CNI
- Objectif du stage : plateforme fiable et traçable
- Livrable : prototype microservices Docker

**Notes orateur** : Rôle de la CNI (IT État, e-gov, cybersécurité).

**Recommandation** : À l'oral, préciser la durée du stage et l'équipe d'encadrement.

---

### Slide 4 — Contexte et objectifs
**Contenu slide**
- Fraude documentaire
- Onboarding distant
- Conformité et traçabilité

**Notes orateur** : Exemples concrets (fraude CIN, demandes sans guichet).

**Recommandation** : Lier explicitement ces enjeux à la problématique suivante.

---

## 2. Étude préliminaire

### Slide 5 — Problématique
**Contenu slide**
- Question centrale : vérifier une identité de façon fiable, précise et scalable
- Trois axes : sécurité · précision · scalabilité

**Notes orateur** : Formuler la problématique à voix haute en une phrase.

**Recommandation** : C'est la diapo clé pour le jury — prendre 1–2 minutes.

---

### Slide 6 — Analyse de l'existant
**Contenu slide**
- Workflow manuel (soumission → agent → tiers → décision)
- Limites : délais, incohérence, scalabilité, audit

**Notes orateur** : Décrire le processus actuel avant la solution.

**Recommandation** : Les limites de l'ancienne diapo « Critique » sont fusionnées ici (pas de diapo séparée).

---

### Slide 7 — Solution proposée
**Contenu slide**
- E-Hawiya : OCR · face match · vivacité · moteur de décision
- Automatisée · auditable · scalable

**Notes orateur** : Pipeline bout en bout.

**Recommandation** : Transition : « Pour répondre à cette problématique, nous proposons… »

---

## 3. Analyse des besoins

### Slide 8 — Analyse des besoins (intro)
**Contenu slide**
- Trois axes : métier · technique · sécurité

**Notes orateur** : Comment les besoins ont guidé les choix d'architecture.

---

### Slide 9 — Besoins fonctionnels (BF)
**Contenu slide** — uniquement ce qui est **implémenté** :
| BF | Réalisé |
|----|---------|
| Parcours citoyen | Inscription, OTP, reprise du parcours |
| Capture & upload | CIN/passeport, selfie, vidéo vivacité |
| OCR & validation | Extraction et contrôle des champs |
| Biométrie & vivacité | Face match + anti-spoof |
| Moteur de décision | Score pondéré OCR 30 % + face 40 % + vivacité 30 % |
| Portail staff | Revue opérateur, admin, audit |

**Notes orateur** : Détailler le parcours citoyen et le portail staff.

**Recommandation** : Ne pas mentionner de fonctionnalités non livrées (ex. registre national).

---

### Slide 10 — Besoins non fonctionnels (BNF)
**Contenu slide**
- **Sécurité** : JWT, RBAC, bcrypt, stockage des pièces
- **Performance** : < 2 s API, < 10 s pipeline IA (objectifs)
- **Disponibilité** : repli gracieux si service IA down
- **Scalabilité** : microservices Docker indépendants
- **Maintenabilité** : mono-repo, NestJS / FastAPI séparés

**Notes orateur** : Traçabilité = audit log (à mentionner à l'oral, lié à la sécurité).

**Recommandation** : Préparer une réponse jury sur « pourquoi MongoDB ? » (schéma flexible pour dossiers et historique).

---

### Slide 11 — Acteurs
**Contenu slide**
- Citoyen · Opérateur · Administrateur · Auditeur (rôles résumés)

**Notes orateur** : Lien avec le diagramme de cas d'utilisation suivant.

**Recommandation** : Mise en page reprise de l'ancienne diapo « Critique » (4 cartes graphiques conservées).

---

## 4. Conception (UML)

### Slide 12 — Cas d'utilisation
**Contenu slide** : Diagramme UML + légende acteurs

**Notes orateur** : Qui initie quoi ; séparation citoyen / staff.

**Recommandation** : Garder le diagramme lisible ; ne pas surcharger de texte.

---

### Slide 13 — Diagramme de classes
**Contenu slide** : Identity · Artifacts · Scores · AuditLog

**Notes orateur** : Modèle de domaine et lien avec MongoDB.

---

### Slide 14 — Diagramme de séquence
**Contenu slide** : Upload → OCR → face → vivacité → décision

**Notes orateur** : Parcours technique le plus important pour le jury technique.

**Recommandation** : Diagramme de déploiement retiré (redondant avec diapo architecture).

---

## 5. Méthodologie

### Slide 15 — Méthodologie
**Contenu slide**
- Approche itérative-incrémentale (Agile)
- 5 phases : Analyse → Conception → Implémentation → Tests → Revue

**Notes orateur** — **sprints** (à dire à l'oral, pas sur la slide) :
- Sprint auth & gateway
- Sprint parcours citoyen & OCR
- Sprint biométrie & vivacité
- Sprint portail staff & audit

**Recommandation** : Si le jury demande « Scrum ? », préciser : inspiré Agile, pas de cérémonies formelles complètes.

---

## 6. Architecture et technologies

### Slide 16 — Architecture
**Contenu slide**
- Schéma microservices (graphique d'origine conservé)
- React · NestJS · FastAPI · MongoDB · Docker
- Outils de dev : Git, Docker, Cursor IDE (**hors runtime**)

**Notes orateur** — justifications :
| Choix | Justification |
|-------|----------------|
| React SPA | UX riche, capture caméra, un seul frontend citoyen + staff |
| NestJS gateway | Auth centralisée, JWT, RBAC, proxy IA |
| Microservices IA | Scaling indépendant, stack Python pour ML |
| MongoDB | Documents imbriqués (dossier, historique statuts, audit) |
| Docker Compose | Reproductibilité démo / dev |

**Recommandation** : Ne pas placer Cursor dans le schéma runtime — uniquement en note outils de dev.

---

## 7. Démonstration

### Slide 17 — Démonstration
**Contenu slide**
- 5 étapes : Connexion → Documents → Biométrie → Analyse IA → Décision & audit

**Notes orateur** : Montrer la valeur métier (temps, traçabilité, cohérence).

**Recommandation** : **Ajouter vos captures d'écran** ou prévoir une démo live (login → OCR → selfie → dashboard opérateur → audit). La mise en page timeline d'origine est conservée.

---

## 8. Conclusion et perspectives

### Slide 18 — Perspectives d'évolution
**Contenu slide**
- Court terme : TLS, chiffrement, durcissement
- Moyen terme : Kubernetes, HA, charge
- Intégration : APIs État / registre national
- Architecture cible : load balancer, cluster, MongoDB répliqué

**Notes orateur** : Roadmap réaliste post-PFE.

**Recommandation** : Ajouter un schéma d'architecture cible (draw.io) si le jury le demande souvent — espace visuel disponible sur la diapo.

---

### Slide 19 — Conclusion
**Contenu slide**
- Prototype livré : parcours complet + IA + staff + audit
- Apport CNI : gain de temps, cohérence, traçabilité, sécurité

**Notes orateur** — **limites** (à dire à l'oral) :
- Vivacité : prototype / seuils à calibrer en production
- Pas de déploiement production ni tests de charge à grande échelle
- Intégration registre national hors périmètre stage

**Recommandation** : Terminer par remerciements jury + CNI + ouverture questions.

---

## Checklist avant la soutenance

- [ ] Captures d'écran sur la diapo démo (slide 17)
- [ ] Noms encadrants sur la diapo titre
- [ ] Numérotation des pages si souhaitée (via masque PowerPoint)
- [ ] Relire les notes orateur (Affichage → Notes)
- [ ] Export PDF de secours
- [ ] Tester la démo live (Docker : frontend 5173 ou 8080)

---

## Fichiers

| Fichier | Description |
|---------|-------------|
| `docs/Ehawiya_presentation_final.pptx` | Présentation restructurée |
| `Downloads/Ehawiya_presentation_final.pptx` | Copie sur le Bureau/Téléchargements |
| `docs/rebuild_presentation_final.py` | Script de régénération |

Pour régénérer après modification du source :
```bash
python docs/rebuild_presentation_final.py
```
