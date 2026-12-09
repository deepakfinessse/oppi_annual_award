export const ORGANISATIONS = [
  'AbbVie India',
  'ACG Associated Capsules Pvt. Ltd.',
  'Amgen Technology Pvt. Ltd.',
  'Astellas Pharma India Pvt. Ltd.',
  'AstraZeneca Pharma India Ltd.',
  'Bayer Pharmaceuticals Pvt. Ltd.',
  'Bristol-Myers Squibb India Pvt. Ltd.',
  'Docfliq Private Limited',
  'Eisai Pharmaceuticals India Pvt. Ltd.',
  'Eli Lilly and Company (India) Pvt. Ltd.',
  'Ferring India M&S',
  'Galderma India Pvt Ltd',
  'GlaxoSmithKline Pharmaceuticals Ltd.',
  'IMS Health Information Solutions India Pvt. Ltd. (IQVIA)',
  'Indegene Ltd.',
  'Insignia Learning Pvt. Ltd.',
  'Johnson & Johnson Private Ltd.',
  'Laboratoires Griffon Pvt. Ltd.',
  'Martin & Harris Pvt. Ltd.',
  'Medreich Limited (a Meiji Group Company)',
  'Medulla Communications Pvt Ltd.',
  'Merck Specialities Pvt. Ltd.',
  'Miltenyi Biotec India Private Limited',
  'MSD Pharmaceuticals Pvt. Ltd.',
  'Nishith Desai Associates',
  'Novartis Healthcare Private Limited',
  'Novo Nordisk India Pvt. Ltd.',
  'Otsuka Pharmaceutical India Pvt. Ltd.',
  'Parexel International (India) Private Limited',
  'Pfizer Ltd.',
  'Pharmapoint (India) Pvt Ltd',
  'Roche Products (India) Pvt. Ltd.',
  'Sanofi Consumer Healthcare India Limited',
  'Sanofi India Ltd.',
  'Servier India Pvt. Ltd.',
  'Takeda Pharmaceuticals India Pvt. Ltd.',
  'Veeva Software Systems India Private Limited'
];

const normalizeOrgCore = (name) =>
  String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\b(pvt|private|ltd|limited|india|pharma|pharmaceutical|pharmaceuticals|biopharmaceuticals|healthcare|technology|specialties|specialities|company|and|the|a)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export const isOrgMatch = (itemOrg, filterOrg) => {
  if (!filterOrg || filterOrg === 'ALL') return true;
  if (!itemOrg) return false;
  const a = String(itemOrg).trim().toLowerCase();
  const b = String(filterOrg).trim().toLowerCase();
  if (a === b || a.includes(b) || b.includes(a)) return true;

  // Fallback core-name match so legacy saved org names still match updated official names
  const coreA = normalizeOrgCore(a);
  const coreB = normalizeOrgCore(b);
  if (coreA && coreB && (coreA === coreB || coreA.includes(coreB) || coreB.includes(coreA))) {
    return true;
  }
  return false;
};
