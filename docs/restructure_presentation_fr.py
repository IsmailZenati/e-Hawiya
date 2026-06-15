"""
Restructure E-Hawiya presentation per supervisor feedback (French plan, synthèse).
File: Ehawiya_presentation_revised_backup.pptx.pptx
"""
from __future__ import annotations

from pathlib import Path

from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE_TYPE
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor

PPT = Path(r"C:\Users\Ismail Zenati\Downloads\Ehawiya_presentation_revised_backup.pptx.pptx")

NAVY = RGBColor(0x0F, 0x3B, 0x63)
SLATE = RGBColor(0x1E, 0x29, 0x3B)
MUTED = RGBColor(0x64, 0x74, 0x8B)

# 0-based slide indices — new playback order (drops « Why » & « Critique » as separate slides)
NEW_ORDER = [
    0,   # Titre
    1,   # Plan
    2,   # Introduction (CNI)
    4,   # Étude préliminaire
    5,   # Problématique
    6,   # Analyse existant (+ limites fusionnées)
    8,   # Solution proposée
    11,  # Analyse des besoins
    12,  # BF
    13,  # BNF
    21,  # Acteurs (ex slide vide 22)
    14,  # Conception
    15,  # Diagrammes UML (intro)
    18,  # Cas d'utilisation
    16,  # Classe
    17,  # Séquence
    19,  # Déploiement
    9,   # Méthodologie
    10,  # Architecture
    20,  # Démonstration
    22,  # Perspectives (ex slide vide 23)
    23,  # Conclusion
]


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


def set_pair(slide, title_needle: str, title: str, body: str):
    sh = find_by_contains(slide, title_needle)
    if sh:
        set_text(sh, title, bold=True, size=15, color=NAVY)
    # body: next textbox by position is fragile — use known names where possible


def reorder_slides(prs: Presentation, order: list[int]):
    sld_id_lst = prs.slides._sldIdLst
    elements = list(sld_id_lst)
    sld_id_lst.clear()
    for idx in order:
        sld_id_lst.append(elements[idx])


def patch_summary(slide):
    set_text(find_by_contains(slide, "Summary", 3), "Plan de présentation", bold=True, size=28, color=NAVY)
    # Titres principaux uniquement — sous-parties détaillées sur les diapositives
    toc = [
        ("Introduction", "1. Introduction"),
        ("Presentation of the host", "2. Étude préliminaire"),
        ("General context", "3. Problématique"),
        ("Preliminary phase", "4. Analyse de l'existant"),
        ("Problem statement", "5. Solution proposée"),
        ("Analysis of the existing", "6. Analyse des besoins"),
        ("Critique of the", ""),
        ("Proposed solution", "7. Conception"),
        ("Requirements analysis", "8. Méthodologie"),
        ("Functional requirements", ""),
        ("Non-functional", ""),
        ("Design", "9. Architecture et technologies"),
        ("Main diagrams", ""),
        ("Demonstration", "10. Démonstration"),
        ("Current progress", ""),
        ("Methodology", ""),
        ("Conclusion", "11. Conclusion et perspectives"),
    ]
    for needle, replacement in toc:
        sh = find_by_contains(slide, needle, 3)
        if not sh:
            continue
        if replacement:
            set_text(sh, replacement, size=13, color=SLATE)
        else:
            set_text(sh, "", size=1)


def patch_intro(slide):
    set_text(find_by_contains(slide, "Host Organization", 5), "Introduction", bold=True, size=28, color=NAVY)
    set_text(find_by_contains(slide, "Centre National", 5), "Projet E-Hawiya — vérification d'identité numérique", size=14, color=SLATE)
    set_text(
        find_by_contains(slide, "Central IT authority", 10),
        "Contexte CNI · enjeux : fraude, onboarding distant, conformité",
        size=13,
        color=SLATE,
    )
    set_text(find_by_contains(slide, "Infrastructure", 5), "Organisme d'accueil — CNI", bold=True, size=14, color=NAVY)
    set_text(find_by_contains(slide, "Data centers", 5), "Autorité IT de l'État · e-gouvernement · cybersécurité", size=12, color=SLATE)
    set_text(find_by_contains(slide, "Cybersecurity", 5), "Objectif du stage", bold=True, size=14, color=NAVY)
    set_text(
        find_by_contains(slide, "Cybersecurity for state", 5),
        "Concevoir une plateforme de vérification fiable, traçable et automatisée",
        size=12,
        color=SLATE,
    )
    set_text(find_by_contains(slide, "E-Government", 5), "Livrable", bold=True, size=14, color=NAVY)
    set_text(find_by_contains(slide, "E-government digital", 5), "Prototype opérationnel en microservices (Docker)", size=12, color=SLATE)


def patch_etude(slide):
    set_text(find_by_contains(slide, "Preliminary Study", 5), "Étude préliminaire", bold=True, size=28, color=NAVY)
    set_text(
        find_by_contains(slide, "Feasibility study", 10),
        "Étude de faisabilité avant conception",
        size=14,
        color=MUTED,
    )


def patch_problematique(slide):
    set_text(find_by_contains(slide, "Core Challenge", 5), "Problématique", bold=True, size=28, color=NAVY)
    set_text(
        find_by_contains(slide, "Secure, accurate", 10),
        "Comment vérifier une identité de façon fiable, précise et scalable ?",
        size=14,
        color=SLATE,
    )
    set_text(find_by_contains(slide, "Problem Statement", 5), "", size=1)


def patch_existant(slide):
    set_text(find_by_contains(slide, "Existing System", 5), "Analyse de l'existant", bold=True, size=28, color=NAVY)
    set_text(
        find_by_contains(slide, "Manual, fragmented", 10),
        "Processus manuel, fragmenté, lent — peu traçable",
        size=14,
        color=SLATE,
    )
    set_text(
        find_by_contains(slide, "Delays", 5),
        "Limites : délais · incohérence · faible scalabilité · audit insuffisant",
        size=13,
        color=SLATE,
    )


def patch_solution(slide):
    set_text(find_by_contains(slide, "Proposed Solution", 5), "Solution proposée — E-Hawiya", bold=True, size=26, color=NAVY)
    set_text(
        find_by_contains(slide, "AI-assisted verification", 10),
        "Plateforme modulaire IA : OCR · visage · vivacité · décision",
        size=13,
        color=SLATE,
    )


def patch_analyse_besoins(slide):
    set_text(find_by_contains(slide, "Requirements Analysis", 5), "Analyse des besoins", bold=True, size=28, color=NAVY)
    set_text(
        find_by_contains(slide, "Three dimensions", 10),
        "Trois axes : métier · technique · sécurité",
        size=14,
        color=MUTED,
    )
    set_text(find_by_contains(slide, "Business", 4), "Métier", bold=True, size=14, color=NAVY)
    set_text(find_by_contains(slide, "Faster verification", 5), "Accélérer et fiabiliser la vérification", size=12, color=SLATE)
    set_text(find_by_contains(slide, "Technical", 4), "Technique", bold=True, size=14, color=NAVY)
    set_text(find_by_contains(slide, "Modular microservices", 5), "Architecture microservices maintenable", size=12, color=SLATE)
    set_text(find_by_contains(slide, "Security", 4), "Sécurité", bold=True, size=14, color=NAVY)
    set_text(find_by_contains(slide, "Secure & fully", 5), "Résistance à la fraude · traçabilité", size=12, color=SLATE)


def patch_bf(slide):
    set_text(find_by_contains(slide, "Functional Requirements", 5), "Besoins fonctionnels (BF)", bold=True, size=26, color=NAVY)
    sub = find_by_contains(slide, "Capabilities the system", 10) or find_by_contains(slide, "Fonctionnalités", 5)
    if sub:
        set_text(sub, "Fonctionnalités réalisées pendant le stage", size=14, color=MUTED)
    pairs = [
        ("TextBox 4", "TextBox 5", "Parcours citoyen", "Inscription · OTP · progression sauvegardée"),
        ("TextBox 6", "TextBox 7", "Capture & upload", "CIN/passeport · selfie · vidéo vivacité"),
        ("TextBox 8", "TextBox 9", "OCR & validation", "Extraction et contrôle des champs"),
        ("TextBox 10", "TextBox 11", "Biométrie & vivacité", "Face match + détection anti-spoof"),
        ("TextBox 12", "TextBox 13", "Moteur de décision", "Score OCR + face + vivacité"),
        ("TextBox 14", "TextBox 15", "Portail staff", "Revue opérateur · admin · audit"),
    ]
    for tn, bn, title, body in pairs:
        t, b = find_shape(slide, tn), find_shape(slide, bn)
        if t:
            set_text(t, title, bold=True, size=14, color=NAVY)
        if b:
            set_text(b, body, size=12, color=SLATE)


def patch_bnf(slide):
    set_text(find_by_contains(slide, "Non-Functional", 5), "Besoins non fonctionnels (BNF)", bold=True, size=24, color=NAVY)
    sub = find_by_contains(slide, "How well the system", 10) or find_by_contains(slide, "Critères", 5)
    if sub:
        set_text(sub, "Critères de qualité du prototype", size=14, color=MUTED)
    nfr = [
        ("TextBox 14", "TextBox 15", "Sécurité", "JWT · RBAC · bcrypt · données protégées"),
        ("TextBox 26", "TextBox 27", "Performance", "Objectifs < 2 s (API) · < 10 s (IA)"),
        ("TextBox 38", "TextBox 39", "Disponibilité", "Repli gracieux si service IA indisponible"),
        ("TextBox 50", "TextBox 51", "Scalabilité", "Microservices Docker indépendants"),
        ("TextBox 62", "TextBox 63", "Maintenabilité", "Mono-repo · NestJS / FastAPI séparés"),
    ]
    for tn, bn, title, body in nfr:
        t, b = find_shape(slide, tn), find_shape(slide, bn)
        if t:
            set_text(t, title, bold=True, size=14, color=NAVY)
        if b:
            set_text(b, body, size=12, color=SLATE)


def patch_acteurs(slide):
    box = slide.shapes.add_textbox(Inches(0.8), Inches(1.2), Inches(11.5), Inches(5.5))
    set_text(
        box,
        "Acteurs du système\n\n"
        "Citoyen\n"
        "· Créer une demande · capturer documents · suivre le parcours\n\n"
        "Opérateur\n"
        "· Consulter les dossiers · approuver / rejeter après revue\n\n"
        "Administrateur\n"
        "· Gérer les comptes staff · rôles et accès\n\n"
        "Auditeur\n"
        "· Consulter les journaux d'audit · conformité",
        size=16,
        color=SLATE,
    )
    box.text_frame.paragraphs[0].font.bold = True
    box.text_frame.paragraphs[0].font.size = Pt(26)
    box.text_frame.paragraphs[0].font.color.rgb = NAVY


def patch_conception(slide):
    set_text(find_by_contains(slide, "PHASE 2", 3), "Conception", bold=True, size=28, color=NAVY)
    set_text(find_by_contains(slide, "Design", 4), "", size=1)
    set_text(
        find_by_contains(slide, "From requirements to", 10),
        "Modélisation et architecture logicielle",
        size=14,
        color=MUTED,
    )


def patch_diagrams_intro(slide):
    set_text(find_by_contains(slide, "Main Diagrams", 5), "Diagrammes UML", bold=True, size=28, color=NAVY)
    set_text(
        find_by_contains(slide, "Structure, behaviour", 10),
        "Vues structurelle, comportementale et déploiement",
        size=14,
        color=MUTED,
    )


def patch_use_case(slide):
    set_text(find_by_contains(slide, "Use Case", 5), "Diagramme de cas d'utilisation", bold=True, size=24, color=NAVY)
    set_text(find_by_contains(slide, "Citizen", 5), "Citoyen · Opérateur · Admin · Auditeur", size=13, color=SLATE)
    sh = find_by_contains(slide, "It clarifies what each", 20)
    if sh:
        set_text(sh, "", size=1)


def patch_class(slide):
    set_text(find_by_contains(slide, "Class Diagram", 5), "Diagramme de classes", bold=True, size=24, color=NAVY)
    set_text(
        find_by_contains(slide, "Core entities", 10),
        "Identity · Artifacts · Scores · AuditLog",
        size=13,
        color=SLATE,
    )


def patch_sequence(slide):
    set_text(find_by_contains(slide, "Sequence Diagram", 5), "Diagramme de séquence", bold=True, size=24, color=NAVY)
    set_text(
        find_by_contains(slide, "Flow: upload", 10),
        "Parcours : upload → OCR → face → vivacité → décision",
        size=13,
        color=SLATE,
    )


def patch_deployment(slide):
    set_text(find_by_contains(slide, "Deployment", 5), "Diagramme de déploiement", bold=True, size=24, color=NAVY)
    set_text(
        find_by_contains(slide, "Frontend :8080", 10),
        "Conteneurs Docker · ports 3000–3001 · IA 8000–8005",
        size=13,
        color=SLATE,
    )


def patch_methodology(slide):
    set_text(find_by_contains(slide, "Development Methodology", 5), "Méthodologie", bold=True, size=28, color=NAVY)
    set_text(
        find_by_contains(slide, "Iterative & incremental", 10),
        "Approche itérative-incrémentale (inspirée Agile)",
        size=14,
        color=MUTED,
    )


def patch_architecture(slide):
    set_text(find_by_contains(slide, "Architecture & Technologies", 5), "Architecture et technologies", bold=True, size=24, color=NAVY)
    sub = find_by_contains(slide, "Runtime microservices", 10)
    if sub:
        set_text(sub, "Microservices · mono-repo · Docker Compose", size=13, color=MUTED)


def patch_demo(slide):
    set_text(find_by_contains(slide, "Demonstration", 5), "Démonstration", bold=True, size=28, color=NAVY)
    set_text(find_by_contains(slide, "Live walkthrough", 10), "Parcours complet en conditions réelles", size=14, color=MUTED)


def patch_perspectives(slide):
    box = slide.shapes.add_textbox(Inches(0.7), Inches(1.0), Inches(11.8), Inches(5.8))
    set_text(
        box,
        "Perspectives d'évolution\n\n"
        "Court terme\n"
        "· Durcissement sécurité (TLS, chiffrement au repos)\n"
        "· Ajustement des seuils IA · tests de charge\n\n"
        "Moyen terme\n"
        "· Déploiement Kubernetes · haute disponibilité\n"
        "· Intégration registre national / APIs État\n\n"
        "Architecture cible\n"
        "· Load balancer → cluster microservices → MongoDB répliqué\n"
        "· File d'attente pour pics de vérification · monitoring centralisé",
        size=15,
        color=SLATE,
    )
    box.text_frame.paragraphs[0].font.bold = True
    box.text_frame.paragraphs[0].font.size = Pt(26)
    box.text_frame.paragraphs[0].font.color.rgb = NAVY


def patch_conclusion(slide):
    set_text(find_by_contains(slide, "CONCLUSION", 3), "Conclusion", bold=True, size=22, color=NAVY)
    set_text(find_by_contains(slide, "Current Progress", 5), "Conclusion et bilan", bold=True, size=24, color=NAVY)
    set_text(
        find_by_contains(slide, "Core architecture", 10),
        "Prototype fonctionnel livré : parcours complet + IA + revue staff",
        size=13,
        color=SLATE,
    )
    set_text(find_by_contains(slide, "Platform Value", 5), "Apport pour la CNI", bold=True, size=14, color=NAVY)
    vals = [
        ("Faster Verification", "Gain de temps", "Pipeline automatisé"),
        ("Better Consistency", "Cohérence", "Décisions objectives par scores IA"),
        ("Stronger Traceability", "Traçabilité", "Audit complet des opérations"),
        ("Improved Fraud", "Sécurité", "Vivacité + biométrie anti-fraude"),
    ]
    for needle, title, body in vals:
        sh_t = find_by_contains(slide, needle, 5)
        if sh_t:
            set_text(sh_t, title, bold=True, size=13, color=NAVY)
        # body is usually the next sibling textbox — find by partial body text
        sh_b = find_by_contains(slide, needle.split()[0], 3)
        for n2, _, btext in vals:
            if n2 == needle:
                sh_b2 = find_by_contains(slide, "Faster processing" if "Faster" in needle else "Consistent" if "Better" in needle else "Full audit" if "Traceability" in needle else "Stronger fraud", 3)
                if sh_b2:
                    set_text(sh_b2, body, size=12, color=SLATE)
                break


def main():
    if not PPT.exists():
        raise SystemExit(f"Not found: {PPT}")

    prs = Presentation(str(PPT))

    # Patch BEFORE reorder (indices refer to original positions)
    patch_summary(prs.slides[1])
    patch_intro(prs.slides[2])
    patch_etude(prs.slides[4])
    patch_problematique(prs.slides[5])
    patch_existant(prs.slides[6])
    patch_solution(prs.slides[8])
    patch_analyse_besoins(prs.slides[11])
    patch_bf(prs.slides[12])
    patch_bnf(prs.slides[13])
    patch_acteurs(prs.slides[21])
    patch_conception(prs.slides[14])
    patch_diagrams_intro(prs.slides[15])
    patch_use_case(prs.slides[18])
    patch_class(prs.slides[16])
    patch_sequence(prs.slides[17])
    patch_deployment(prs.slides[19])
    patch_methodology(prs.slides[9])
    patch_architecture(prs.slides[10])
    patch_demo(prs.slides[20])
    patch_perspectives(prs.slides[22])
    patch_conclusion(prs.slides[23])

    reorder_slides(prs, NEW_ORDER)

    prs.save(str(PPT))
    print(f"Restructured ({len(NEW_ORDER)} slides): {PPT}")


if __name__ == "__main__":
    main()
