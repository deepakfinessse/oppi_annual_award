import JSZip from 'jszip';
import { BASE_URL, getHeaders, getFileUrl, getApplicationReview } from './api';

const escapeHtml = (val) =>
  String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const formatDateTimeIST = (dateStr) => {
  if (!dateStr) return '—';
  try {
    let str = String(dateStr).trim();
    if (!str.endsWith('Z') && !/[+-]\d{2}:?\d{2}$/.test(str)) {
      str = str.replace(' ', 'T') + 'Z';
    }
    const d = new Date(str);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Kolkata'
    });
  } catch {
    return '—';
  }
};

const formatFileSize = (bytes) => {
  if (!bytes || isNaN(bytes)) return '';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
};

const formatStatus = (status) => {
  const s = String(status || 'DRAFT').toUpperCase().trim();
  if (s === 'DRAFT') return 'Draft';
  if (s === 'SUBMITTED') return 'Submitted';
  if (s === 'UNDER_JURY_REVIEW') return 'Under Jury Review';
  if (s === 'VALIDATOR_APPROVED') return 'Validator Approved';
  if (s === 'VALIDATOR_REJECTED') return 'Validator Rejected';
  if (s === 'JURY_APPROVED') return 'Jury Approved';
  if (s === 'JURY_REJECTED') return 'Jury Rejected';
  if (s === 'PANEL_APPROVED') return 'Panel Approved';
  if (s === 'PANEL_REJECTED') return 'Panel Rejected';
  return s.replace(/_/g, ' ');
};

/**
 * Normalizes application payloads from:
 *  - GET /api/application/{id}
 *  - GET /api/application/review/{id}
 *  - ApplicationForm local state object
 */
const normalizeApplicationPayload = (appData) => {
  const pInfo = appData.personal_info || {};
  const ad = appData.applicant_detail || {};
  const apd = appData.application_detail || {};
  const userObj = appData.user || {};

  const appId = appData.id || appData.appId || '';
  const status = appData.status || appData.appStatus || 'DRAFT';
  const submittedAt = appData.submitted_at || appData.submittedAt || null;

  const awardCategory =
    appData.awardCategory ||
    pInfo.award_category ||
    apd.category ||
    '—';

  const organisationName =
    appData.organisationName ||
    pInfo.company_name ||
    userObj.organisation ||
    appData.user_organisation ||
    ad.instituteName ||
    ad.InstituteName ||
    '—';

  const repFromUser = `${userObj.first_name || userObj.firstName || ''} ${userObj.last_name || userObj.lastName || ''}`.trim();
  const repFromAd = `${ad.firstName || ad.FirstName || ''} ${ad.lastName || ad.LastName || ''}`.trim();
  const representativeName =
    appData.representativeName ||
    pInfo.representative_name ||
    (appData.user_name && appData.user_name.trim()) ||
    repFromAd ||
    repFromUser ||
    '—';

  const designation =
    appData.designation ||
    pInfo.designation ||
    '—';

  const gender =
    appData.gender ||
    userObj.gender ||
    ad.gender ||
    ad.Gender ||
    '—';

  const emailId =
    appData.emailId ||
    userObj.email ||
    appData.user_email ||
    ad.email ||
    ad.Email ||
    '—';

  const mobileNumber =
    appData.mobileNumber ||
    userObj.mobile ||
    appData.user_mobile ||
    ad.mobile ||
    ad.Mobile ||
    '—';

  const briefDescription =
    appData.briefDescription ??
    pInfo.company_brief ??
    apd.briefStatement ??
    '';

  let documentFiles = [];
  let videoFiles = [];

  if (Array.isArray(appData.documentFiles) || Array.isArray(appData.videoFiles)) {
    documentFiles = Array.isArray(appData.documentFiles) ? appData.documentFiles : [];
    videoFiles = Array.isArray(appData.videoFiles) ? appData.videoFiles : [];
  } else {
    const uploads = Array.isArray(appData.file_uploads) ? appData.file_uploads : [];
    uploads.forEach((f) => {
      const sec = String(f.Section || f.section || '').toLowerCase();
      const name = String(f.FileName || f.fileName || '');
      const isVideo = sec === 'video' || /\.(mp4|mov|avi|webm|mkv)$/i.test(name);
      if (isVideo) {
        videoFiles.push(f);
      } else {
        documentFiles.push(f);
      }
    });
  }

  // Include legacy attachments if present
  if (apd.cvFilePath) {
    documentFiles = [
      ...documentFiles,
      {
        FileName: apd.cvFileName || 'Curriculum_Vitae.pdf',
        FilePath: apd.cvFilePath,
        Section: 'document'
      }
    ];
  }
  if (apd.authCertFilePath) {
    documentFiles = [
      ...documentFiles,
      {
        FileName: apd.authCertFileName || 'Authentication_Certificate.pdf',
        FilePath: apd.authCertFilePath,
        Section: 'document'
      }
    ];
  }

  return {
    appId,
    status,
    submittedAt,
    awardCategory,
    organisationName,
    representativeName,
    designation,
    gender,
    emailId,
    mobileNumber,
    briefDescription,
    documentFiles,
    videoFiles
  };
};

const buildSummaryBodyHtml = (info) => {
  const {
    appId,
    status,
    submittedAt,
    awardCategory,
    organisationName,
    representativeName,
    designation,
    gender,
    emailId,
    mobileNumber,
    briefDescription,
    documentFiles,
    videoFiles
  } = info;

  const docRows = documentFiles
    .map((d, idx) => {
      const name = d.FileName || d.fileName || `document_${idx + 1}`;
      const sizeStr = formatFileSize(d.FileSize || d.fileSize);
      return `<tr><td>Document</td><td>${escapeHtml(name)}</td><td>${escapeHtml(sizeStr || '—')}</td><td>Documents/${escapeHtml(name)}</td></tr>`;
    })
    .join('');

  const vidRows = videoFiles
    .map((v, idx) => {
      const name = v.FileName || v.fileName || `video_${idx + 1}`;
      const sizeStr = formatFileSize(v.FileSize || v.fileSize);
      return `<tr><td>Video</td><td>${escapeHtml(name)}</td><td>${escapeHtml(sizeStr || '—')}</td><td>Videos/${escapeHtml(name)}</td></tr>`;
    })
    .join('');

  const noFilesRow =
    documentFiles.length === 0 && videoFiles.length === 0
      ? '<tr><td colspan="4">No files attached.</td></tr>'
      : '';

  return `
  <div class="header">
    <h1>Organisation of Pharmaceutical Producers of India (OPPI)</h1>
    <p class="subtitle">OPPI Annual Awards — Application Form Details &bull; Application #${escapeHtml(appId ? String(appId).padStart(2, '0') : '—')}</p>
  </div>

  <div class="section-box">
    <div class="section-title">1. Applicant &amp; Organisation Details</div>
    <table>
      <tr><th>Application ID</th><td><strong>#${escapeHtml(appId ? String(appId).padStart(2, '0') : '—')}</strong></td></tr>
      <tr><th>Award Category</th><td><strong>${escapeHtml(awardCategory)}</strong></td></tr>
      <tr><th>Organisation Name</th><td>${escapeHtml(organisationName)}</td></tr>
      <tr><th>Representative Name</th><td>${escapeHtml(representativeName)}</td></tr>
      <tr><th>Designation</th><td>${escapeHtml(designation)}</td></tr>
      <tr><th>Gender</th><td>${escapeHtml(gender)}</td></tr>
      <tr><th>Email Id</th><td>${escapeHtml(emailId)}</td></tr>
      <tr><th>Mobile Number</th><td>${escapeHtml(mobileNumber)}</td></tr>
      <tr><th>Application Status</th><td><strong>${escapeHtml(formatStatus(status))}</strong></td></tr>
      <tr><th>Submitted On</th><td>${escapeHtml(formatDateTimeIST(submittedAt))}</td></tr>
    </table>
  </div>

  <div class="section-box">
    <div class="section-title">2. Brief Description</div>
    <div class="desc-content">${escapeHtml(briefDescription || 'No description provided.')}</div>
  </div>

  <div class="section-box">
    <div class="section-title">3. Uploaded Files &amp; Videos</div>
    <table>
      <thead>
        <tr>
          <th style="width: 16%;">Type</th>
          <th style="width: 40%;">File Name</th>
          <th style="width: 16%;">Size</th>
          <th style="width: 28%;">Location in ZIP</th>
        </tr>
      </thead>
      <tbody>
        ${docRows}
        ${vidRows}
        ${noFilesRow}
      </tbody>
    </table>
  </div>

  <div class="footer">
    Generated on ${escapeHtml(new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }))} IST &bull; OPPI Annual Awards
  </div>`;
};

const SUMMARY_STYLES = `
  body { font-family: 'Segoe UI', Calibri, Arial, sans-serif; color: #1e293b; margin: 36px; line-height: 1.6; }
  .header { border-bottom: 3px solid #009be3; padding-bottom: 12px; margin-bottom: 24px; }
  h1 { color: #009be3; font-size: 22px; margin: 0 0 6px 0; }
  .subtitle { color: #64748b; font-size: 13.5px; margin: 0; }
  .section-box { border: 1px solid #cbd5e1; border-radius: 8px; padding: 18px; margin-bottom: 22px; }
  .section-title { font-size: 15.5px; font-weight: bold; color: #0f172a; margin-bottom: 12px; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th, td { border: 1px solid #cbd5e1; padding: 9px 12px; text-align: left; font-size: 13px; vertical-align: top; }
  th { background: #f8fafc; color: #0f172a; width: 30%; font-weight: bold; }
  td { color: #334155; }
  .desc-content { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 14px; white-space: pre-wrap; font-size: 13.5px; color: #334155; margin-top: 8px; }
  .footer { font-size: 11.5px; color: #94a3b8; margin-top: 28px; border-top: 1px solid #e2e8f0; padding-top: 10px; }
`;

/**
 * Generates and downloads a ZIP archive for a single application containing:
 *  - Application_Form_Details.html (printable web summary)
 *  - Application_Form_Details.doc (Microsoft Word compatible summary)
 *  - Documents/<uploaded documents>
 *  - Videos/<uploaded videos>
 */
export const downloadApplicationZip = async (appData) => {
  if (!appData) throw new Error('Application data is required.');

  const info = normalizeApplicationPayload(appData);
  const zip = new JSZip();

  const bodyHtml = buildSummaryBodyHtml(info);

  const summaryHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>OPPI Annual Awards - Application #${escapeHtml(info.appId)}</title>
  <style>${SUMMARY_STYLES}</style>
</head>
<body>${bodyHtml}</body>
</html>`;

  const wordDocHtml = `<html xmlns:o="urn:schemas-microsoft-com:office:office"
  xmlns:w="urn:schemas-microsoft-com:office:word"
  xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="utf-8">
  <title>OPPI Annual Awards - Application #${escapeHtml(info.appId)}</title>
  <style>${SUMMARY_STYLES}</style>
</head>
<body>${bodyHtml}</body>
</html>`;

  zip.file('Application_Form_Details.html', summaryHtml);
  zip.file('Application_Form_Details.doc', '\ufeff' + wordDocHtml);

  const allFiles = [
    ...info.documentFiles.map((f, idx) => ({ ...f, folder: 'Documents', fallbackName: `document_${idx + 1}` })),
    ...info.videoFiles.map((f, idx) => ({ ...f, folder: 'Videos', fallbackName: `video_${idx + 1}` }))
  ];

  const usedPaths = new Set();
  for (const file of allFiles) {
    const rawPath = file.FilePath || file.filePath;
    const fUrl = getFileUrl(rawPath);
    let fName = (file.FileName || file.fileName || file.fallbackName).replace(/[/\\]/g, '_');

    let zipEntryPath = `${file.folder}/${fName}`;
    let counter = 1;
    while (usedPaths.has(zipEntryPath)) {
      const dotIdx = fName.lastIndexOf('.');
      const uniqueName = dotIdx > 0
        ? `${fName.slice(0, dotIdx)}_${counter}${fName.slice(dotIdx)}`
        : `${fName}_${counter}`;
      zipEntryPath = `${file.folder}/${uniqueName}`;
      counter += 1;
    }
    usedPaths.add(zipEntryPath);

    if (fUrl) {
      try {
        const resp = await fetch(fUrl);
        if (resp.ok) {
          const blob = await resp.blob();
          zip.file(zipEntryPath, blob);
        } else {
          console.warn(`Failed to fetch ${fName} (${resp.status}) for ZIP.`);
        }
      } catch (err) {
        console.warn(`Could not add ${fName} to ZIP:`, err);
      }
    }
  }

  const content = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(content);
  const a = document.createElement('a');
  a.href = url;
  const safeOrg = String(info.organisationName || 'OPPI_Nomination')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 50) || 'OPPI_Nomination';
  const paddedId = info.appId ? String(info.appId).padStart(2, '0') : '';
  a.download = `OPPI_Application_${paddedId}_${safeOrg}.zip`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

/**
 * Fetches full application details (including brief description & file uploads)
 * and downloads the complete ZIP package.
 */
export const fetchAndDownloadApplicationZip = async (appId, { isReviewer = false } = {}) => {
  if (!appId) throw new Error('Application ID is required.');

  let data;
  if (isReviewer) {
    data = await getApplicationReview(appId);
  } else {
    const res = await fetch(`${BASE_URL}/application/${appId}`, {
      headers: getHeaders()
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.message || 'Failed to load application details.');
    }
    data = await res.json();
  }

  await downloadApplicationZip(data);
};
