import LegalPageLayout from "../../components/common/LegalPageLayout";

const sections = [
  {
    "id": "section-1",
    "heading": "Introduction",
    "paragraphs": [
      "This policy explains cookies and similar browser technologies in the context of ILS Egypt LTd.'s public website and authenticated logistics portals. It should be read alongside the Privacy Policy, which addresses the broader handling of personal information associated with quotations, shipments and business relationships."
    ]
  },
  {
    "id": "section-2",
    "heading": "Cookies and similar technologies",
    "paragraphs": [
      "Cookies are small pieces of information stored by a browser that may be sent to a website with subsequent requests. Local storage and session storage are different browser mechanisms: they allow website code to store information without automatically sending it with each request. These distinctions matter because disabling cookies does not necessarily remove information stored using other mechanisms."
    ]
  },
  {
    "id": "section-3",
    "heading": "Session and persistent storage",
    "paragraphs": [
      "Session cookies generally expire at the end of a browser session, while persistent cookies have a specified lifetime. Session storage normally lasts for the relevant browser tab or page session. Local storage has no automatic expiry by default and may remain until application code or the user removes it. A stored authentication credential may become invalid before the browser removes its stored value."
    ]
  },
  {
    "id": "section-4",
    "heading": "My ILS and account sessions",
    "paragraphs": [
      "When you sign in to authorized online services, browser storage supports account access, session continuity and the operation of account permissions. These technologies are used for service functionality rather than advertising.",
      "Keep your account credentials confidential and sign out when you finish using a shared device."
    ]
  },
  {
    "id": "section-5",
    "heading": "User preferences",
    "paragraphs": [
      "Certain online services use browser storage to remember interface and language preferences. Removing this information may reset your selected settings without changing information held in your account."
    ]
  },
  {
    "id": "section-6",
    "heading": "Logistics operations and drafts",
    "paragraphs": [
      "Certain authenticated operational screens use browser storage to retain draft information associated with freight operations, including ocean transport and other shipment workflows. This helps preserve working entries during operational tasks. Drafts may contain commercially sensitive or shipment-related information depending on what the user enters. Local drafts should not be treated as a guaranteed backup or as proof that a shipment record has been submitted to the server."
    ]
  },
  {
    "id": "section-7",
    "heading": "Temporary service information",
    "paragraphs": [
      "Some authorized logistics workflows use temporary browser storage to maintain working information during a session. Closing a tab or clearing site data may reset the interface or require information to be retrieved again."
    ]
  },
  {
    "id": "storage-summary",
    "heading": "Browser storage and duration",
    "paragraphs": [
      "The following table describes browser storage used to support authenticated online services. Storage duration depends on the technology and the relevant service functionality."
    ],
    "table": [
      [
        "Technology",
        "Purpose",
        "Duration"
      ],
      [
        "Local storage",
        "Account access and session management",
        "Until removed or replaced; session validity may differ"
      ],
      [
        "Local storage",
        "Interface and language preferences",
        "Until removed or changed"
      ],
      [
        "Local storage",
        "Logistics drafts and working information",
        "Until removed or updated"
      ],
      [
        "Session storage",
        "Temporary service information",
        "Normally until the relevant tab session ends"
      ]
    ]
  },
  {
    "id": "section-8",
    "heading": "Public website and optional technologies",
    "paragraphs": [
      "Visiting the public website and signing in to My ILS are different activities. Browser storage used for authenticated services may not be present during an ordinary public website visit.",
      "If optional analytics or advertising technologies are introduced, this policy will be updated to describe their purposes and applicable choices. Where consent is required, it must be obtained before those technologies are used."
    ]
  },
  {
    "id": "section-9",
    "heading": "Third-party services",
    "paragraphs": [
      "External links, embedded resources or infrastructure may have their own cookie and storage practices. A third-party cookie is generally associated with a domain other than the site being visited, whereas a first-party cookie is associated with the visited site. Actual behavior depends on the deployed services and browser settings. Consult the relevant external provider's notice when accessing its service."
    ]
  },
  {
    "id": "section-10",
    "heading": "Managing browser storage",
    "paragraphs": [
      "You can review, restrict or remove cookies and other site data through your browser's privacy or site settings. Controls for cookies and other browser storage may differ. Private browsing may also limit how long information remains on your device."
    ]
  },
  {
    "id": "section-11",
    "heading": "Impact of clearing storage",
    "paragraphs": [
      "Removing authentication storage may require you to sign in again. Removing preference storage may reset the interface. Removing operational storage may discard unsaved freight entries or temporary working information. Before clearing site data, authorized operations users should confirm that important work has been saved through the appropriate system workflow. Clearing browser data does not automatically delete records already submitted to ILS Egypt LTd.."
    ]
  },
  {
    "id": "section-12",
    "heading": "Shared devices and confidentiality",
    "paragraphs": [
      "Users handling logistics documentation or customer information should avoid leaving authenticated sessions open on shared computers. Sign out when finished and follow applicable workplace procedures for managing locally stored operational information. Browser storage is not a substitute for access controls, secure document handling or the company's official recordkeeping processes."
    ]
  },
  {
    "id": "section-13",
    "heading": "Updates and contact information",
    "paragraphs": [
      "This policy may be updated when website functionality or browser technologies change.",
      "For privacy inquiries or requests to exercise your data protection rights, please contact ILS Egypt LTd. in Cairo, Egypt, using the email address below.",
      "Email: info@ilsegypt.com",
      "Telephone: +20 2 22683311 / +20 2 22683312",
      "Website: www.ilsegypt.com"
    ]
  }
];

export default function CookiePolicy() {
  return <LegalPageLayout title="Cookie Policy" intro="Understanding browser technologies across our website and logistics portals." sections={sections} relatedPath="/privacy-policy" relatedTitle="Privacy Policy" />;
}
