"""
Rebuild E-Hawiya PFE presentation from the original styled deck.
- Preserves existing graphics, groups, and diagram images
- Updates text in place (no destructive wipe)
- Reorders to 8-section jury structure (19 slides)
- Adds French speaker notes

Source: Ehawiya_presentation_revised_backup.pptx (1).pptx
"""
from __future__ import annotations

import re
import shutil
from pathlib import Path

from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE_TYPE
from pptx.util import Pt
from pptx.dml.color import RGBColor

SRC = Path(r"C:\Users\Ismail Zenati\Downloads\Ehawiya_presentation_revised_backup.pptx (1).pptx")
OUT = Path(__file__).resolve().parent / "Ehawiya_presentation_final.pptx"
OUT_DL = Path(r"C:\Users\Ismail Zenati\Downloads\Ehawiya_presentation_final.pptx")

NAVY = RGBColor(0x0F, 0x3B, 0x63)
SLATE = RGBColor(0x1E, 0x29, 0x3B)
MUTED = RGBColor(0x64, 0x74, 0x8B)

# 0-based indices in SOURCE deck (24 slides)
NEW_ORDER = [
    0,   # Titre
    1,   # Plan
    2,   # Introduction — CNI
    3,   # Contexte et objectifs
    5,   # Problématique
    6,   # Analyse de l'existant (+ limites)
    8,   # Solution proposée
    11,  # Analyse des besoins (intro)
    12,  # BF
    13,  # BNF
    7,   # Acteurs (ex « Critique » — même mise en page 4 cartes)
    18,  # Cas d'utilisation
    16,  # Classes
    17,  # Séquence
    9,   # Méthodologie
    10,  # Architecture
    20,  # Démonstration
    4,   # Perspectives (ex « Étude préliminaire » — 4 cartes)
    23,  # Conclusion
]

SPEAKER_NOTES: dict[int, str] = {
    0: (
        "Accueillir le jury. Se présenter brièvement (nom, filière, encadrants).\n"
        "À l'oral : contexte du stage à la CNI.\n"
        "Sur la diapo : titre du projet et organisme d'accueil uniquement."
    ),
    1: (
        "Annoncer le plan en 8 parties — ne pas détailler chaque sous-point ici.\n"
        "À l'oral : annoncer la durée (~20–25 min) et la démo en fin de présentation.\n"
        "Sur la diapo : les 8 grands titres uniquement."
    ),
    2: (
        "Présenter la CNI : rôle d'autorité IT de l'État, e-gouvernement, cybersécurité.\n"
        "À l'oral : pourquoi ce stage chez la CNI, lien avec la transformation numérique.\n"
        "Sur la diapo : organisme + objectif + livrable."
    ),
    3: (
        "Expliquer les enjeux métier qui motivent E-Hawiya.\n"
        "À l'oral : exemples concrets (fraude CIN, demandes à distance).\n"
        "Sur la diapo : trois enjeux — fraude, onboarding distant, conformité."
    ),
    4: (
        "Formuler clairement la problématique centrale.\n"
        "À l'oral : insister sur le triptyque fiabilité / précision / scalabilité.\n"
        "Sur la diapo : question principale + trois contraintes."
    ),
    5: (
        "Décrire le processus manuel actuel et ses limites.\n"
        "À l'oral : workflow agent → tiers → décision ; délais et incohérences.\n"
        "Sur la diapo : schéma du flux + synthèse des limites."
    ),
    6: (
        "Présenter E-Hawiya comme réponse intégrée.\n"
        "À l'oral : pipeline OCR → face → vivacité → décision pondérée.\n"
        "Sur la diapo : les 4 modules IA et le moteur de décision."
    ),
    7: (
        "Introduire les trois axes d'analyse des besoins.\n"
        "À l'oral : comment les besoins métier ont guidé les choix techniques.\n"
        "Sur la diapo : métier · technique · sécurité."
    ),
    8: (
        "Lister uniquement les fonctionnalités réellement implémentées.\n"
        "À l'oral : détailler le parcours citoyen et le portail staff.\n"
        "Sur la diapo : 6 blocs fonctionnels concis."
    ),
    9: (
        "Présenter les critères de qualité mesurables du prototype.\n"
        "À l'oral : JWT/RBAC, objectifs de latence, Docker, maintenabilité mono-repo.\n"
        "Sur la diapo : 5 exigences non fonctionnelles."
    ),
    10: (
        "Décrire chaque acteur et son rôle dans la plateforme.\n"
        "À l'oral : lien avec le diagramme de cas d'utilisation suivant.\n"
        "Sur la diapo : Citoyen · Opérateur · Admin · Auditeur."
    ),
    11: (
        "Commenter le diagramme : qui fait quoi sur la plateforme.\n"
        "À l'oral : parcours citoyen vs actions staff.\n"
        "Sur la diapo : diagramme UML + légende des acteurs."
    ),
    12: (
        "Expliquer le modèle de domaine Identity / Artifacts / Scores / Audit.\n"
        "À l'oral : pourquoi MongoDB et documents imbriqués pour un dossier.\n"
        "Sur la diapo : diagramme de classes."
    ),
    13: (
        "Parcourir le flux technique bout en bout.\n"
        "À l'oral : upload → OCR → embed/compare → liveness → decision engine.\n"
        "Sur la diapo : diagramme de séquence."
    ),
    14: (
        "Expliquer la méthodologie itérative-incrémentale.\n"
        "À l'oral : cycles analyse → conception → implémentation → tests → revue ; "
        "organisation en sprints thématiques (auth, OCR, biométrie, staff).\n"
        "Sur la diapo : les 5 phases du cycle."
    ),
    15: (
        "Présenter l'architecture microservices déployée.\n"
        "À l'oral : justifier React (SPA), NestJS (gateway + auth), FastAPI (IA), "
        "MongoDB (flexibilité schéma dossier), Docker (reproductibilité).\n"
        "Cursor = outil de développement, pas composant runtime.\n"
        "Sur la diapo : schéma d'architecture + stack."
    ),
    16: (
        "Montrer la démo ou captures d'écran du parcours complet.\n"
        "À l'oral : valeur métier — gain de temps, traçabilité, décision assistée.\n"
        "Sur la diapo : étapes de la démo + visuels."
    ),
    17: (
        "Ouvrir sur les évolutions court / moyen terme.\n"
        "À l'oral : TLS, K8s, intégration registre national, monitoring.\n"
        "Sur la diapo : roadmap et architecture cible."
    ),
    18: (
        "Synthèse finale : bilan, limites, perspectives.\n"
        "À l'oral : prototype opérationnel ; limites (vivacité stub, charge non testée en prod) ; "
        "remerciements au jury et à la CNI.\n"
        "Sur la diapo : réalisations + valeur pour la CNI."
    ),
}


# ── helpers ──────────────────────────────────────────────────────────

def find_shape(slide, name: str):
    def walk(shapes):
        for sh in shapes:
            if sh.name == name:
                return sh
            if sh.shape_type == MSO_SHAPE_TYPE.GROUP:
                found = walk(sh.shapes)
                if found:
                    return found
        return None
    return walk(slide.shapes)


def find_by_contains(slide, needle: str, min_len: int = 4):
    needle_l = needle.lower()

    def walk(shapes):
        for sh in shapes:
            if sh.has_text_frame and needle_l in sh.text_frame.text.lower():
                if len(sh.text_frame.text.strip()) >= min_len:
                    return sh
            if sh.shape_type == MSO_SHAPE_TYPE.GROUP:
                found = walk(sh.shapes)
                if found:
                    return found
        return None
    return walk(slide.shapes)


def set_text(shape, text: str, *, bold: bool | None = None, size: int | None = None, color: RGBColor | None = None):
    if not shape or not shape.has_text_frame:
        return
    tf = shape.text_frame
    tf.word_wrap = True
    lines = text.split("\n") if text else [""]
    tf.paragraphs[0].text = lines[0]
    for line in lines[1:]:
        tf.add_paragraph().text = line
    while len(tf.paragraphs) > len(lines):
        el = tf.paragraphs[-1]._p
        el.getparent().remove(el)
    for p in tf.paragraphs:
        for r in p.runs:
            if bold is not None:
                r.font.bold = bold
            if size is not None:
                r.font.size = Pt(size)
            if color is not None:
                r.font.color.rgb = color


def set_pair(slide, title_box: str, body_box: str, title: str, body: str):
    t, b = find_shape(slide, title_box), find_shape(slide, body_box)
    if t:
        set_text(t, title, bold=True, size=17, color=NAVY)
    if b:
        set_text(b, body, size=15, color=SLATE)


def set_notes(slide, text: str):
    notes = slide.notes_slide.notes_text_frame
    notes.text = text


def reorder_slides(prs: Presentation, order: list[int]):
    sld_id_lst = prs.slides._sldIdLst
    elements = list(sld_id_lst)
    sld_id_lst.clear()
    for idx in order:
        sld_id_lst.append(elements[idx])


def delete_trailing_slides(prs: Presentation, keep: int):
    while len(prs.slides) > keep:
        idx = len(prs.slides) - 1
        r_id = prs.slides._sldIdLst[idx].rId
        prs.part.drop_rel(r_id)
        del prs.slides._sldIdLst[idx]


# ── patches (text only — graphics untouched) ───────────────────────────

def patch_plan(slide):
    set_text(find_by_contains(slide, "Summary", 3), "Plan de présentation", bold=True, size=32, color=NAVY)
    # Map by stable shape names — hide sub-sections, keep 8 main parts
    # Place 1–4 on left column slots, 5–8 on right (by vertical position in template)
    visible = {
        "TextBox 10": "1. Introduction",
        "TextBox 18": "2. Étude préliminaire",
        "TextBox 26": "3. Analyse des besoins",
        "TextBox 34": "4. Conception (UML)",
        "TextBox 81": "5. Méthodologie",
        "TextBox 89": "6. Architecture et technologies",
        "TextBox 113": "7. Démonstration",
        "TextBox 129": "8. Conclusion et perspectives",
    }
    hide = [
        "TextBox 42", "TextBox 57", "TextBox 65", "TextBox 73", "TextBox 145", "TextBox 153",
        "TextBox 97", "TextBox 105", "TextBox 121", "TextBox 137",
    ]
    for name, label in visible.items():
        sh = find_shape(slide, name)
        if sh:
            set_text(sh, label, size=17, color=SLATE)
    for name in hide:
        sh = find_shape(slide, name)
        if sh:
            set_text(sh, "", size=1)

    def hide_orphan_numbers(shapes):
        for sh in shapes:
            if sh.has_text_frame:
                t = sh.text_frame.text.strip()
                if re.fullmatch(r"\d{1,2}", t):
                    set_text(sh, "", size=1)
            if sh.shape_type == MSO_SHAPE_TYPE.GROUP:
                hide_orphan_numbers(sh.shapes)

    hide_orphan_numbers(slide.shapes)


def patch_intro(slide):
    set_text(find_by_contains(slide, "Host Organization", 5), "Introduction", bold=True, size=32, color=NAVY)
    set_text(
        find_by_contains(slide, "Centre National", 5),
        "Stage à la CNI — Centre National de l'Informatique",
        size=17,
        color=SLATE,
    )
    set_text(
        find_by_contains(slide, "Central IT authority", 10),
        "Autorité IT de l'État tunisien · e-gouvernement · cybersécurité",
        size=15,
        color=MUTED,
    )
    set_text(find_by_contains(slide, "Infrastructure", 5), "Organisme d'accueil", bold=True, size=17, color=NAVY)
    set_text(
        find_by_contains(slide, "Data centers", 5),
        "Hébergement des plateformes gouvernementales",
        size=15,
        color=SLATE,
    )
    set_text(find_by_contains(slide, "Cybersecurity", 5), "Objectif du stage", bold=True, size=17, color=NAVY)
    set_text(
        find_by_contains(slide, "Cybersecurity for state", 5),
        "Concevoir une plateforme de vérification d'identité fiable et traçable",
        size=15,
        color=SLATE,
    )
    set_text(find_by_contains(slide, "E-Government", 5), "Livrable", bold=True, size=17, color=NAVY)
    set_text(
        find_by_contains(slide, "E-government digital", 5),
        "Prototype opérationnel en microservices (Docker)",
        size=15,
        color=SLATE,
    )


def patch_context(slide):
    set_text(
        find_by_contains(slide, "Why Digital Identity", 5),
        "Contexte et objectifs du projet",
        bold=True,
        size=32,
        color=NAVY,
    )
    set_text(find_by_contains(slide, "Rising Fraud", 5), "Fraude documentaire", bold=True, size=17, color=NAVY)
    set_text(find_by_contains(slide, "Growing fraud", 5), "Usurpation et faux documents", size=15, color=SLATE)
    set_text(find_by_contains(slide, "Remote Onboarding", 5), "Onboarding distant", bold=True, size=17, color=NAVY)
    set_text(find_by_contains(slide, "Need for fully", 5), "Vérification sans présence physique", size=15, color=SLATE)
    set_text(find_by_contains(slide, "Trust & Compliance", 5), "Conformité & traçabilité", bold=True, size=17, color=NAVY)
    set_text(find_by_contains(slide, "Auditable, compliant", 5), "Processus auditables pour l'État", size=15, color=SLATE)


def patch_problematique(slide):
    set_text(find_by_contains(slide, "Core Challenge", 5), "Problématique", bold=True, size=32, color=NAVY)
    set_text(
        find_by_contains(slide, "Secure, accurate", 10),
        "Comment vérifier une identité de façon fiable, précise et scalable ?",
        size=17,
        color=SLATE,
    )
    set_text(find_by_contains(slide, "Problem Statement", 5), "", size=1)
    set_text(find_by_contains(slide, "Security Without", 5), "Sécurité", bold=True, size=17, color=NAVY)
    set_text(find_by_contains(slide, "Resist fraud", 5), "Résister à la fraude et à l'usurpation", size=15, color=SLATE)
    set_text(find_by_contains(slide, "Accuracy at Scale", 5), "Précision", bold=True, size=17, color=NAVY)
    set_text(find_by_contains(slide, "High precision", 5), "Fiabilité en conditions réelles", size=15, color=SLATE)
    set_text(find_by_contains(slide, "Operational Feasibility", 5), "Scalabilité", bold=True, size=17, color=NAVY)
    set_text(find_by_contains(slide, "Integrable without", 5), "Déploiement sans coût excessif", size=15, color=SLATE)


def patch_existant(slide):
    set_text(find_by_contains(slide, "Existing System", 5), "Analyse de l'existant", bold=True, size=32, color=NAVY)
    set_text(
        find_by_contains(slide, "Manual, fragmented", 10),
        "Processus manuel, fragmenté et peu traçable",
        size=17,
        color=SLATE,
    )
    set_text(
        find_by_contains(slide, "Delays", 5),
        "Limites : délais · incohérence · faible scalabilité · audit insuffisant",
        size=15,
        color=SLATE,
    )


def patch_solution(slide):
    set_text(find_by_contains(slide, "Proposed Solution", 5), "Solution proposée — E-Hawiya", bold=True, size=30, color=NAVY)
    set_text(find_by_contains(slide, "AUTOMATED", 5), "AUTOMATISÉE · AUDITABLE · SCALABLE", size=15, color=MUTED)
    set_text(
        find_by_contains(slide, "AI-assisted verification", 10),
        "Plateforme IA : OCR · visage · vivacité · décision automatisée",
        size=16,
        color=SLATE,
    )
    pairs = [
        ("TextBox 10", "TextBox 11", "OCR", "Extraction et validation des données"),
        ("TextBox 16", "TextBox 17", "Face match", "Comparaison photo document / selfie"),
        ("TextBox 22", "TextBox 23", "Vivacité", "Détection anti-spoof vidéo"),
        ("TextBox 28", "TextBox 29", "Décision", "Score pondéré → approbation / revue / rejet"),
    ]
    for tb, bb, t, b in pairs:
        set_pair(slide, tb, bb, t, b)


def patch_analyse_besoins(slide):
    set_text(find_by_contains(slide, "Requirements Analysis", 5), "Analyse des besoins", bold=True, size=32, color=NAVY)
    set_text(
        find_by_contains(slide, "Three dimensions", 10),
        "Trois axes : métier · technique · sécurité",
        size=17,
        color=MUTED,
    )
    set_text(find_by_contains(slide, "Business", 4), "Métier", bold=True, size=17, color=NAVY)
    set_text(find_by_contains(slide, "Faster verification", 5), "Accélérer et fiabiliser la vérification", size=15, color=SLATE)
    set_text(find_by_contains(slide, "Technical", 4), "Technique", bold=True, size=17, color=NAVY)
    set_text(find_by_contains(slide, "Modular microservices", 5), "Architecture microservices maintenable", size=15, color=SLATE)
    set_text(find_by_contains(slide, "Security", 4), "Sécurité", bold=True, size=17, color=NAVY)
    set_text(find_by_contains(slide, "Secure & fully", 5), "Résistance à la fraude · traçabilité complète", size=15, color=SLATE)


def patch_bf(slide):
    set_text(find_by_contains(slide, "Functional Requirements", 5), "Besoins fonctionnels (BF)", bold=True, size=30, color=NAVY)
    sub = find_by_contains(slide, "Capabilities the system", 10)
    if sub:
        set_text(sub, "Fonctionnalités réalisées pendant le stage", size=17, color=MUTED)
    pairs = [
        ("TextBox 4", "TextBox 5", "Parcours citoyen", "Inscription · OTP · reprise du parcours"),
        ("TextBox 6", "TextBox 7", "Capture & upload", "CIN / passeport · selfie · vidéo vivacité"),
        ("TextBox 8", "TextBox 9", "OCR & validation", "Extraction et contrôle des champs"),
        ("TextBox 10", "TextBox 11", "Biométrie & vivacité", "Face match + détection anti-spoof"),
        ("TextBox 12", "TextBox 13", "Moteur de décision", "Score OCR (30 %) + face (40 %) + vivacité (30 %)"),
        ("TextBox 14", "TextBox 15", "Portail staff", "Revue opérateur · admin · journal d'audit"),
    ]
    for tb, bb, t, b in pairs:
        set_pair(slide, tb, bb, t, b)


def patch_bnf(slide):
    set_text(find_by_contains(slide, "Non-Functional", 5), "Besoins non fonctionnels (BNF)", bold=True, size=30, color=NAVY)
    sub = find_by_contains(slide, "How well the system", 10)
    if sub:
        set_text(sub, "Critères de qualité du prototype", size=17, color=MUTED)
    nfr = [
        ("TextBox 14", "TextBox 15", "Sécurité", "JWT · RBAC · bcrypt · stockage sécurisé des pièces"),
        ("TextBox 26", "TextBox 27", "Performance", "Objectifs < 2 s (API) · < 10 s (pipeline IA)"),
        ("TextBox 38", "TextBox 39", "Disponibilité", "Repli gracieux si un service IA est indisponible"),
        ("TextBox 50", "TextBox 51", "Scalabilité", "Microservices Docker déployables indépendamment"),
        ("TextBox 62", "TextBox 63", "Maintenabilité", "Mono-repo · NestJS et FastAPI séparés"),
    ]
    for tb, bb, t, b in nfr:
        set_pair(slide, tb, bb, t, b)


def patch_acteurs(slide):
    """Repurpose critique slide layout (4 cards) — keeps decorative groups."""
    set_text(find_by_contains(slide, "Critique of the Existing", 5), "Acteurs du système", bold=True, size=32, color=NAVY)
    cards = [
        ("Manual Dependency", "Heavy manual", "Citoyen", "Créer une demande · capturer documents · suivre le statut"),
        ("Slow Processing", "Processing takes", "Opérateur", "Consulter les dossiers · approuver ou rejeter"),
        ("Inconsistent Outcomes", "Inconsistent outcomes", "Administrateur", "Gérer les comptes staff · rôles et accès"),
        ("Weak Traceability", "Weak traceability", "Auditeur", "Consulter les journaux d'audit · conformité"),
    ]
    for title_needle, body_needle, new_title, new_body in cards:
        t = find_by_contains(slide, title_needle, 5)
        b = find_by_contains(slide, body_needle, 5)
        if t:
            set_text(t, new_title, bold=True, size=17, color=NAVY)
        if b:
            set_text(b, new_body, size=15, color=SLATE)
    for extra in ("Limited Scalability", "Limited scalability"):
        sh = find_by_contains(slide, extra, 3)
        if sh:
            set_text(sh, "", size=1)


def patch_use_case(slide):
    set_text(find_by_contains(slide, "Use Case", 5), "Diagramme de cas d'utilisation", bold=True, size=28, color=NAVY)
    set_text(find_by_contains(slide, "Citizen", 5), "Citoyen · Opérateur · Admin · Auditeur", size=16, color=SLATE)
    sh = find_by_contains(slide, "It clarifies what each", 20)
    if sh:
        set_text(sh, "", size=1)


def patch_class(slide):
    set_text(find_by_contains(slide, "Class Diagram", 5), "Diagramme de classes", bold=True, size=28, color=NAVY)
    set_text(
        find_by_contains(slide, "Core entities", 10),
        "Identity · Artifacts · Scores · AuditLog",
        size=16,
        color=SLATE,
    )


def patch_sequence(slide):
    set_text(find_by_contains(slide, "Sequence Diagram", 5), "Diagramme de séquence", bold=True, size=28, color=NAVY)
    set_text(
        find_by_contains(slide, "Flow: upload", 10),
        "Upload → OCR → face match → vivacité → décision",
        size=16,
        color=SLATE,
    )


def patch_methodology(slide):
    set_text(find_by_contains(slide, "Development Methodology", 5), "Méthodologie", bold=True, size=32, color=NAVY)
    set_text(
        find_by_contains(slide, "Iterative & incremental", 10),
        "Approche itérative-incrémentale (inspirée Agile)",
        size=17,
        color=MUTED,
    )
    pairs = [
        ("TextBox 9", "TextBox 10", "Analyse", "Besoins · parties prenantes · cadre légal"),
        ("TextBox 16", "TextBox 17", "Conception", "Architecture · APIs · UX"),
        ("TextBox 23", "TextBox 24", "Implémentation", "Microservices · Docker"),
        ("TextBox 30", "TextBox 31", "Tests", "Intégration · sécurité"),
        ("TextBox 37", "TextBox 38", "Revue", "Amélioration à chaque cycle"),
    ]
    for tb, bb, t, b in pairs:
        set_pair(slide, tb, bb, t, b)


def patch_architecture(slide):
    set_text(find_by_contains(slide, "Architecture & Technologies", 5), "Architecture et technologies", bold=True, size=30, color=NAVY)
    sub = find_by_contains(slide, "Runtime microservices", 10)
    if sub:
        set_text(sub, "Microservices · mono-repo · Docker Compose", size=16, color=MUTED)
    set_text(find_by_contains(slide, "Client", 4), "Couche client", bold=True, size=16, color=NAVY)
    set_text(find_by_contains(slide, "React SPA", 5), "React SPA — parcours citoyen et staff", size=15, color=SLATE)
    set_text(find_by_contains(slide, "Gateway & domain", 5), "Backend métier", bold=True, size=16, color=NAVY)
    set_text(
        find_by_contains(slide, "NestJS API Gateway", 10),
        "API Gateway (auth, JWT, RBAC) · Identity Service (dossiers, audit)",
        size=15,
        color=SLATE,
    )
    set_text(find_by_contains(slide, "AI microservices", 5), "Services IA (FastAPI)", bold=True, size=16, color=NAVY)
    set_text(
        find_by_contains(slide, "OCR · Face", 5),
        "OCR · Face (ArcFace) · Liveness · Decision Engine",
        size=15,
        color=SLATE,
    )
    dev = find_by_contains(slide, "Development tools", 10)
    if dev:
        set_text(
            dev,
            "Outils de dev : Git · Docker · Cursor IDE (assistance code — hors runtime)",
            size=14,
            color=MUTED,
        )


def patch_demo(slide):
    set_text(find_by_contains(slide, "Demonstration", 5), "Démonstration", bold=True, size=32, color=NAVY)
    set_text(find_by_contains(slide, "Live walkthrough", 10), "Parcours complet et valeur métier", size=17, color=MUTED)
    steps = [
        ("Authentication", "Login & identity creation", "Connexion", "Authentification et création du dossier"),
        ("Identity Creation", "Document capture", "Documents", "Capture CIN / passeport et OCR"),
        ("Artifact Upload", "Selfie + liveness", "Biométrie", "Selfie et vidéo de vivacité"),
        ("Automated Analysis", "Automatic AI analysis", "Analyse IA", "Pipeline OCR · face · vivacité"),
        ("Decision & Audit", "Decision + operator", "Décision", "Score final · vue opérateur et audit"),
    ]
    for old_t, old_b, new_t, new_b in steps:
        t = find_by_contains(slide, old_t, 4)
        b = find_by_contains(slide, old_b, 4)
        if t:
            set_text(t, new_t, bold=True, size=16, color=NAVY)
        if b:
            set_text(b, new_b, size=15, color=SLATE)


def patch_perspectives(slide):
    """Repurpose preliminary study slide (4 cards) for perspectives."""
    set_text(find_by_contains(slide, "Preliminary Study", 5), "Perspectives d'évolution", bold=True, size=32, color=NAVY)
    sub = find_by_contains(slide, "Feasibility study", 10)
    if sub:
        set_text(sub, "Court, moyen terme et architecture cible", size=17, color=MUTED)
    cards = [
        ("Workflow Analysis", "Mapped manual", "Court terme", "TLS · chiffrement au repos · durcissement sécurité"),
        ("Legal & Security", "Data protection", "Moyen terme", "Kubernetes · haute disponibilité · tests de charge"),
        ("OCR Feasibility", "OCR accuracy", "Intégration", "APIs État · registre national d'identité"),
        ("Biometric AI", "Face match", "Architecture cible", "Load balancer · cluster microservices · MongoDB répliqué"),
    ]
    for t_needle, b_needle, title, body in cards:
        t = find_by_contains(slide, t_needle, 4)
        b = find_by_contains(slide, b_needle, 5)
        if t:
            set_text(t, title, bold=True, size=17, color=NAVY)
        if b:
            set_text(b, body, size=15, color=SLATE)


def patch_conclusion(slide):
    set_text(find_by_contains(slide, "CONCLUSION", 3), "Conclusion", bold=True, size=24, color=NAVY)
    set_text(find_by_contains(slide, "Current Progress", 5), "Bilan et perspectives", bold=True, size=30, color=NAVY)
    set_text(
        find_by_contains(slide, "Where We Stand", 5),
        "Synthèse du projet",
        bold=True,
        size=17,
        color=NAVY,
    )
    set_text(
        find_by_contains(slide, "Core architecture", 10),
        "Prototype livré : parcours complet, IA intégrée, portail staff et audit",
        size=15,
        color=SLATE,
    )
    set_text(find_by_contains(slide, "Platform Value", 5), "Apport pour la CNI", bold=True, size=17, color=NAVY)
    vals = [
        ("Faster Verification", "Faster processing", "Gain de temps", "Pipeline automatisé"),
        ("Better Consistency", "Consistent AI", "Cohérence", "Décisions objectives par scores IA"),
        ("Stronger Traceability", "Full audit", "Traçabilité", "Journal d'audit complet"),
        ("Improved Fraud", "Stronger fraud", "Sécurité", "Biométrie et vivacité anti-fraude"),
    ]
    for t_needle, b_needle, title, body in vals:
        t = find_by_contains(slide, t_needle, 5)
        b = find_by_contains(slide, b_needle, 5)
        if t:
            set_text(t, title, bold=True, size=16, color=NAVY)
        if b:
            set_text(b, body, size=15, color=SLATE)


def main():
    if not SRC.exists():
        raise SystemExit(f"Source not found: {SRC}")

    shutil.copy2(SRC, OUT)
    prs = Presentation(str(OUT))

    # Patch on original indices before reorder
    patch_plan(prs.slides[1])
    patch_intro(prs.slides[2])
    patch_context(prs.slides[3])
    patch_problematique(prs.slides[5])
    patch_existant(prs.slides[6])
    patch_solution(prs.slides[8])
    patch_analyse_besoins(prs.slides[11])
    patch_bf(prs.slides[12])
    patch_bnf(prs.slides[13])
    patch_acteurs(prs.slides[7])
    patch_use_case(prs.slides[18])
    patch_class(prs.slides[16])
    patch_sequence(prs.slides[17])
    patch_methodology(prs.slides[9])
    patch_architecture(prs.slides[10])
    patch_demo(prs.slides[20])
    patch_perspectives(prs.slides[4])
    patch_conclusion(prs.slides[23])

    reorder_slides(prs, NEW_ORDER)
    delete_trailing_slides(prs, len(NEW_ORDER))

    for i, note in SPEAKER_NOTES.items():
        if i < len(prs.slides):
            set_notes(prs.slides[i], note)

    prs.save(str(OUT))
    shutil.copy2(OUT, OUT_DL)
    print(f"Saved {len(prs.slides)} slides → {OUT}")
    print(f"Copy → {OUT_DL}")


if __name__ == "__main__":
    main()
