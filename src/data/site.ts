/**
 * Plain business data shared by the UI, the search-engine metadata (JSON-LD) and the
 * build-time pre-renderer. Keep this file free of React, DOM and `import.meta.env` so it
 * can also run in Node during `vite build`.
 */

export const SITE = {
  url: 'https://canishasharma.com',
  name: 'Nisha Sharma',
  brand: 'Nisha Sharma — Tax, GST & Compliance',
  jobTitle: 'Tax & GST Consultant',
  tagline: 'Tax · GST · Compliance',
  description:
    'Nisha Sharma is a tax and GST consultant in Mayur Vihar Phase-3, Delhi, helping individuals and growing businesses with ITR filing, GST registration and returns, tax audit, tax planning and company registration — with clear pricing and personal attention.',
  email: 'nishashrm75@gmail.com',
  locality: 'Mayur Vihar Phase-3',
  region: 'Delhi',
  country: 'IN',
  hoursText: 'Mon–Fri 9am–6pm · Sat 9am–2pm',
  openingHours: [
    { days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], opens: '09:00', closes: '18:00' },
    { days: ['Saturday'], opens: '09:00', closes: '14:00' },
  ],
  twitterHandle: '@nishashrm75',
  ogImage: '/og-image.png',
  ogImageAlt: 'Nisha Sharma — Tax, GST & Compliance, Mayur Vihar Phase-3, Delhi',
  locale: 'en_IN',
  language: 'en-IN',
} as const;

export const SOCIAL_LINKS = [
  { network: 'LinkedIn', href: 'https://www.linkedin.com/in/-nisha-sharma/' },
  { network: 'X', href: 'https://x.com/nishashrm75' },
  { network: 'YouTube', href: 'https://youtube.com/@finsightswithnisha' },
  { network: 'Medium', href: 'https://medium.com/@nishashrm75' },
] as const;

export interface ServiceInfo {
  id: 'itr' | 'gst' | 'audit' | 'company';
  title: string;
  summary: string;
  features: string[];
  price: string;
  /** Numeric starting price in INR, for structured data. */
  priceValue: number;
  priceNote: string;
  duration: string;
}

export const SERVICES: ServiceInfo[] = [
  {
    id: 'itr',
    title: 'Income Tax Returns',
    summary: 'Accurate ITR filing for salaried individuals, freelancers and businesses — with every eligible deduction claimed.',
    features: ['Individual & business ITR filing', 'Tax planning & optimisation', 'Refund processing support', 'Assessments & appeals'],
    price: '₹1,500',
    priceValue: 1500,
    priceNote: 'starting',
    duration: '2–3 business days',
  },
  {
    id: 'gst',
    title: 'GST Registration & Filing',
    summary: 'End-to-end GST compliance — registration, monthly or quarterly returns and input tax credit reconciliation.',
    features: ['GST registration & setup', 'Monthly / quarterly returns', 'Input tax credit optimisation', 'Ongoing compliance management'],
    price: '₹2,500',
    priceValue: 2500,
    priceNote: 'per month',
    duration: 'Ongoing support',
  },
  {
    id: 'audit',
    title: 'Tax Audit',
    summary: 'Statutory tax audits and internal reviews that keep you compliant and surface savings you might be missing.',
    features: ['Statutory tax audits', 'Internal tax reviews', 'Compliance assessment', 'Risk management'],
    price: '₹15,000',
    priceValue: 15000,
    priceNote: 'starting',
    duration: '1–2 weeks',
  },
  {
    id: 'company',
    title: 'Company Registration',
    summary: 'Private limited, LLP and partnership incorporation with all documentation and post-registration compliance handled.',
    features: ['Private limited company setup', 'LLP & partnership registration', 'Documentation & compliance', 'Post-registration support'],
    price: '₹8,000',
    priceValue: 8000,
    priceNote: 'starting',
    duration: '7–10 business days',
  },
];

export const FAQS = [
  {
    q: 'How much will my work cost?',
    a: 'Each service has a transparent starting price (for example, ITR filing from ₹1,500). The exact fee depends on the complexity of your case — you get a clear quote upfront after our first conversation, before any work starts.',
  },
  {
    q: 'What documents do I need for filing my ITR?',
    a: 'Usually your PAN and Aadhaar, Form 16 or salary slips, bank statements and interest certificates, proofs for deductions (80C, 80D and so on), capital-gains statements if you invest, and your AIS / Form 26AS.',
  },
  {
    q: 'What is the difference between GSTR-1 and GSTR-3B?',
    a: 'GSTR-1 reports the details of your outward supplies (your sales invoices). GSTR-3B is the summary return where you declare totals, claim input tax credit and actually pay the GST due. Both need to match — mismatches are a common trigger for notices.',
  },
  {
    q: 'I received a notice from the Income Tax department. Can you help?',
    a: "Yes. Assessments and appeals are part of my income-tax work. Share the notice and I'll explain what it means, what is being asked, and how we should respond — and by when.",
  },
  {
    q: 'How quickly will you get back to me?',
    a: 'Every enquiry sent through the contact form gets a reply within 24 hours.',
  },
];
