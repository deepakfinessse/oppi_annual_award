import React, { useState, useEffect } from 'react';
import { getScientistApplication, getApplicationReview, getFileUrl } from '../../utils/api';
import { downloadApplicationZip } from '../../utils/applicationDownload';
import { FileText, Video, Download, CheckCircle, ExternalLink, Loader2, Play, X } from 'lucide-react';
import './ApplicationPreview.css';

const isImageFile = (fileNameOrPath) => {
  if (!fileNameOrPath) return false;
  const cleanName = fileNameOrPath.split('?')[0].split('#')[0];
  return /\.(png|jpe?g|webp|gif|bmp|svg)$/i.test(cleanName);
};

const ApplicationPreview = ({ appId }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [videoModalFile, setVideoModalFile] = useState(null);
  const [videoPlayError, setVideoPlayError] = useState(false);

  const handleDownloadFile = async (file, fallbackName = 'attachment') => {
    const fUrl = getFileUrl(file?.FilePath || file?.filePath);
    const fName = file?.FileName || file?.fileName || fallbackName;
    if (!fUrl) return;
    try {
      const resp = await fetch(fUrl);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const blob = await resp.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = fName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(blobUrl);
    } catch {
      const a = document.createElement('a');
      a.href = fUrl;
      a.download = fName;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  };

  const handleDownloadFormZip = async () => {
    if (!data) return;
    setDownloadingZip(true);
    try {
      await downloadApplicationZip(data);
    } catch (err) {
      console.error('Failed to download application ZIP:', err);
      alert('Failed to download application ZIP. Please try again.');
    } finally {
      setDownloadingZip(false);
    }
  };

  useEffect(() => {
    if (!appId) return;

    const loadApp = async () => {
      setLoading(true);
      setError('');
      try {
        // Try getting comprehensive review/application data
        let response = null;
        try {
          response = await getApplicationReview(appId);
        } catch (e) {
          response = await getScientistApplication(appId);
        }
        setData(response);
      } catch (err) {
        console.error('Failed to load application preview:', err);
        setError('Failed to load application details. Make sure you have the correct permissions.');
      } finally {
        setLoading(false);
      }
    };

    loadApp();
  }, [appId]);

  if (!appId) {
    return (
      <div className="preview-placeholder">
        <p>Select an application from the list to view details.</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="preview-loading">
        <span className="spinner"></span>
        <p>Loading application #{appId ? String(appId).padStart(2, '0') : ''} details...</p>
      </div>
    );
  }

  if (error) {
    return <div className="preview-error">⚠️ {error}</div>;
  }

  if (!data) return null;

  const pInfo = data.personal_info;
  const fileUploads = data.file_uploads || [];
  const { applicant_detail: ad, application_detail: apd } = data;

  const compName = pInfo?.company_name || ad?.instituteName || data.user_organisation || '—';
  const categoryName = pInfo?.award_category || apd?.category || '—';
  const editedRepName = `${ad?.firstName || ''} ${ad?.lastName || ''}`.trim();
  const repName = pInfo?.representative_name || editedRepName || data.user_name || '—';
  const designation = pInfo?.designation || '—';
  const genderVal = ad?.gender || data.user?.gender || '—';
  const emailVal = ad?.email || data.user_email || '—';
  const mobileVal = ad?.mobile || data.user_mobile || '—';
  const briefDesc = pInfo?.company_brief || apd?.briefStatement || '';

  return (
    <div className="app-preview-container">
      <div className="preview-top-bar">
        <h3 className="preview-app-title" style={{ margin: 0, borderBottom: 'none', paddingBottom: 0 }}>
          Application ID: #{appId ? String(appId).padStart(2, '0') : ''}
        </h3>
        <button
          type="button"
          className="preview-download-zip-btn"
          onClick={handleDownloadFormZip}
          disabled={downloadingZip}
          title="Download applicant details, brief description, uploaded documents and videos (ZIP)"
        >
          {downloadingZip ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
          <span>{downloadingZip ? 'Preparing ZIP...' : 'Download Form (ZIP)'}</span>
        </button>
      </div>

      {/* SECTION 1 - NOMINATION & COMPANY DETAILS */}
      <div className="preview-section-card">
        <h4 className="preview-card-title">Section 1 – Member Company & Representative Details</h4>
        <div className="preview-fields-layout">
          {[
            ['Award Category', categoryName],
            ['OPPI Member Company', compName],
            ['Representative Name', repName],
            ['Designation', designation],
            ['Gender', genderVal],
            ['Email Address', emailVal],
            ['Mobile Number', mobileVal],
            ['Submission Status', data.status || '—'],
          ].map(([label, val]) => (
            <div key={label} className="preview-data-field">
              <span className="field-label">{label}</span>
              <span className="field-value" style={label === 'Award Category' ? { fontWeight: '700', color: '#1F4E38' } : {}}>{val}</span>
            </div>
          ))}
        </div>
      </div>

      {/* SECTION 2 - BRIEF DESCRIPTION */}
      <div className="preview-section-card">
        <h4 className="preview-card-title">Section 2 – Brief Description of the Nomination</h4>
        {briefDesc ? (
          <div className="preview-data-field full-row text-block">
            <span className="field-value pre-wrap" style={{ lineHeight: '1.6', fontSize: '14px', color: '#2d3748' }}>{briefDesc}</span>
          </div>
        ) : (
          <p className="no-data-text">No brief description provided.</p>
        )}
      </div>

      {/* SECTION 3 - ATTACHED DOCUMENTS & MEDIA */}
      {fileUploads && fileUploads.length > 0 && (
        <div className="preview-section-card">
          <h4 className="preview-card-title">Section 3 – Supporting Documents & Videos ({fileUploads.length})</h4>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '12px', marginTop: '12px' }}>
            {fileUploads.map((file, idx) => {
              const fUrl = getFileUrl(file.FilePath || file.filePath);
              const fName = file.FileName || file.fileName || `Attachment ${idx + 1}`;
              const isVid = (file.Section || file.section) === 'video' || /\.(mp4|mov|avi|webm)$/i.test(fName);
              const fSize = file.FileSize || file.fileSize;
              const sizeMB = fSize ? (fSize / (1024 * 1024)).toFixed(1) + ' MB' : '';

              return (
                <div key={file.Id || file.id || idx} style={{ border: '1px solid #e2e8f0', borderRadius: '8px', padding: '12px', backgroundColor: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', overflow: 'hidden' }}>
                    {isVid ? <Video size={24} style={{ color: '#0F5257', flexShrink: 0 }} /> : <FileText size={24} style={{ color: '#1F4E38', flexShrink: 0 }} />}
                    <div style={{ overflow: 'hidden' }}>
                      <div style={{ fontWeight: '600', fontSize: '13px', color: '#1a202c', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '170px' }} title={fName}>
                        {fName}
                      </div>
                      <div style={{ fontSize: '11px', color: '#718096' }}>
                        {(file.Section || file.section || 'File').toUpperCase()} {sizeMB && `• ${sizeMB}`}
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                    {isVid ? (
                      <button
                        type="button"
                        onClick={() => { setVideoPlayError(false); setVideoModalFile(file); }}
                        style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '30px', height: '30px', borderRadius: '6px', backgroundColor: '#e0f2fe', color: '#0369a1', border: 'none', cursor: 'pointer' }}
                        title="Play video"
                      >
                        <Play size={15} />
                      </button>
                    ) : (
                      <a href={fUrl} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '30px', height: '30px', borderRadius: '6px', backgroundColor: '#edf2f7', color: '#2b6cb0', textDecoration: 'none' }} title="Open file">
                        <ExternalLink size={16} />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDownloadFile(file, fName)}
                      style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '30px', height: '30px', borderRadius: '6px', backgroundColor: '#dcfce7', color: '#15803d', border: 'none', cursor: 'pointer' }}
                      title="Download file"
                    >
                      <Download size={15} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* OPTIONAL LEGACY ATTACHMENTS (IF PRESENT) */}
      {apd && (apd.patents?.length > 0 || apd.cvFilePath || apd.authCertFilePath) && (
        <div className="preview-section-card">
          <h4 className="preview-card-title">Additional Attached Documents</h4>
          <div className="preview-files-row">
            {apd.cvFilePath && (
              <div className="preview-data-field">
                <span className="field-label">Curriculum Vitae</span>
                <span className="field-value">
                  <a href={getFileUrl(apd.cvFilePath)} target="_blank" rel="noreferrer" className="preview-file-link">
                    📄 View CV Document ↗
                  </a>
                </span>
              </div>
            )}
            {apd.authCertFilePath && (
              <div className="preview-data-field">
                <span className="field-label">Authentication Certificate</span>
                <span className="field-value">
                  <a href={getFileUrl(apd.authCertFilePath)} target="_blank" rel="noreferrer" className="preview-file-link">
                    📄 View Certificate ↗
                  </a>
                </span>
              </div>
            )}
          </div>
        </div>
      )}
      {/* INLINE VIDEO PLAYER MODAL */}
      {videoModalFile && (
        <div
          style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.65)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}
          onClick={() => setVideoModalFile(null)}
        >
          <div
            style={{ background: '#fff', borderRadius: '12px', width: '92%', maxWidth: '760px', overflow: 'hidden', boxShadow: '0 24px 60px rgba(0,0,0,0.3)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', borderBottom: '1px solid #e2e8f0' }}>
              <strong style={{ fontSize: '14px', color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {videoModalFile.FileName || videoModalFile.fileName || 'Uploaded Video'}
              </strong>
              <button
                type="button"
                onClick={() => setVideoModalFile(null)}
                style={{ border: 'none', background: '#f1f5f9', borderRadius: '6px', width: '30px', height: '30px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
              >
                <X size={16} />
              </button>
            </div>
            <div style={{ background: '#0f172a', display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '240px', maxHeight: '65vh' }}>
              {!videoPlayError ? (
                <video
                  key={getFileUrl(videoModalFile.FilePath || videoModalFile.filePath)}
                  src={getFileUrl(videoModalFile.FilePath || videoModalFile.filePath)}
                  controls
                  playsInline
                  preload="metadata"
                  style={{ width: '100%', maxHeight: '65vh', background: '#000' }}
                  onError={() => setVideoPlayError(true)}
                />
              ) : (
                <div style={{ padding: '2rem', color: '#cbd5e1', textAlign: 'center', fontSize: '14px' }}>
                  This video format cannot be played directly in your browser. Use the Download button below to view it on your device.
                </div>
              )}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', padding: '10px 16px', background: '#f8fafc', borderTop: '1px solid #e2e8f0' }}>
              <button
                type="button"
                onClick={() => handleDownloadFile(videoModalFile, 'video.mp4')}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: '#16a34a', color: '#fff', border: 'none', borderRadius: '6px', padding: '7px 14px', fontWeight: 600, fontSize: '13px', cursor: 'pointer' }}
              >
                <Download size={14} />
                <span>Download Video</span>
              </button>
              <button
                type="button"
                onClick={() => setVideoModalFile(null)}
                style={{ background: '#e2e8f0', color: '#1e293b', border: 'none', borderRadius: '6px', padding: '7px 14px', fontWeight: 600, fontSize: '13px', cursor: 'pointer' }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ApplicationPreview;
