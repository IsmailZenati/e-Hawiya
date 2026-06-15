export type InfoPageId = 'help' | 'privacy' | 'terms' | 'accessibility';

export type InfoSection = {
  title: string;
  paragraphs?: string[];
  bullets?: string[];
};

export type InfoPageContent = {
  title: string;
  subtitle: string;
  sections: InfoSection[];
  relatedLinks?: { label: string; to: string }[];
};

export const INFO_PAGES: Record<InfoPageId, InfoPageContent> = {
  help: {
    title: 'Help centre',
    subtitle: 'Guidance for citizens completing digital identity verification on e-Hawiya.',
    sections: [
      {
        title: 'Getting started',
        paragraphs: [
          'From the home page, choose Start verification. You will walk through a guided flow: personal details, ID upload, selfie, liveness check, and a one-time code sent to your email.',
          'You can use any valid email address (Gmail, university mail such as @esprit.tn, Outlook, etc.). The code is delivered to the address you enter—not only Gmail accounts.',
        ],
      },
      {
        title: 'What you will need',
        bullets: [
          'A Tunisian CIN or passport (clear photos of front and back where applicable).',
          'A device with a working camera for selfie and liveness capture.',
          'Your phone number and an email inbox you can access during the session.',
          'A stable internet connection; uploads may take a minute on slower networks.',
        ],
      },
      {
        title: 'After you submit',
        paragraphs: [
          'Automated checks (OCR, face match, liveness) produce an initial decision. Some cases are sent for manual review by an operator. You can follow up from Sign in → Follow up using your CIN, phone, and email OTP.',
          'If approved, you receive a Digital Identifier and PIN for official sign-in on future visits.',
        ],
      },
      {
        title: 'Common issues',
        bullets: [
          'OTP not received — check spam/junk, wait a few minutes, and confirm the email on your application.',
          'Blurry ID photo — retake in good light, avoid glare, keep the document flat.',
          'Liveness failed — follow on-screen instructions in a well-lit room, face the camera directly.',
          'Session interrupted — return to Start verification; progress may be restored if you use the same CIN.',
        ],
      },
      {
        title: 'Demo environment',
        paragraphs: [
          'This platform is an academic / internship demonstration (PFE). It is not live government infrastructure. For production support you would contact the official national digital identity authority.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Start verification', to: '/verify' },
      { label: 'Sign in / follow up', to: '/login' },
      { label: 'Privacy & data protection', to: '/privacy' },
    ],
  },
  privacy: {
    title: 'Privacy & data protection',
    subtitle: 'How e-Hawiya handles personal and biometric data in this demonstration platform.',
    sections: [
      {
        title: 'Data we collect',
        bullets: [
          'Identity attributes: name, CIN, date of birth, phone, email.',
          'Document images: CIN or passport scans uploaded during verification.',
          'Biometric samples: selfie photo and short liveness video for face matching and anti-spoofing.',
          'Verification metadata: scores, decisions, timestamps, and audit events for operators.',
        ],
      },
      {
        title: 'Why we use it',
        paragraphs: [
          'Data is processed solely to verify that you are the person shown on your ID document, to detect fraud, and to let authorised staff review edge cases. Automated services (OCR, face embedding, liveness, decision engine) analyse uploaded artefacts; results are stored with your verification record.',
        ],
      },
      {
        title: 'Storage & security',
        bullets: [
          'Documents and media are stored on the identity-service file store linked to your verification record.',
          'Passwords and OTP codes are hashed; OTPs expire after a short window.',
          'API traffic should use HTTPS in deployed environments; staff areas require authenticated roles.',
        ],
      },
      {
        title: 'Retention & your rights',
        paragraphs: [
          'In this demo, data persists for testing and evaluation purposes. A production service would define retention periods, lawful basis, and citizen rights (access, correction, deletion) under applicable law such as Tunisia’s personal data protection framework.',
          'Do not submit real third-party identity documents without consent. Use test or your own documents in academic demos.',
        ],
      },
      {
        title: 'Third parties',
        paragraphs: [
          'Email delivery uses your configured SMTP provider (e.g. Gmail) to send OTP and notification messages. AI microservices process images/video inside the project infrastructure—they are not sold or shared with advertisers.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Terms of use', to: '/terms' },
      { label: 'Accessibility', to: '/accessibility' },
    ],
  },
  terms: {
    title: 'Terms of use',
    subtitle: 'Conditions for using the e-Hawiya demonstration platform.',
    sections: [
      {
        title: 'Acceptance',
        paragraphs: [
          'By accessing e-Hawiya you agree to use the service only for lawful identity verification and related demo purposes. If you do not agree, do not use the platform.',
        ],
      },
      {
        title: 'Eligibility',
        bullets: [
          'You must provide accurate information that matches your identity document.',
          'You must not impersonate another person or submit forged documents.',
          'Staff accounts are restricted to authorised operators, auditors, and administrators.',
        ],
      },
      {
        title: 'Service limitations',
        paragraphs: [
          'This is a student / internship project (PFE). Uptime, accuracy, and legal standing are not guaranteed. Automated decisions may be wrong; manual review is available for some cases.',
          'Digital Identifiers and PINs issued here are for demo sign-in only—not official national e-ID credentials.',
        ],
      },
      {
        title: 'Acceptable use',
        bullets: [
          'No probing, scraping, or attempting to bypass security controls.',
          'No uploading malware or unrelated content through file upload endpoints.',
          'No sharing staff credentials or OTP codes with others.',
        ],
      },
      {
        title: 'Liability',
        paragraphs: [
          'The project team and hosting institution provide the platform “as is” without warranty. To the extent permitted by law, they are not liable for indirect damages arising from use of this demo environment.',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Privacy & data protection', to: '/privacy' },
      { label: 'Help centre', to: '/help' },
    ],
  },
  accessibility: {
    title: 'Accessibility',
    subtitle: 'Our approach to making e-Hawiya usable for more people.',
    sections: [
      {
        title: 'Current support',
        bullets: [
          'Semantic HTML structure with labelled form fields (label + control pairing).',
          'Keyboard-focusable buttons and links with visible focus indicators.',
          'Stepper component marks the current step with aria-current where applicable.',
          'Responsive layout that adapts to smaller screens and zoom.',
          'Sufficient colour contrast on primary text and interactive elements in the default theme.',
        ],
      },
      {
        title: 'Known limitations',
        bullets: [
          'Camera capture and liveness steps require visual interaction and may be difficult without sight or fine motor control.',
          'Some status updates use toast notifications; live region announcements can be improved.',
          'Document upload relies on file picker or camera—alternatives for users who cannot photograph IDs are limited in this demo.',
        ],
      },
      {
        title: 'Tips while using the app',
        bullets: [
          'Use the latest version of Chrome, Firefox, Edge, or Safari for best camera support.',
          'Increase browser zoom (Ctrl/Cmd +) if text feels small.',
          'If a step fails, read the on-screen message and use Help centre for troubleshooting.',
        ],
      },
      {
        title: 'Feedback',
        paragraphs: [
          'Accessibility improvements are ongoing. In a production deployment, a dedicated contact channel would accept accommodation requests and WCAG conformance targets (e.g. WCAG 2.1 AA).',
        ],
      },
    ],
    relatedLinks: [
      { label: 'Help centre', to: '/help' },
      { label: 'Privacy & data protection', to: '/privacy' },
    ],
  },
};
