"""
Deep clean of Ehawiya presentation:
- Remove duplicate / stale text shapes (don't stack new boxes on old)
- Rebuild slide copy with presentation-sized fonts
"""
from __future__ import annotations

from pathlib import Path

from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE_TYPE
from pptx.enum.text import PP_ALIGN

PPT = Path(r"C:\Users\Ismail Zenati\Downloads\Ehawiya_presentation_revised_backup.pptx.pptx")

NAVY = RGBColor(0x0F, 0x3B, 0x63)
SLATE = RGBColor(0x1E, 0x29, 0x3B)
MUTED = RGBColor(0x47, 0x55, 0x69)

TITLE_PT = 40
SUBTITLE_PT = 24
HEADING_PT = 22
BODY_PT = 20
SMALL_PT = 18


def remove_all_text(slide):
    """Remove every text-bearing shape (including inside groups). Keeps pictures/freeforms without text."""

    def purge(parent):
        for sh in list(parent.shapes):
            if sh.shape_type == MSO_SHAPE_TYPE.GROUP:
                purge_group(sh)
            elif getattr(sh, "has_text_frame", False) and sh.has_text_frame:
                if sh.text_frame.text.strip():
                    el = sh._element
                    el.getparent().remove(el)

    def purge_group(group):
        for sh in list(group.shapes):
            if sh.shape_type == MSO_SHAPE_TYPE.GROUP:
                purge_group(sh)
            elif getattr(sh, "has_text_frame", False) and sh.has_text_frame:
                el = sh._element
                el.getparent().remove(el)

    purge(slide)


def add_box(slide, left, top, width, height, text: str, *, size=BODY_PT, bold=False, color=SLATE, align=PP_ALIGN.LEFT):
    box = slide.shapes.add_textbox(left, top, width, height)
    tf = box.text_frame
    tf.word_wrap = True
    lines = text.split("\n")
    for i, line in enumerate(lines):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.text = line
        p.alignment = align
        p.space_after = Pt(8)
        p.font.size = Pt(size)
        p.font.bold = bold
        p.font.color.rgb = color
    return box


def add_title_block(slide, title: str, subtitle: str | None = None):
    add_box(slide, Inches(0.65), Inches(0.35), Inches(9.0), Inches(0.75), title, size=TITLE_PT, bold=True, color=NAVY)
    if subtitle:
        add_box(slide, Inches(0.65), Inches(1.05), Inches(9.0), Inches(0.55), subtitle, size=SUBTITLE_PT, color=MUTED)


def add_bullets(slide, items: list[str], top=1.55, cols=1):
    if cols == 1:
        text = "\n".join(f"• {it}" for it in items)
        add_box(slide, Inches(0.75), Inches(top), Inches(8.8), Inches(5.2), text, size=BODY_PT, color=SLATE)
    else:
        mid = (len(items) + 1) // 2
        left_items = items[:mid]
        right_items = items[mid:]
        add_box(
            slide, Inches(0.75), Inches(top), Inches(4.2), Inches(5.0),
            "\n".join(f"• {x}" for x in left_items), size=BODY_PT, color=SLATE,
        )
        add_box(
            slide, Inches(5.1), Inches(top), Inches(4.2), Inches(5.0),
            "\n".join(f"• {x}" for x in right_items), size=BODY_PT, color=SLATE,
        )


def add_cards(slide, cards: list[tuple[str, str]], top=1.55):
    """2-column cards: (heading, body)"""
    for i, (head, body) in enumerate(cards):
        col = i % 2
        row = i // 2
        x = Inches(0.75 + col * 4.35)
        y = Inches(top + row * 1.55)
        add_box(slide, x, y, Inches(4.0), Inches(0.4), head, size=HEADING_PT, bold=True, color=NAVY)
        add_box(slide, x, y + Inches(0.42), Inches(4.0), Inches(0.95), body, size=BODY_PT, color=SLATE)


def rebuild_slide(slide, builder):
    remove_all_text(slide)
    builder(slide)


# ─── Per-slide builders ───────────────────────────────────────────────

def slide_02_plan(slide):
    add_title_block(slide, "Plan de présentation")
    left = [
        "Introduction",
        "Étude préliminaire",
        "Problématique",
        "Analyse de l'existant",
        "Solution proposée",
        "Analyse des besoins",
    ]
    right = [
        "BF · BNF · Acteurs",
        "Conception & UML",
        "Méthodologie",
        "Architecture",
        "Démonstration",
        "Perspectives & conclusion",
    ]
    add_box(
        slide, Inches(0.75), Inches(1.35), Inches(4.2), Inches(5.0),
        "\n".join(f"• {x}" for x in left), size=BODY_PT, color=SLATE,
    )
    add_box(
        slide, Inches(5.1), Inches(1.35), Inches(4.2), Inches(5.0),
        "\n".join(f"• {x}" for x in right), size=BODY_PT, color=SLATE,
    )


def slide_03_intro(slide):
    add_title_block(slide, "Introduction", "E-Hawiya — vérification d'identité numérique")
    add_cards(slide, [
        ("Contexte", "Fraude documentaire · onboarding distant · exigences de conformité"),
        ("Organisme d'accueil — CNI", "Autorité IT de l'État · e-gouvernement · cybersécurité"),
        ("Objectif du stage", "Plateforme fiable, traçable et automatisée"),
        ("Livrable", "Prototype opérationnel en microservices (Docker)"),
    ])


def slide_04_etude(slide):
    add_title_block(slide, "Étude préliminaire", "Faisabilité avant conception")
    add_cards(slide, [
        ("Analyse des processus", "Cartographie des goulots d'étranglement manuels"),
        ("Cadre légal & sécurité", "Protection des données · normes d'identité"),
        ("Faisabilité OCR", "Précision sur formats CIN / passeport tunisiens"),
        ("Faisabilité biométrique", "Face match · détection de vivacité"),
    ])


def slide_05_probleme(slide):
    add_title_block(slide, "Problématique")
    add_bullets(slide, [
        "Comment vérifier une identité de façon fiable, précise et scalable ?",
        "Résister à la fraude et à l'usurpation",
        "Garder une haute précision en conditions réelles",
        "Rester déployable sans coût excessif",
    ], top=1.5)


def slide_06_existant(slide):
    add_title_block(slide, "Analyse de l'existant", "Processus manuel et fragmenté")
    add_bullets(slide, [
        "Soumission des documents → revue agent → contrôle tiers → décision",
        "Délais importants (heures à jours)",
        "Résultats incohérents selon l'agent",
        "Traçabilité et audit insuffisants",
        "Scalabilité limitée",
    ], top=1.5)


def slide_07_solution(slide):
    add_title_block(slide, "Solution proposée — E-Hawiya", "Automatisée · auditable · scalable")
    add_cards(slide, [
        ("OCR", "Extraction et validation des données d'identité"),
        ("Comparaison faciale", "Photo document vs selfie"),
        ("Vivacité", "Vidéo anti-spoof"),
        ("Moteur de décision", "Score pondéré → approbation / revue / rejet"),
    ], top=1.45)


def slide_08_besoins(slide):
    add_title_block(slide, "Analyse des besoins", "Métier · technique · sécurité")
    add_cards(slide, [
        ("Métier", "Accélérer et fiabiliser la vérification pour la CNI"),
        ("Technique", "Architecture microservices maintenable"),
        ("Sécurité", "Résistance à la fraude · traçabilité complète"),
    ], top=1.5)


def slide_09_bf(slide):
    add_title_block(slide, "Besoins fonctionnels (BF)", "Fonctionnalités réalisées pendant le stage")
    add_cards(slide, [
        ("Parcours citoyen", "Inscription · OTP · progression sauvegardée"),
        ("Capture & upload", "CIN / passeport · selfie · vidéo vivacité"),
        ("OCR & validation", "Extraction et contrôle des champs"),
        ("Biométrie & vivacité", "Face match + détection anti-spoof"),
        ("Moteur de décision", "Score OCR + face + vivacité"),
        ("Portail staff", "Revue opérateur · admin · audit"),
    ])


def slide_10_bnf(slide):
    add_title_block(slide, "Besoins non fonctionnels (BNF)", "Critères de qualité du prototype")
    add_bullets(slide, [
        "Sécurité — JWT · RBAC · bcrypt · protection des pièces",
        "Performance — objectifs < 2 s (API) · < 10 s (pipeline IA)",
        "Disponibilité — repli gracieux si service IA indisponible",
        "Scalabilité — microservices Docker indépendants",
        "Maintenabilité — mono-repo · NestJS / FastAPI séparés",
    ], top=1.5)


def slide_11_acteurs(slide):
    add_title_block(slide, "Acteurs")
    add_cards(slide, [
        ("Citoyen", "Créer une demande · capturer documents · suivre le parcours"),
        ("Opérateur", "Consulter les dossiers · approuver / rejeter"),
        ("Administrateur", "Gérer les comptes staff · rôles et accès"),
        ("Auditeur", "Consulter les journaux d'audit · conformité"),
    ], top=1.45)


def slide_12_conception(slide):
    add_title_block(slide, "Conception", "Modélisation et architecture logicielle")
    add_cards(slide, [
        ("Modèle de domaine", "Identity · artifacts · scores · audit"),
        ("Interactions", "APIs REST entre microservices"),
        ("Workflow", "Soumission → analyse IA → décision finale"),
        ("Séparation", "UI · gateway · domaine · services IA"),
    ])


def slide_13_uml_intro(slide):
    add_title_block(slide, "Diagrammes UML", "Vues structurelle, comportementale et déploiement")
    add_bullets(slide, [
        "Diagramme de cas d'utilisation",
        "Diagramme de classes",
        "Diagramme de séquence",
        "Diagramme de déploiement",
    ], top=1.55)


def slide_14_usecase(slide):
    add_title_block(slide, "Diagramme de cas d'utilisation", "Citoyen · Opérateur · Admin · Auditeur")


def slide_15_class(slide):
    add_title_block(slide, "Diagramme de classes", "Identity · Artifacts · Scores · AuditLog")


def slide_16_sequence(slide):
    add_title_block(slide, "Diagramme de séquence", "Upload → OCR → face → vivacité → décision")


def slide_17_deploy(slide):
    add_title_block(slide, "Diagramme de déploiement", "Docker · ports 3000–3001 · IA 8000–8005")


def slide_18_method(slide):
    add_title_block(slide, "Méthodologie", "Approche itérative-incrémentale (inspirée Agile)")
    add_bullets(slide, [
        "Analyse — besoins, parties prenantes, cadre légal",
        "Conception — architecture, APIs, parcours utilisateur",
        "Implémentation — microservices · Docker",
        "Tests — intégration · sécurité",
        "Revue — amélioration continue à chaque cycle",
    ], top=1.5)


def slide_19_arch(slide):
    add_title_block(slide, "Architecture et technologies", "Microservices · mono-repo · Docker Compose")
    add_box(slide, Inches(0.75), Inches(1.45), Inches(4.3), Inches(2.2),
            "Couches runtime\n\nClient → React SPA\nGateway → NestJS\nDomaine → Identity Service\nIA → OCR · Face · Liveness · Decision\nDonnées → MongoDB",
            size=BODY_PT, color=SLATE)
    add_box(slide, Inches(5.2), Inches(1.45), Inches(4.3), Inches(2.2),
            "Stack technique\n\nFrontend : React · TypeScript\nBackend : NestJS · FastAPI\nBase : MongoDB\nDéploiement : Docker",
            size=BODY_PT, color=SLATE)
    add_box(slide, Inches(0.75), Inches(4.0), Inches(8.75), Inches(0.55),
            "Outils de développement : Git · Docker · Cursor IDE (assistance au code — hors architecture déployée)",
            size=SMALL_PT, color=MUTED)


def slide_20_demo(slide):
    add_title_block(slide, "Démonstration", "Parcours complet en conditions réelles")
    add_box(slide, Inches(0.75), Inches(1.5), Inches(4.5), Inches(4.8),
            "1. Connexion & création du dossier\n\n"
            "2. Capture document & OCR\n\n"
            "3. Selfie & vidéo vivacité\n\n"
            "4. Analyse IA automatique\n\n"
            "5. Décision & vue opérateur / audit",
            size=BODY_PT, color=SLATE)
    add_box(slide, Inches(5.5), Inches(1.8), Inches(4.0), Inches(3.5),
            "[ Captures d'écran ]\n\n"
            "Login · OCR · Face match\n"
            "Dashboard opérateur · Audit",
            size=BODY_PT, bold=True, color=MUTED, align=PP_ALIGN.CENTER)


def slide_21_perspectives(slide):
    add_title_block(slide, "Perspectives d'évolution")
    add_box(slide, Inches(0.75), Inches(1.45), Inches(4.2), Inches(4.5),
            "Court terme\n"
            "• Durcissement sécurité (TLS, chiffrement)\n"
            "• Ajustement seuils IA · tests de charge",
            size=BODY_PT, color=SLATE)
    add_box(slide, Inches(5.1), Inches(1.45), Inches(4.2), Inches(4.5),
            "Moyen terme\n"
            "• Kubernetes · haute disponibilité\n"
            "• Intégration registre national / APIs État",
            size=BODY_PT, color=SLATE)
    add_box(slide, Inches(0.75), Inches(4.2), Inches(8.5), Inches(1.0),
            "Architecture cible : Load balancer → cluster microservices → MongoDB répliqué · monitoring centralisé",
            size=BODY_PT, bold=True, color=NAVY)


def slide_22_conclusion(slide):
    add_title_block(slide, "Conclusion", "Bilan du stage")
    add_box(slide, Inches(0.75), Inches(1.45), Inches(8.5), Inches(0.9),
            "Prototype opérationnel livré : parcours complet, IA intégrée, portail staff et audit.",
            size=BODY_PT, color=SLATE)
    add_cards(slide, [
        ("Gain de temps", "Pipeline automatisé"),
        ("Cohérence", "Décisions objectives par scores IA"),
        ("Traçabilité", "Audit complet des opérations"),
        ("Sécurité", "Vivacité + biométrie anti-fraude"),
    ], top=2.5)


BUILDERS = {
    2: slide_02_plan,
    3: slide_03_intro,
    4: slide_04_etude,
    5: slide_05_probleme,
    6: slide_06_existant,
    7: slide_07_solution,
    8: slide_08_besoins,
    9: slide_09_bf,
    10: slide_10_bnf,
    11: slide_11_acteurs,
    12: slide_12_conception,
    13: slide_13_uml_intro,
    14: slide_14_usecase,
    15: slide_15_class,
    16: slide_16_sequence,
    17: slide_17_deploy,
    18: slide_18_method,
    19: slide_19_arch,
    20: slide_20_demo,
    21: slide_21_perspectives,
    22: slide_22_conclusion,
}


def main():
    if not PPT.exists():
        raise SystemExit(f"Not found: {PPT}")

    prs = Presentation(str(PPT))
    for idx, builder in BUILDERS.items():
        rebuild_slide(prs.slides[idx - 1], builder)
        print(f"  cleaned slide {idx}")

    out = Path(__file__).resolve().parent / "Ehawiya_presentation_clean.pptx"
    prs.save(str(PPT))
    prs.save(str(out))
    print(f"\nDone — {PPT}")
    print(f"Copy — {out}")


if __name__ == "__main__":
    main()
