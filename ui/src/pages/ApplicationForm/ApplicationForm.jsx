import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import {
  clearTokens,
  getHeaders,
  getUser,
  getFileUrl,
  getMySubmissions,
  getCompanySubmittedCategories,
  createApplication,
  deleteMyApplication
} from '../../utils/api';
import {
  FileText,
  Video,
  UploadCloud,
  CheckCircle,
  X,
  LogOut,
  Lock,
  ChevronDown,
  Check,
  Download,
  ArrowLeft,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Trash2,
  ArrowRight,
  List,
  Plus,
  FileEdit,
  Loader2
} from 'lucide-react';
import { downloadApplicationZip, fetchAndDownloadApplicationZip } from '../../utils/applicationDownload';
import oppiLogo from '../../assets/Oppi-logo.png';
import exactFigmaBg from '../../assets/form-bg.jpg';
import Footer from '../../components/Footer/Footer';
import './ApplicationForm.css';

import { AWARD_CATEGORIES } from '../../constants/categories';

const BASE_URL = import.meta.env.VITE_API_URL || '/api';

const normalizeCategory = (cat) => {
  if (!cat) return '';
  const trimmed = cat.trim();
  if (AWARD_CATEGORIES.includes(trimmed)) return trimmed;

  const clean = (s) => (s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const targetClean = clean(trimmed);

  // Exact alphanumeric match
  const exact = AWARD_CATEGORIES.find(c => clean(c) === targetClean);
  if (exact) return exact;

  // Substring match
  const partial = AWARD_CATEGORIES.find(c => {
    const cClean = clean(c);
    return cClean.includes(targetClean) || targetClean.includes(cClean);
  });
  if (partial) return partial;

  // Keyword-based heuristics
  if (targetClean.includes('existing')) {
    return 'OPPI Marketing Excellence Awards - Existing Pharma Product';
  }
  if (targetClean.includes('newproduct') || targetClean.includes('newpharma')) {
    return 'OPPI Marketing Excellence Awards - New Pharma Product';
  }
  if (targetClean.includes('salesforce') || targetClean.includes('sales')) {
    return 'OPPI Sales Force Excellence Award';
  }
  if (targetClean.includes('hrexcellence')) {
    return 'OPPI HR Award - HR Excellence Award';
  }
  if (targetClean.includes('diversity') || targetClean.includes('di') || targetClean.includes('inclusion')) {
    return 'OPPI HR Award - D&I Award';
  }
  if (targetClean.includes('communication') || targetClean.includes('healthcarecomm')) {
    return 'OPPI Healthcare Communications Award';
  }
  if (targetClean.includes('medicalexcellence') || targetClean.includes('medical')) {
    return 'OPPI Medical Excellence Award';
  }
  if (targetClean.includes('sustainability')) {
    return 'OPPI Sustainability Excellence Award';
  }
  if (targetClean.includes('patientcentricity') || targetClean.includes('ranjitshahani')) {
    return 'OPPI Ranjit Shahani Memorial Award For Excellence In Patient Centricity';
  }

  return trimmed;
};

const countWords = (text) => {
  if (!text || typeof text !== 'string') return 0;
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
};

// Accepts a 10-digit mobile number with optional country/trunk extension (e.g. 9876543210, +91 9876543210, 09876543210)
const validateMobileWithOptionalExt = (mobile) => {
  if (!mobile || typeof mobile !== 'string') return false;
  const trimmed = mobile.trim();
  if (!trimmed || trimmed.length > 18) return false;
  if (!/^\+?[\d\s-]+$/.test(trimmed)) return false;

  const sepMatch = trimmed.match(/^(\+\d{1,3}|91|0)[\s-]+([\d\s-]+)$/);
  if (sepMatch) {
    const restDigits = sepMatch[2].replace(/\D/g, '');
    return restDigits.length === 10;
  }

  const compact = trimmed.replace(/[\s-]+/g, '');
  if (compact.startsWith('+91')) return compact.length === 13;
  if (compact.startsWith('+')) return /^\+\d{1,3}\d{10}$/.test(compact);
  if (compact.startsWith('0')) return compact.length === 11;
  if (compact.startsWith('91') && compact.length === 12) return true;
  return /^\d{10}$/.test(compact);
};

const ApplicationForm = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryAppId = searchParams.get('appId');

  const [currentUser, setCurrentUser] = useState(getUser());
  const [appId, setAppId] = useState(queryAppId ? parseInt(queryAppId, 10) : null);
  const [formData, setFormData] = useState({
    awardCategory: '',
    organisationName: '',
    representativeName: '',
    designation: '',
    gender: currentUser?.gender || '',
    emailId: '',
    mobileNumber: '',
    briefDescription: '',
  });

  const [isCategoryDropdownOpen, setIsCategoryDropdownOpen] = useState(false);
  const categoryDropdownRef = useRef(null);

  const [documentFiles, setDocumentFiles] = useState([]);
  const [videoFiles, setVideoFiles] = useState([]);
  const [isUploadingDoc, setIsUploadingDoc] = useState(false);
  const [isUploadingVideo, setIsUploadingVideo] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [isSavingAndExiting, setIsSavingAndExiting] = useState(false);
  const [isDownloadingZip, setIsDownloadingZip] = useState(false);
  const [downloadingSubId, setDownloadingSubId] = useState(null);
  const [appSubmittedAt, setAppSubmittedAt] = useState(null);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [fieldErrors, setFieldErrors] = useState({});
  const [appStatus, setAppStatus] = useState('DRAFT');
  const [viewMode, setViewMode] = useState('dashboard'); // 'dashboard' | 'form' | 'preview'
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [showConfirmSubmitModal, setShowConfirmSubmitModal] = useState(false);
  const [videoModalFile, setVideoModalFile] = useState(null);
  const [videoPlayError, setVideoPlayError] = useState(false);

  // Submissions state
  const [submissions, setSubmissions] = useState([]);
  const [companySubmittedCategories, setCompanySubmittedCategories] = useState([]);
  const [isLoadingSubmissions, setIsLoadingSubmissions] = useState(true);
  const [isStartingNew, setIsStartingNew] = useState(false);
  const [isUnsavedNewDraft, setIsUnsavedNewDraft] = useState(false);
  const [lockedFields, setLockedFields] = useState({
    organisationName: false,
    representativeName: false,
  });
  const [deleteModalState, setDeleteModalState] = useState({ isOpen: false, submission: null, isDeleting: false });

  const loggedInUser = getUser();
  const isAdmin =
    currentUser?.role?.toUpperCase() === 'ADMIN' ||
    currentUser?.role?.toUpperCase() === 'SUPER_ADMIN' ||
    loggedInUser?.role?.toUpperCase() === 'ADMIN' ||
    loggedInUser?.role?.toUpperCase() === 'SUPER_ADMIN';
  const isReadOnly = appStatus !== 'DRAFT' && !isAdmin;

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (categoryDropdownRef.current && !categoryDropdownRef.current.contains(event.target)) {
        setIsCategoryDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const loadSubmissions = async () => {
    setIsLoadingSubmissions(true);
    try {
      const subs = await getMySubmissions();
      const list = Array.isArray(subs) ? subs : [];
      setSubmissions(list);
      return list;
    } catch (err) {
      console.error('Failed to load submissions:', err);
      return [];
    } finally {
      setIsLoadingSubmissions(false);
    }
  };

  const loadApplication = async (targetId) => {
    try {
      const endpoint = targetId
        ? `${BASE_URL}/application/${targetId}`
        : `${BASE_URL}/application/mine`;

      const res = await fetch(endpoint, {
        headers: getHeaders(),
      });
      if (res.ok) {
        const data = await res.json();
        setAppId(data.id);
        const currentStatus = data.status || 'DRAFT';
        setAppStatus(currentStatus);
        setAppSubmittedAt(data.submitted_at || data.submittedAt || null);

        if (data.user && !targetId) {
          setCurrentUser(data.user);
        }

        const repName = data.personal_info?.representative_name ||
          (data.user ? `${data.user.first_name || ''} ${data.user.last_name || ''}`.trim() : '');

        const rawCat = data.personal_info?.award_category || '';
        const matchedCategory = normalizeCategory(rawCat);

        const resolvedOrg = data.personal_info?.company_name || data.user?.organisation || '';
        const accountOrg = (data.user?.organisation || currentUser?.organisation || '').trim();
        const accountRep = (
          data.user
            ? `${data.user.first_name || ''} ${data.user.last_name || ''}`.trim()
            : `${currentUser?.first_name || ''} ${currentUser?.last_name || ''}`.trim()
        );

        setLockedFields({
          organisationName: Boolean(accountOrg),
          representativeName: Boolean(accountRep),
        });
        setIsUnsavedNewDraft(false);

        setFormData({
          awardCategory: matchedCategory,
          organisationName: resolvedOrg,
          representativeName: repName,
          designation: data.personal_info?.designation || '',
          gender: data.user?.gender || '',
          emailId: data.user?.email || '',
          mobileNumber: data.user?.mobile || '',
          briefDescription: data.personal_info?.company_brief || '',
        });

        if (data.file_uploads) {
          const docs = data.file_uploads.filter(f => f.Section === 'document' || f.section === 'document');
          const vids = data.file_uploads.filter(f => f.Section === 'video' || f.section === 'video');
          setDocumentFiles(docs);
          setVideoFiles(vids);
        }
        return data;
      }
    } catch (err) {
      console.error('Failed to load application:', err);
    }
    return null;
  };

  useEffect(() => {
    const init = async () => {
      if (!isAdmin) {
        await loadSubmissions();
      }
      const modeParam = searchParams.get('mode');
      const newParam = searchParams.get('new');

      if (queryAppId) {
        const app = await loadApplication(queryAppId);
        const isSubSubmitted = app && app.status && app.status !== 'DRAFT';
        if (isSubSubmitted && !isAdmin) {
          setViewMode('preview');
        } else {
          setViewMode(modeParam === 'preview' ? 'preview' : 'form');
        }
      } else if (newParam === '1') {
        await handleStartNewNomination();
      } else {
        if (isAdmin) {
          navigate('/admin', { replace: true });
          return;
        }
        // By default, show the Figma dashboard
        setViewMode('dashboard');
      }
    };

    init();
  }, [queryAppId, isAdmin]);

  const loadCompanySubmittedCategories = async (companyName, excludeId = null) => {
    const targetCompany = (companyName || currentUser?.organisation || '').trim();
    if (!targetCompany) {
      setCompanySubmittedCategories([]);
      return [];
    }
    try {
      const cats = await getCompanySubmittedCategories(targetCompany, excludeId);
      const list = Array.isArray(cats) ? cats : [];
      setCompanySubmittedCategories(list);
      return list;
    } catch (err) {
      console.error('Failed to load company submitted categories:', err);
      return [];
    }
  };

  useEffect(() => {
    const companyToCheck = formData.organisationName || currentUser?.organisation || '';
    if (companyToCheck) {
      loadCompanySubmittedCategories(companyToCheck, appId);
    }
  }, [formData.organisationName, currentUser?.organisation, appId, submissions.length]);

  const MAX_NOMINATIONS = 9;
  const isNominationLimitReached = submissions.length >= MAX_NOMINATIONS;

  const ensureApplicationId = async () => {
    if (appId) return appId;
    const res = await createApplication(true);
    if (res && res.id) {
      setAppId(res.id);
      return res.id;
    }
    throw new Error('Failed to initialize nomination form.');
  };

  const handleReturnToDashboard = async () => {
    if (isUnsavedNewDraft && appId && appStatus === 'DRAFT' && !isAdmin) {
      try {
        await deleteMyApplication(appId);
      } catch (err) {
        console.warn('Could not clean up unsaved new draft:', err);
      }
      setAppId(null);
      setIsUnsavedNewDraft(false);
    }
    setMessage({ type: '', text: '' });
    setFieldErrors({});
    await loadSubmissions();
    setViewMode('dashboard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartNewNomination = async () => {
    if (isNominationLimitReached) return;
    setIsStartingNew(true);
    setMessage({ type: '', text: '' });
    setFieldErrors({});
    try {
      const prefilledOrg = (currentUser?.organisation || '').trim();
      const prefilledRep = `${currentUser?.first_name || ''} ${currentUser?.last_name || ''}`.trim();

      // Do NOT create a DB draft row until the user explicitly saves as draft or uploads/submits
      setAppId(null);
      setAppStatus('DRAFT');
      setAppSubmittedAt(null);
      setIsUnsavedNewDraft(true);
      setLockedFields({
        organisationName: Boolean(prefilledOrg),
        representativeName: Boolean(prefilledRep),
      });
      setFormData({
        awardCategory: '',
        organisationName: prefilledOrg,
        representativeName: prefilledRep,
        designation: '',
        gender: currentUser?.gender || '',
        emailId: currentUser?.email || '',
        mobileNumber: currentUser?.mobile || '',
        briefDescription: '',
      });
      setDocumentFiles([]);
      setVideoFiles([]);
      await loadCompanySubmittedCategories(prefilledOrg, null);
      setViewMode('form');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      console.error('Failed to start new nomination:', err);
      setMessage({ type: 'error', text: err.message || 'Failed to initialize nomination form.' });
    } finally {
      setIsStartingNew(false);
    }
  };

  const handleEditSubmission = async (selectedId) => {
    setMessage({ type: '', text: '' });
    setFieldErrors({});
    await loadApplication(selectedId);
    setViewMode('form');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleViewSubmission = async (selectedId) => {
    setMessage({ type: '', text: '' });
    setFieldErrors({});
    await loadApplication(selectedId);
    setViewMode('preview');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const confirmDeleteSubmission = async () => {
    if (!deleteModalState.submission) return;
    if (deleteModalState.submission.status && deleteModalState.submission.status !== 'DRAFT' && !isAdmin) {
      alert('Submitted applications cannot be deleted.');
      setDeleteModalState({ isOpen: false, submission: null, isDeleting: false });
      return;
    }
    setDeleteModalState(prev => ({ ...prev, isDeleting: true }));
    try {
      await deleteMyApplication(deleteModalState.submission.id);
      await loadSubmissions();
      if (appId === deleteModalState.submission.id) {
        setAppId(null);
      }
      setDeleteModalState({ isOpen: false, submission: null, isDeleting: false });
    } catch (err) {
      console.error('Failed to delete submission:', err);
      alert(err.message || 'Failed to delete submission. Please try again.');
      setDeleteModalState(prev => ({ ...prev, isDeleting: false }));
    }
  };
// ─── Effects ──────────────────────────────────────────────────────────────
  useEffect(() => {
    // Scroll to top when the application form loads
    window.scrollTo({ top: 0, behavior: 'instant' });

    // Also ensure the header is visible
    const header = document.querySelector('.app-portal-header');
    if (header) {
      header.scrollIntoView({ block: 'start' });
    }

  }, []);
  const formatSubmissionId = (sub) => {
    if (!sub) return '—';
    if (sub.submission_id) return sub.submission_id;
    if (sub.id) return String(sub.id).padStart(8, '0');
    return '—';
  };

  const formatSubmittedDate = (sub) => {
    if (!sub) return '—';
    // Only show submitted date for submitted applications!
    const isSubmitted = sub.status && sub.status !== 'DRAFT';
    if (!isSubmitted) return '—';

    if (sub.submitted_on && sub.submitted_on !== 'Draft' && sub.submitted_on !== '—') {
      return sub.submitted_on;
    }
    if (sub.submitted_at) {
      try {
        const d = new Date(sub.submitted_at);
        return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      } catch (e) {}
    }
    return '—';
  };

  const formatStatus = (status) => {
    if (!status || status === 'DRAFT') return 'Draft';
    if (status === 'SUBMITTED') return 'Submitted';
    if (status === 'UNDER_JURY_REVIEW') return 'Under Review';
    if (status.includes('APPROVED')) return 'Approved';
    if (status.includes('REJECTED')) return 'Rejected';
    return status.replace(/_/g, ' ');
  };

  const getStatusBadgeClass = (status) => {
    const s = (status || 'DRAFT').toLowerCase();
    if (s === 'draft') return 'status-badge-draft';
    if (s === 'submitted') return 'status-badge-submitted';
    if (s.includes('approved')) return 'status-badge-approved';
    if (s.includes('rejected')) return 'status-badge-rejected';
    return 'status-badge-review';
  };

  // Find all categories already submitted for this member company (own submissions + company-wide)
  const submittedCategories = Array.from(
    new Set([
      ...submissions
        .filter(s => s.status && s.status !== 'DRAFT' && !s.status.endsWith('_REJECTED') && s.id !== appId)
        .map(s => normalizeCategory(s.category || '').toLowerCase().trim())
        .filter(Boolean),
      ...companySubmittedCategories
        .map(c => normalizeCategory(c || '').toLowerCase().trim())
        .filter(Boolean),
    ])
  );

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === 'mobileNumber') {
      let cleaned = value.replace(/[^\d+\s-]/g, '');
      if (cleaned.includes('+')) {
        const startsWithPlus = cleaned.startsWith('+');
        cleaned = (startsWithPlus ? '+' : '') + cleaned.replace(/\+/g, '');
      }
      cleaned = cleaned.slice(0, 16);
      setFormData(prev => ({ ...prev, mobileNumber: cleaned }));
      if (fieldErrors.mobileNumber) {
        setFieldErrors(prev => ({ ...prev, mobileNumber: '' }));
      }
      return;
    }

    setFormData(prev => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  const handleLogout = () => {
    clearTokens();
    navigate('/login');
  };

  const saveApplicationData = async (targetIdOverride = null) => {
    const effectiveId = targetIdOverride || appId;
    if (!effectiveId || isReadOnly) return { ok: false, message: 'Unable to save application.' };
    const res = await fetch(`${BASE_URL}/application/save/${effectiveId}`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(formData),
    });
    if (res.ok) {
      return { ok: true };
    }
    const errBody = await res.json().catch(() => ({}));
    return { ok: false, message: errBody.message || 'Failed to save application. Please check your details and try again.' };
  };

  const handleSaveDraft = async () => {
    setMessage({ type: '', text: '' });

    // Validate mobile number if entered
    if (formData.mobileNumber?.trim() && !validateMobileWithOptionalExt(formData.mobileNumber)) {
      setFieldErrors(prev => ({
        ...prev,
        mobileNumber: 'Please enter a valid 10-digit mobile number (with or without extension, e.g. +91 9876543210).'
      }));
      setMessage({ type: 'error', text: 'Please enter a valid 10-digit mobile number before saving.' });
      return;
    }

    setIsSavingDraft(true);
    try {
      const targetId = await ensureApplicationId();
      const result = await saveApplicationData(targetId);
      if (result.ok) {
        setIsUnsavedNewDraft(false);
        if (isAdmin) {
          setMessage({ type: 'success', text: 'Application changes saved successfully!' });
        } else {
          await loadSubmissions();
          setMessage({ type: 'success', text: 'Application saved as draft successfully!' });
          setViewMode('dashboard');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      } else {
        setMessage({ type: 'error', text: result.message || 'Failed to save draft. Please try again.' });
      }
    } catch (err) {
      console.error(err);
      setMessage({ type: 'error', text: err.message || 'Error connecting to server.' });
    } finally {
      setIsSavingDraft(false);
    }
  };

  // Validates form and switches to Preview mode
  const handleGoToPreview = async (e) => {
    if (e) e.preventDefault();

    const errors = {};
    if (!formData.awardCategory) {
      errors.awardCategory = 'Please select an Award Category.';
    } else if (submittedCategories.includes(normalizeCategory(formData.awardCategory).toLowerCase().trim())) {
      errors.awardCategory = `An application has already been submitted for your member company in '${formData.awardCategory}'. Please choose a different category.`;
    }
    if (!formData.organisationName?.trim()) {
      errors.organisationName = 'Please enter Organisation Name.';
    }
    if (!formData.representativeName?.trim()) {
      errors.representativeName = 'Please enter Representative Name.';
    }
    if (!formData.designation?.trim()) {
      errors.designation = 'Please enter Designation.';
    }
    if (!formData.gender || !formData.gender.trim()) {
      errors.gender = 'Please select Gender.';
    }
    if (!formData.emailId?.trim()) {
      errors.emailId = 'Please enter Email Id.';
    } else {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(formData.emailId.trim())) {
        errors.emailId = 'Please enter a valid email address.';
      }
    }
    if (!formData.mobileNumber?.trim()) {
      errors.mobileNumber = 'Please enter Mobile Number.';
    } else if (!validateMobileWithOptionalExt(formData.mobileNumber)) {
      errors.mobileNumber = 'Please enter a valid 10-digit mobile number (with or without extension, e.g. +91 9876543210).';
    }
    const descWords = countWords(formData.briefDescription);
    if (!formData.briefDescription?.trim()) {
      errors.briefDescription = 'Please provide a Brief Description.';
    } else if (descWords > 500) {
      errors.briefDescription = `Brief Description cannot exceed 500 words (currently ${descWords} words).`;
    }
    if (documentFiles.length === 0) {
      errors.documentFiles = 'Please upload the required Document (allowed formats: PDF, doc, ppt).';
    } else if (documentFiles.length > 1) {
      errors.documentFiles = 'Only 1 Document is allowed. Please remove extra documents.';
    }

    if (videoFiles.length > 1) {
      errors.videoFiles = 'Only 1 Video is allowed. Please remove extra videos.';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setMessage({ type: 'error', text: 'Please fill in all required fields marked with *.' });
      setTimeout(() => {
        const firstErrorEl = document.querySelector('.field-error-msg, .input-error');
        if (firstErrorEl) {
          firstErrorEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }, 100);
      return;
    }

    setFieldErrors({});
    setMessage({ type: '', text: '' });
    setIsSavingDraft(true);

    try {
      const targetId = await ensureApplicationId();
      const result = await saveApplicationData(targetId);
      if (!result.ok) {
        setMessage({ type: 'error', text: result.message || 'Please check your form details and try again.' });
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      setViewMode('preview');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      console.error('Error saving before preview:', err);
      setMessage({ type: 'error', text: err.message || 'Error saving application. Please try again.' });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setIsSavingDraft(false);
    }
  };

  // Save & Exit handler from preview
  const handleSaveAndExit = async () => {
    setMessage({ type: '', text: '' });

    if (formData.mobileNumber?.trim() && !validateMobileWithOptionalExt(formData.mobileNumber)) {
      setMessage({ type: 'error', text: 'Please enter a valid 10-digit mobile number (with or without extension, e.g. +91 9876543210).' });
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setIsSavingAndExiting(true);
    try {
      const targetId = await ensureApplicationId();
      const result = await saveApplicationData(targetId);
      if (result.ok) {
        setIsUnsavedNewDraft(false);
        if (isAdmin) {
          setMessage({ type: 'success', text: 'Application saved successfully. Exiting...' });
          setTimeout(() => {
            navigate('/admin');
          }, 800);
        } else {
          await loadSubmissions();
          setMessage({ type: 'success', text: 'Application saved as draft successfully!' });
          setViewMode('dashboard');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      } else {
        setMessage({ type: 'error', text: result.message || 'Failed to save application.' });
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch (err) {
      console.error(err);
      setMessage({ type: 'error', text: err.message || 'Error connecting to server.' });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setIsSavingAndExiting(false);
    }
  };

  // Final submit & exit handler
  const handleSubmitAndExit = async () => {
    if (isReadOnly) return;

    setIsSubmitting(true);
    setMessage({ type: '', text: '' });

    try {
      // Ensure latest data is saved first
      const targetId = await ensureApplicationId();
      const saveResult = await saveApplicationData(targetId);
      if (!saveResult.ok) {
        setMessage({ type: 'error', text: saveResult.message || 'Failed to save application before submission.' });
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      // Submit application
      const res = await fetch(`${BASE_URL}/application/submit/${targetId}`, {
        method: 'POST',
        headers: getHeaders(),
      });

      if (res.ok) {
        setIsUnsavedNewDraft(false);
        setAppStatus('SUBMITTED');
        setAppSubmittedAt(new Date().toISOString());
        await loadSubmissions();
        await loadCompanySubmittedCategories(formData.organisationName, targetId);
        setShowSubmitModal(true);
      } else {
        const data = await res.json().catch(() => ({}));
        setMessage({ type: 'error', text: data.message || 'Failed to submit application.' });
        await loadCompanySubmittedCategories(formData.organisationName, targetId);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch (err) {
      console.error(err);
      setMessage({ type: 'error', text: 'Error submitting application.' });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDownloadAttachedFile = async (file, fallbackName = 'attachment') => {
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
    } catch (err) {
      console.warn('Direct blob download failed, falling back to link download:', err);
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

  // Download currently open Application Form (ZIP with details + documents + videos)
  const handleDownloadZip = async () => {
    setIsDownloadingZip(true);
    try {
      await downloadApplicationZip({
        appId,
        status: appStatus,
        submittedAt: appSubmittedAt,
        ...formData,
        documentFiles,
        videoFiles
      });
    } catch (err) {
      console.error('ZIP generation failed:', err);
      alert('Could not download ZIP. Please try again.');
    } finally {
      setIsDownloadingZip(false);
    }
  };

  // Download any individual submission row directly from My Submissions table
  const handleDownloadSubmissionRow = async (subId) => {
    if (!subId) return;
    setDownloadingSubId(subId);
    try {
      await fetchAndDownloadApplicationZip(subId, { isReviewer: isAdmin });
    } catch (err) {
      console.error('Submission ZIP download failed:', err);
      alert(err.message || 'Could not download application ZIP. Please try again.');
    } finally {
      setDownloadingSubId(null);
    }
  };

  const handleFileUpload = async (section, files) => {
    if (!files || files.length === 0 || isReadOnly) return;

    const errorKey = section === 'document' ? 'documentFiles' : 'videoFiles';
    setFieldErrors(prev => ({ ...prev, [errorKey]: '' }));

    if (files.length > 1) {
      setFieldErrors(prev => ({
        ...prev,
        [errorKey]: `You can only upload 1 ${section === 'document' ? 'document' : 'video'} at a time.`
      }));
      return;
    }

    const currentFiles = section === 'document' ? documentFiles : videoFiles;
    if (currentFiles.length >= 1) {
      setFieldErrors(prev => ({
        ...prev,
        [errorKey]: `Only 1 ${section === 'document' ? 'document' : 'video'} is allowed. Please remove the existing ${section === 'document' ? 'document' : 'video'} before uploading a new one.`
      }));
      return;
    }

    const file = files[0];

    if (section === 'document') {
      const fileName = (file.name || '').toLowerCase();
      const allowedDocExtensions = ['.pdf', '.doc', '.docx', '.ppt', '.pptx'];
      const isAllowedDoc = allowedDocExtensions.some(ext => fileName.endsWith(ext));
      if (!isAllowedDoc) {
        setFieldErrors(prev => ({
          ...prev,
          documentFiles: `File "${file.name}" is not an allowed format. Allowed formats: PDF, doc, ppt.`
        }));
        return;
      }
    }

    if (section === 'video') {
      const fileName = (file.name || '').toLowerCase();
      const isAllowedVideo = fileName.endsWith('.mp4') || fileName.endsWith('.mov') ||
                             file.type === 'video/mp4' || file.type === 'video/quicktime';
      if (!isAllowedVideo) {
        setFieldErrors(prev => ({
          ...prev,
          videoFiles: `File "${file.name}" is not an allowed video. Only MP4 and MOV files are allowed.`
        }));
        return;
      }
    }

    const maxSizeBytes = section === 'video' ? 10 * 1024 * 1024 : 5 * 1024 * 1024;
    const maxMB = section === 'video' ? 10 : 5;
    if (file.size > maxSizeBytes) {
      setFieldErrors(prev => ({
        ...prev,
        [errorKey]: `File "${file.name}" exceeds the maximum allowed size of ${maxMB} MB.`
      }));
      return;
    }

    if (section === 'document') {
      setIsUploadingDoc(true);
    } else {
      setIsUploadingVideo(true);
    }

    const fd = new FormData();
    fd.append('files', file);

    try {
      const targetId = await ensureApplicationId();
      const res = await fetch(`${BASE_URL}/application/upload/${targetId}/${section}`, {
        method: 'POST',
        headers: getHeaders(false),
        body: fd,
      });
      if (res.ok) {
        const data = await res.json();
        if (section === 'document') {
          setDocumentFiles(data.files || []);
          setFieldErrors(prev => ({ ...prev, documentFiles: '' }));
        } else {
          setVideoFiles(data.files || []);
          setFieldErrors(prev => ({ ...prev, videoFiles: '' }));
        }
      } else {
        const data = await res.json().catch(() => ({}));
        setFieldErrors(prev => ({
          ...prev,
          [errorKey]: data.message || `Failed to upload ${section} file.`
        }));
      }
    } catch (err) {
      console.error(err);
      setFieldErrors(prev => ({
        ...prev,
        [errorKey]: `Error uploading ${section} file. Please check connection and try again.`
      }));
    } finally {
      if (section === 'document') {
        setIsUploadingDoc(false);
      } else {
        setIsUploadingVideo(false);
      }
    }
  };

  const handleDeleteFile = async (section, fileId) => {
    if (isReadOnly) return;
    try {
      const res = await fetch(`${BASE_URL}/application/upload/${fileId}`, {
        method: 'DELETE',
        headers: getHeaders(),
      });
      if (res.ok) {
        if (section === 'document') {
          setDocumentFiles(prev => prev.filter(f => f.Id !== fileId && f.id !== fileId));
          setFieldErrors(prev => ({ ...prev, documentFiles: '' }));
        } else {
          setVideoFiles(prev => prev.filter(f => f.Id !== fileId && f.id !== fileId));
          setFieldErrors(prev => ({ ...prev, videoFiles: '' }));
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div
      className="application-page"
      style={{
        backgroundImage: `url(${exactFigmaBg})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat'
      }}
    >
      <div className="application-page-container">
        {/* Floating Capsule Header */}
        <header className="app-floating-header">
          <div className="header-logo-section">
            <img src={oppiLogo} alt="OPPI Logo" className="header-logo-img" />
          </div>

          <div className="header-actions">
            {!isAdmin && viewMode !== 'dashboard' && (
              <button
                type="button"
                onClick={handleReturnToDashboard}
                className="btn-header-pill btn-dashboard-nav"
              >
                <List size={15} />
                <span>MY SUBMISSIONS</span>
              </button>
            )}
            {!isAdmin && (
              <Link to="/change-password" className="btn-header-pill btn-change-pwd">
                {/* <Lock size={15} /> */}
                <span>CHANGE PASSWORD</span>
              </Link>
            )}
            <button onClick={handleLogout} className="btn-header-pill btn-logout">
              <span>LOG OUT</span>
              <LogOut size={15} />
            </button>
          </div>
        </header>

        {/* Dashboard View - Exact Figma Match */}
        {viewMode === 'dashboard' ? (
          <div className="submissions-dashboard-container">
            {message.text && (
              <div className={`alert-banner ${message.type}`}>
                {message.text}
              </div>
            )}

            {/* Card 1: Nomination Form */}
            <div className="nomination-form-card">
              <div className="card-info-left">
                <div className="card-icon-badge">
                  <FileEdit size={24} />
                </div>
                <div className="card-text-block">
                  <h3>Nomination Form</h3>
                  <p>Submit a new nomination for recognition.</p>
                  {isNominationLimitReached && (
                    <p className="nomination-limit-note">
                      You have reached the maximum of {MAX_NOMINATIONS} nominations.
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                className="btn-start-nomination"
                onClick={handleStartNewNomination}
                disabled={isStartingNew || isNominationLimitReached}
                title={isNominationLimitReached ? `Maximum of ${MAX_NOMINATIONS} nominations reached` : undefined}
              >
                <span>{isStartingNew ? 'Starting...' : 'Start Nomination'}</span>
                <ArrowRight size={18} />
              </button>
            </div>

            {/* Card 2: My Submissions */}
            <div className="my-submissions-card">
              <div className="card-info-left">
                <div className="card-icon-badge">
                  <List size={24} />
                </div>
                <div className="card-text-block">
                  <h3>My Submissions</h3>
                  <p>View the list of nominations you have already submitted.</p>
                </div>
              </div>

              <div className="submissions-table-container">
                {isLoadingSubmissions ? (
                  <div className="loading-submissions-state">
                    <Loader2 size={24} className="animate-spin" />
                    <span>Loading your nominations...</span>
                  </div>
                ) : submissions.length === 0 ? (
                  <div className="empty-submissions-state">
                    <FileText size={36} color="#94a3b8" />
                    <p>No nominations submitted yet.</p>
                    <button
                      type="button"
                      className="btn-start-nomination"
                      style={{ marginTop: '0.5rem' }}
                      onClick={handleStartNewNomination}
                      disabled={isStartingNew}
                    >
                      <span>Start Nomination</span>
                      <ArrowRight size={16} />
                    </button>
                  </div>
                ) : (
                  <table className="submissions-table">
                    <thead>
                      <tr>
                        <th style={{ width: '13%' }}>Submission ID</th>
                        <th style={{ width: '20%' }}>Nominee Name</th>
                        <th style={{ width: '25%' }}>Category</th>
                        <th style={{ width: '12%' }}>Status</th>
                        <th style={{ width: '12%' }}>Submitted On</th>
                        <th style={{ width: '18%' }}>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {submissions.map((sub) => {
                        const isSubSubmitted = sub.status && sub.status !== 'DRAFT';
                        return (
                          <tr key={sub.id}>
                            <td className="submission-id-text">{formatSubmissionId(sub)}</td>
                            <td className="nominee-name-text">{sub.nominee_name || 'Nominee Name Pvt. Ltd.'}</td>
                            <td className="category-text">{sub.category || '—'}</td>
                            <td>
                              <span className={`submission-status-badge ${getStatusBadgeClass(sub.status)}`}>
                                {formatStatus(sub.status)}
                              </span>
                            </td>
                            <td className="submitted-on-text">{formatSubmittedDate(sub)}</td>
                            <td>
                              <div className="table-actions">
                                <button
                                  type="button"
                                  className={isSubSubmitted ? "btn-table-view" : "btn-table-edit"}
                                  onClick={() => isSubSubmitted ? handleViewSubmission(sub.id) : handleEditSubmission(sub.id)}
                                >
                                  {isSubSubmitted ? 'View' : 'Edit'}
                                </button>
                                {isSubSubmitted ? (
                                  <button
                                    type="button"
                                    className="btn-table-download"
                                    onClick={() => handleDownloadSubmissionRow(sub.id)}
                                    disabled={downloadingSubId === sub.id}
                                    title="Download application form details & uploaded files (ZIP)"
                                  >
                                    {downloadingSubId === sub.id ? (
                                      <Loader2 size={14} className="animate-spin" />
                                    ) : (
                                      <Download size={14} />
                                    )}
                                    <span>{downloadingSubId === sub.id ? 'Downloading...' : 'Download'}</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    className="btn-table-delete"
                                    onClick={() => setDeleteModalState({ isOpen: true, submission: sub, isDeleting: false })}
                                    title="Delete nomination"
                                  >
                                    <Trash2 size={18} />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>
        ) : (
          <>
            {!isAdmin && (
              <button
                type="button"
                className="btn-back-to-dashboard"
                onClick={handleReturnToDashboard}
              >
                <ArrowLeft size={16} />
                <span>Back to My Submissions</span>
              </button>
            )}

            {/* Page Title */}
            <div className="app-page-title-section">
              <h1 className="app-page-title">
                {viewMode === 'preview' ? '' : 'Application'}
              </h1>
            </div>

            {isAdmin && queryAppId && (
              <div style={{
                background: '#fef3c7',
                border: '1px solid #f59e0b',
                borderRadius: '10px',
                padding: '12px 18px',
                marginBottom: '20px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                color: '#92400e',
                fontWeight: 500
              }}>
                <div>
                  <strong>Admin Mode:</strong> Editing Application #{queryAppId} &bull; Status: <strong>{appStatus}</strong>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/admin')}
                  style={{
                    background: '#92400e',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '6px 14px',
                    fontSize: '13px',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  Exit to Admin Dashboard
                </button>
              </div>
            )}

            {/* ============================================================ */}
            {/* PREVIEW AND SUBMIT VIEW (Exact Figma Design) */}
            {/* ============================================================ */}
            {viewMode === 'preview' ? (
          <div className="application-card preview-card-figma">
            {/* Header row matching Figma */}
            <div className="preview-header-row">
              <div className="preview-title-group">
                <h2 className="preview-main-heading">
                  {isReadOnly ? 'Submitted Application' : 'Preview and Submit'}
                </h2>
                <p className="preview-sub-heading">
                  {isReadOnly
                    ? 'This is a view-only summary of your submitted nomination.'
                    : 'This is just the preview of your application. Check for any errors as you can not make changes after “Submit”'}
                </p>
              </div>
              <button
                type="button"
                className="btn-download-zip"
                onClick={handleDownloadZip}
                disabled={isDownloadingZip}
                title="Download application form details, brief description, uploaded documents and videos"
              >
                {isDownloadingZip ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
                <span>{isDownloadingZip ? 'DOWNLOADING...' : 'DOWNLOAD FORM (ZIP)'}</span>
              </button>
            </div>

            {message.text && (
              <div className={`alert-banner ${message.type}`}>
                {message.text}
              </div>
            )}

            {/* Inner Bordered Box matching Figma */}
            <div className="preview-details-box">
              {/* Category Header */}
              <div className="preview-category-header">
                <span className="preview-category-label">Category:</span>
                <span className="preview-category-value">{formData.awardCategory || 'Category name'}</span>
              </div>

              <div className="preview-box-divider"></div>

              {/* Two Column Grid */}
              <div className="preview-grid-two-cols">
                <div className="preview-col">
                  <div className="preview-item">
                    <span className="preview-item-label">Organisation Name</span>
                    <span className="preview-item-value">{formData.organisationName || '—'}</span>
                  </div>
                  <div className="preview-item">
                    <span className="preview-item-label">Representative Name</span>
                    <span className="preview-item-value">{formData.representativeName || '—'}</span>
                  </div>
                  <div className="preview-item">
                    <span className="preview-item-label">Designation</span>
                    <span className="preview-item-value">{formData.designation || '—'}</span>
                  </div>
                </div>

                <div className="preview-col">
                  <div className="preview-item">
                    <span className="preview-item-label">Mobile number</span>
                    <span className="preview-item-value">{formData.mobileNumber || '—'}</span>
                  </div>
                  <div className="preview-item">
                    <span className="preview-item-label">Email Id</span>
                    <span className="preview-item-value">{formData.emailId || '—'}</span>
                  </div>
                  <div className="preview-item">
                    <span className="preview-item-label">Gender</span>
                    <span className="preview-item-value">{formData.gender || '—'}</span>
                  </div>
                </div>
              </div>

              {/* Brief Description */}
              <div className="preview-desc-section">
                <label className="preview-desc-label">
                  Brief Description <span className="required">*</span>
                </label>
                <div className="preview-desc-content">
                  {formData.briefDescription || 'No description provided.'}
                </div>
              </div>
            </div>

            {/* Attached Files Section */}
            <div className="preview-attached-files-section">
              <h3 className="preview-files-heading">Attached Files</h3>
              <div className="preview-files-list">
                {documentFiles.length === 0 && videoFiles.length === 0 ? (
                  <div className="preview-no-files">No files attached.</div>
                ) : (
                  <>
                    {documentFiles.map((file, idx) => (
                      <div key={file.Id || file.id || `doc-${idx}`} className="preview-file-row">
                        <span className="preview-file-type">Document</span>
                        <span className="preview-file-name" title={file.FileName || file.fileName}>
                          {file.FileName || file.fileName || 'document.pdf'}
                        </span>
                        <div className="preview-file-actions">
                          <button
                            type="button"
                            className="btn-view-file"
                            onClick={() => window.open(getFileUrl(file.FilePath || file.filePath), '_blank', 'noopener,noreferrer')}
                          >
                            View File
                          </button>
                          <button
                            type="button"
                            className="btn-download-file"
                            onClick={() => handleDownloadAttachedFile(file, 'document.pdf')}
                            title="Download Document"
                          >
                            <Download size={14} />
                            <span>Download</span>
                          </button>
                        </div>
                      </div>
                    ))}
                    {videoFiles.map((file, idx) => (
                      <div key={file.Id || file.id || `vid-${idx}`} className="preview-file-row">
                        <span className="preview-file-type">Video</span>
                        <span className="preview-file-name" title={file.FileName || file.fileName}>
                          {file.FileName || file.fileName || 'video.mp4'}
                        </span>
                        <div className="preview-file-actions">
                          <button
                            type="button"
                            className="btn-view-file"
                            onClick={() => {
                              setVideoPlayError(false);
                              setVideoModalFile(file);
                            }}
                          >
                            Play Video
                          </button>
                          <button
                            type="button"
                            className="btn-download-file"
                            onClick={() => handleDownloadAttachedFile(file, 'video.mp4')}
                            title="Download Video"
                          >
                            <Download size={14} />
                            <span>Download</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </>
                )}
              </div>
            </div>

            {/* Bottom Actions */}
            {!isReadOnly ? (
              <div className="preview-actions-footer">
                <button
                  type="button"
                  className="btn-preview-back"
                  onClick={() => {
                    setViewMode('form');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  disabled={isSubmitting || isSavingAndExiting}
                >
                  <ArrowLeft size={16} />
                  <span>Edit Application</span>
                </button>

                <div className="preview-actions-right">
                  {isAdmin && (
                    <button
                      type="button"
                      className="btn-preview-back"
                      onClick={() => navigate('/admin')}
                      style={{ background: '#f1f5f9', color: '#334155', border: '1px solid #cbd5e1' }}
                    >
                      Exit to Admin
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn-preview-save-exit"
                    onClick={handleSaveAndExit}
                    disabled={isSubmitting || isSavingAndExiting}
                  >
                    {isSavingAndExiting ? 'Saving & Exiting...' : 'Save & Exit'}
                  </button>
                  <button
                    type="button"
                    className="btn-preview-submit-exit"
                    onClick={() => setShowConfirmSubmitModal(true)}
                    disabled={isSubmitting || isSavingAndExiting}
                  >
                    {isSubmitting ? 'Submitting...' : (isAdmin ? 'Submit / Update & Exit' : 'Submit & Exit')}
                  </button>
                </div>
              </div>
            ) : (
              <div className="preview-submitted-banner">
                <CheckCircle2 size={24} className="text-success" />
                <div className="submitted-banner-text">
                  <strong>Application Submitted Successfully</strong>
                  <span>Your application is locked and under review by the jury panel. No edits can be made.</span>
                </div>
                {!isAdmin && (
                  <button
                    type="button"
                    className="btn-back-to-dashboard"
                    style={{ marginLeft: 'auto', marginBottom: 0 }}
                    onClick={() => {
                      loadSubmissions();
                      setViewMode('dashboard');
                    }}
                  >
                    <ArrowLeft size={16} />
                    <span>Back to My Submissions</span>
                  </button>
                )}
              </div>
            )}
          </div>
        ) : (
          /* ============================================================ */
          /* APPLICATION FORM VIEW (Edit / Draft Mode) */
          /* ============================================================ */
          <div className="application-card">
            <div className="card-header">
              <h2>Fill in your details</h2>
              <p className="card-subtitle">
                All details entered during registration will be auto-filled. Please verify and complete the remaining fields.
              </p>
            </div>

            {message.text && (
              <div className={`alert-banner ${message.type}`}>
                {message.text}
              </div>
            )}

            <form onSubmit={handleGoToPreview} className="application-form" noValidate>
              {/* Row 1: Award Category */}
              <div className="form-group full-width">
                <label>
                  Award Category <span className="required">*</span>
                </label>
                <div className="custom-category-dropdown" ref={categoryDropdownRef}>
                  <button
                    type="button"
                    className={`dropdown-trigger-box ${formData.awardCategory ? 'has-selection' : ''} ${isCategoryDropdownOpen ? 'open' : ''} ${fieldErrors.awardCategory ? 'input-error' : ''}`}
                    onClick={() => !isReadOnly && setIsCategoryDropdownOpen(prev => !prev)}
                    disabled={isReadOnly}
                  >
                    <span className="dropdown-trigger-label">
                      {formData.awardCategory || 'Choose a category'}
                    </span>
                    <ChevronDown size={18} className={`dropdown-arrow-icon ${isCategoryDropdownOpen ? 'open' : ''}`} />
                  </button>

                  {isCategoryDropdownOpen && (
                    <div className="dropdown-options-menu">
                      {AWARD_CATEGORIES.map((cat, idx) => {
                        const isSelected = formData.awardCategory === cat;
                        const isAlreadySubmitted = submittedCategories.includes(normalizeCategory(cat).toLowerCase().trim());
                        return (
                          <div
                            key={idx}
                            className={`dropdown-option-row ${isSelected ? 'selected' : ''} ${isAlreadySubmitted ? 'disabled-option' : ''}`}
                            onClick={() => {
                              if (isAlreadySubmitted) return;
                              setFormData(prev => ({ ...prev, awardCategory: cat }));
                              setIsCategoryDropdownOpen(false);
                              if (fieldErrors.awardCategory) {
                                setFieldErrors(prev => ({ ...prev, awardCategory: '' }));
                              }
                            }}
                          >
                            <div className="option-text-wrapper">
                              <span className="dropdown-option-text">{cat}</span>
                              {isAlreadySubmitted && (
                                <span className="cat-submitted-badge">Already Submitted</span>
                              )}
                            </div>
                            {isSelected && <Check size={16} className="dropdown-check-icon" />}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
                {fieldErrors.awardCategory && (
                  <span className="field-error-msg">
                    <AlertCircle size={14} className="field-error-icon" />
                    {fieldErrors.awardCategory}
                  </span>
                )}
              </div>

              {/* Row 2: Organisation & Representative Name */}
              <div className="form-row two-cols">
                <div className="form-group">
                  <label>
                    Organisation Name <span className="required">*</span>
                  </label>
                  <input
                    type="text"
                    name="organisationName"
                    placeholder="enter your registered organisation name"
                    value={formData.organisationName}
                    onChange={handleChange}
                    disabled={isReadOnly || (!isAdmin && lockedFields.organisationName)}
                    title={!isAdmin && lockedFields.organisationName ? 'Pre-populated from your registered account' : undefined}
                    className={fieldErrors.organisationName ? 'input-error' : ''}
                  />
                  {fieldErrors.organisationName && (
                    <span className="field-error-msg">
                      <AlertCircle size={14} className="field-error-icon" />
                      {fieldErrors.organisationName}
                    </span>
                  )}
                </div>

                <div className="form-group">
                  <label>
                    Representative Name <span className="required">*</span>
                  </label>
                  <input
                    type="text"
                    name="representativeName"
                    placeholder="enter representative name"
                    value={formData.representativeName}
                    onChange={handleChange}
                    disabled={isReadOnly || (!isAdmin && lockedFields.representativeName)}
                    title={!isAdmin && lockedFields.representativeName ? 'Pre-populated from your registered account' : undefined}
                    className={fieldErrors.representativeName ? 'input-error' : ''}
                  />
                  {fieldErrors.representativeName && (
                    <span className="field-error-msg">
                      <AlertCircle size={14} className="field-error-icon" />
                      {fieldErrors.representativeName}
                    </span>
                  )}
                </div>
              </div>

              {/* Row 3: Designation & Gender */}
              <div className="form-row two-cols">
                <div className="form-group">
                  <label>
                    Designation <span className="required">*</span>
                  </label>
                  <input
                    type="text"
                    name="designation"
                    placeholder="enter representative designation"
                    value={formData.designation}
                    onChange={handleChange}
                    disabled={isReadOnly}
                    className={fieldErrors.designation ? 'input-error' : ''}
                  />
                  {fieldErrors.designation && (
                    <span className="field-error-msg">
                      <AlertCircle size={14} className="field-error-icon" />
                      {fieldErrors.designation}
                    </span>
                  )}
                </div>

                <div className="form-group">
                  <label>
                    Gender <span className="required">*</span>
                  </label>
                  <div className={`radio-options-group ${fieldErrors.gender ? 'input-error' : ''}`} style={fieldErrors.gender ? { border: '1px solid #ef4444', borderRadius: '8px', padding: '6px 12px' } : {}}>
                    <label className="radio-label">
                      <input
                        type="radio"
                        name="gender"
                        value="Male"
                        checked={formData.gender === 'Male'}
                        onChange={handleChange}
                        disabled={isReadOnly}
                      />
                      <span>Male</span>
                    </label>

                    <label className="radio-label">
                      <input
                        type="radio"
                        name="gender"
                        value="Female"
                        checked={formData.gender === 'Female'}
                        onChange={handleChange}
                        disabled={isReadOnly}
                      />
                      <span>Female</span>
                    </label>

                    <label className="radio-label">
                      <input
                        type="radio"
                        name="gender"
                        value="Others"
                        checked={formData.gender === 'Others'}
                        onChange={handleChange}
                        disabled={isReadOnly}
                      />
                      <span>Others</span>
                    </label>
                  </div>
                  {fieldErrors.gender && (
                    <span className="field-error-msg">
                      <AlertCircle size={14} className="field-error-icon" />
                      {fieldErrors.gender}
                    </span>
                  )}
                </div>
              </div>

              {/* Row 4: Email & Mobile Number */}
              <div className="form-row two-cols">
                <div className="form-group">
                  <label>
                    Email Id <span className="required">*</span>
                  </label>
                  <input
                    type="email"
                    name="emailId"
                    placeholder="example@mail.com"
                    value={formData.emailId}
                    onChange={handleChange}
                    disabled={isReadOnly && !isAdmin}
                    className={fieldErrors.emailId ? 'input-error' : ''}
                  />
                  {fieldErrors.emailId && (
                    <span className="field-error-msg">
                      <AlertCircle size={14} className="field-error-icon" />
                      {fieldErrors.emailId}
                    </span>
                  )}
                </div>

                <div className="form-group">
                  <label>
                    Mobile Number <span className="required">*</span>
                  </label>
                  <input
                    type="tel"
                    name="mobileNumber"
                    placeholder="+91 00000 00000"
                    maxLength={16}
                    value={formData.mobileNumber}
                    onChange={handleChange}
                    disabled={isReadOnly && !isAdmin}
                    className={fieldErrors.mobileNumber ? 'input-error' : ''}
                  />
                  {fieldErrors.mobileNumber && (
                    <span className="field-error-msg">
                      <AlertCircle size={14} className="field-error-icon" />
                      {fieldErrors.mobileNumber}
                    </span>
                  )}
                </div>
              </div>

              {/* Row 5: Brief Description */}
              <div className="form-group full-width">
                <div className="label-with-counter">
                  <label>
                    Brief Description <span className="required">*</span>
                  </label>
                  {(() => {
                    const words = countWords(formData.briefDescription);
                    const isOver = words > 500;
                    const isNear = words >= 450 && words <= 500;
                    return (
                      <span className={`word-counter-badge ${isOver ? 'over-limit' : isNear ? 'near-limit' : ''}`}>
                        {words} / 500 words
                      </span>
                    );
                  })()}
                </div>
                <textarea
                  name="briefDescription"
                  placeholder="Maximum 500 words"
                  rows={4}
                  value={formData.briefDescription}
                  onChange={handleChange}
                  disabled={isReadOnly}
                  className={fieldErrors.briefDescription ? 'input-error' : ''}
                ></textarea>
                {fieldErrors.briefDescription && (
                  <span className="field-error-msg">
                    <AlertCircle size={14} className="field-error-icon" />
                    {fieldErrors.briefDescription}
                  </span>
                )}
              </div>

              {/* Upload Document Section */}
              <div className="form-group full-width upload-section-block">
                <label>
                  Upload Document <span className="required">*</span>
                </label>
                {!isReadOnly && (
                  <div className="upload-container-split">
                    <div className={`upload-dropzone ${documentFiles.length >= 1 || isUploadingDoc ? 'upload-dropzone-disabled' : ''} ${fieldErrors.documentFiles ? 'input-error' : ''}`}>
                      {isUploadingDoc ? (
                        <>
                          <Loader2 className="upload-icon-large animate-spin" size={38} />
                          <p>Uploading document, please wait...</p>
                        </>
                      ) : documentFiles.length >= 1 ? (
                        <>
                          <FileText className="upload-icon-large" size={38} />
                          <p>1 Document uploaded. Remove the file below to upload a different one.</p>
                        </>
                      ) : (
                        <>
                          <FileText className="upload-icon-large" size={38} />
                          <p>Drop your Document here, or <span className="browse-text">browse</span></p>
                        </>
                      )}
                      <input
                        type="file"
                        accept=".pdf,.doc,.docx,.ppt,.pptx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation"
                        onChange={(e) => {
                          handleFileUpload('document', e.target.files);
                          e.target.value = '';
                        }}
                        disabled={isReadOnly || documentFiles.length >= 1 || isUploadingDoc}
                      />
                    </div>
                    <div className="upload-requirements">
                      <p className="req-title">Requirement</p>
                      <p>• Only 1 file allowed</p>
                      <p>• Allowed formats: PDF, doc, ppt</p>
                      <p>• Size: Upto 5 mb</p>
                    </div>
                  </div>
                )}

                {fieldErrors.documentFiles && (
                  <span className="field-error-msg upload-field-error">
                    <AlertCircle size={14} className="field-error-icon" />
                    {fieldErrors.documentFiles}
                  </span>
                )}

                {documentFiles.length > 0 && (
                  <div className="attached-files-list">
                    {documentFiles.map((file, idx) => {
                      const sizeMb = file.FileSize ? (file.FileSize / (1024 * 1024)).toFixed(1) : '1.2';
                      return (
                        <div key={file.Id || file.id || idx} className="file-item-card">
                          <div className="file-item-main">
                            <div className="file-info-left">
                              <FileText size={20} className="file-type-icon" />
                              <div className="file-name-meta">
                                <span className="file-name">{file.FileName || file.fileName || 'document'}</span>
                                <span className="file-size-sub">{sizeMb} MB</span>
                              </div>
                            </div>
                            <div className="file-actions-right">
                              {!isReadOnly && (
                                <button
                                  type="button"
                                  className="btn-delete-file"
                                  onClick={() => handleDeleteFile('document', file.Id || file.id)}
                                >
                                  <X size={16} />
                                </button>
                              )}
                              <CheckCircle size={18} className="file-check-icon" />
                            </div>
                          </div>
                          <div className="file-progress-track">
                            <div className="file-progress-fill"></div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Upload Video Section */}
              <div className="form-group full-width upload-section-block">
                <label>Upload Video</label>
                {!isReadOnly && (
                  <div className="upload-container-split">
                    <div className={`upload-dropzone ${videoFiles.length >= 1 || isUploadingVideo ? 'upload-dropzone-disabled' : ''} ${fieldErrors.videoFiles ? 'input-error' : ''}`}>
                      {isUploadingVideo ? (
                        <>
                          <Loader2 className="upload-icon-large animate-spin" size={38} />
                          <p>Uploading video, please wait...</p>
                        </>
                      ) : videoFiles.length >= 1 ? (
                        <>
                          <Video className="upload-icon-large" size={38} />
                          <p>1 Video uploaded. Remove the file below to upload a different one.</p>
                        </>
                      ) : (
                        <>
                          <Video className="upload-icon-large" size={38} />
                          <p>Drop your Video here, or <span className="browse-text">browse</span></p>
                        </>
                      )}
                      <input
                        type="file"
                        accept=".mp4,.mov,video/mp4,video/quicktime"
                        onChange={(e) => {
                          handleFileUpload('video', e.target.files);
                          e.target.value = '';
                        }}
                        disabled={isReadOnly || videoFiles.length >= 1 || isUploadingVideo}
                      />
                    </div>
                    <div className="upload-requirements">
                      <p className="req-title">Requirement</p>
                      <p>• Only 1 video allowed</p>
                      <p>• Format: mp4, mov only</p>
                      <p>• Size: Upto 10 mb</p>
                    </div>
                  </div>
                )}

                {fieldErrors.videoFiles && (
                  <span className="field-error-msg upload-field-error">
                    <AlertCircle size={14} className="field-error-icon" />
                    {fieldErrors.videoFiles}
                  </span>
                )}

                {videoFiles.length > 0 && (
                  <div className="attached-files-list">
                    {videoFiles.map((file, idx) => {
                      const sizeMb = file.FileSize ? (file.FileSize / (1024 * 1024)).toFixed(1) : '1.2';
                      return (
                        <div key={file.Id || file.id || idx} className="file-item-card">
                          <div className="file-item-main">
                            <div className="file-info-left">
                              <Video size={20} className="file-type-icon" />
                              <div className="file-name-meta">
                                <span className="file-name">{file.FileName || file.fileName || 'video.mp4'}</span>
                                <span className="file-size-sub">{sizeMb} MB</span>
                              </div>
                            </div>
                            <div className="file-actions-right">
                              {!isReadOnly && (
                                <button
                                  type="button"
                                  className="btn-delete-file"
                                  onClick={() => handleDeleteFile('video', file.Id || file.id)}
                                >
                                  <X size={16} />
                                </button>
                              )}
                              <CheckCircle size={18} className="file-check-icon" />
                            </div>
                          </div>
                          <div className="file-progress-track">
                            <div className="file-progress-fill"></div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Bottom Form Actions */}
              {!isReadOnly ? (
                <div className="form-actions-footer">
                  {isAdmin && (
                    <button
                      type="button"
                      className="btn-back-admin"
                      onClick={() => navigate('/admin')}
                      style={{
                        marginRight: 'auto',
                        padding: '10px 18px',
                        background: '#f1f5f9',
                        color: '#334155',
                        border: '1px solid #cbd5e1',
                        borderRadius: '8px',
                        fontWeight: 600,
                        cursor: 'pointer'
                      }}
                    >
                      ← Back to Admin
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn-save-draft"
                    onClick={handleSaveDraft}
                    disabled={isSavingDraft}
                  >
                    {isSavingDraft ? 'Saving...' : (isAdmin ? 'Save Changes' : 'Save as Draft')}
                  </button>
                  <button
                    type="submit"
                    className="btn-submit-app"
                    disabled={isSavingDraft}
                  >
                    {isAdmin ? 'Save & Review' : 'Submit'}
                  </button>
                </div>
              ) : (
                <div className="submitted-notice" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    <CheckCircle size={20} />
                    <span>Your application has been submitted and is locked for review. No editing is allowed.</span>
                  </div>
                  {!isAdmin && (
                    <button
                      type="button"
                      className="btn-back-to-dashboard"
                      style={{ marginBottom: 0 }}
                      onClick={() => {
                        loadSubmissions();
                        setViewMode('dashboard');
                      }}
                    >
                      <ArrowLeft size={16} />
                      <span>Back to My Submissions</span>
                    </button>
                  )}
                </div>
              )}
            </form>
          </div>
        )}
          </>
        )}
      </div>

      {/* Final Submission Confirmation Modal */}
      {showConfirmSubmitModal && (
        <div
          className="submission-modal-backdrop"
          onClick={() => !isSubmitting && setShowConfirmSubmitModal(false)}
        >
          <div
            className="submission-modal-box confirm-submit-modal-box"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-submit-title"
            style={{ position: 'relative' }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="confirm-modal-close-x"
              onClick={() => setShowConfirmSubmitModal(false)}
              disabled={isSubmitting}
              aria-label="Close confirmation dialog"
              title="Close"
            >
              <X size={20} />
            </button>
            <div className="submission-modal-icon confirm-warning-badge">
              <AlertCircle size={46} color="#d97706" />
            </div>
            <h3 className="submission-modal-title" id="confirm-submit-title">Confirm Submission</h3>
            <p className="submission-modal-desc confirm-submit-desc">
              Please review your application carefully, ensure that all details and documents are accurate and complete before proceeding with your submission.
            </p>
            <p className="confirm-submit-warning">
              Once submitted, you will not be able to make any changes to your application.
            </p>
            <p className="confirm-submit-question">
              Do you wish to continue with the submission?
            </p>
            <div className="submission-modal-actions">
              <button
                type="button"
                className="btn-modal-cancel"
                onClick={() => setShowConfirmSubmitModal(false)}
                disabled={isSubmitting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-modal-exit"
                onClick={() => {
                  setShowConfirmSubmitModal(false);
                  setViewMode('form');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                disabled={isSubmitting}
              >
                Edit Application
              </button>
              <button
                type="button"
                className="btn-modal-download"
                onClick={() => {
                  setShowConfirmSubmitModal(false);
                  handleSubmitAndExit();
                }}
                disabled={isSubmitting}
              >
                <span>Submit</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Inline Video Player Modal */}
      {videoModalFile && (
        <div
          className="submission-modal-backdrop"
          onClick={() => setVideoModalFile(null)}
        >
          <div
            className="video-player-modal-box"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="video-player-modal-header">
              <h3 className="video-player-modal-title" title={videoModalFile.FileName || videoModalFile.fileName}>
                <Video size={18} />
                <span>{videoModalFile.FileName || videoModalFile.fileName || 'Uploaded Video'}</span>
              </h3>
              <button
                type="button"
                className="video-modal-close-btn"
                onClick={() => setVideoModalFile(null)}
                aria-label="Close video player"
              >
                <X size={20} />
              </button>
            </div>
            <div className="video-player-modal-body">
              {!videoPlayError ? (
                <video
                  key={getFileUrl(videoModalFile.FilePath || videoModalFile.filePath)}
                  src={getFileUrl(videoModalFile.FilePath || videoModalFile.filePath)}
                  controls
                  playsInline
                  preload="metadata"
                  className="video-player-element"
                  onError={() => setVideoPlayError(true)}
                >
                  Your browser does not support embedded playback of this video format.
                </video>
              ) : (
                <div className="video-play-fallback">
                  <Video size={40} color="#64748b" />
                  <p>This video format (e.g., MOV/HEVC) cannot be played directly in your browser. Please download the video to play it on your device.</p>
                </div>
              )}
            </div>
            <div className="video-player-modal-footer">
              <button
                type="button"
                className="btn-download-file"
                onClick={() => handleDownloadAttachedFile(videoModalFile, 'video.mp4')}
              >
                <Download size={15} />
                <span>Download Video</span>
              </button>
              <button
                type="button"
                className="btn-modal-cancel"
                onClick={() => setVideoModalFile(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Submission Success Modal */}
      {showSubmitModal && (
        <div className="submission-modal-backdrop">
          <div className="submission-modal-box">
            <div className="submission-modal-icon">
              <CheckCircle2 size={54} color="#16a34a" />
            </div>
            <h3 className="submission-modal-title">Application Submitted Successfully!</h3>
            <p className="submission-modal-desc">
              Thank you for submitting your nomination. Your application is now locked and under review by the jury panel. A confirmation email has also been sent to your registered email address.
            </p>
            <div className="submission-modal-actions">
              <button
                type="button"
                className="btn-modal-download"
                onClick={handleDownloadZip}
                disabled={isDownloadingZip}
              >
                <Download size={16} />
                <span>{isDownloadingZip ? 'Downloading...' : 'Download Form (ZIP)'}</span>
              </button>
              <button
                type="button"
                className="btn-modal-view-submissions"
                onClick={() => {
                  setShowSubmitModal(false);
                  if (isAdmin) {
                    navigate('/admin');
                  } else {
                    loadSubmissions();
                    setViewMode('dashboard');
                  }
                }}
              >
                <span>{isAdmin ? 'Back to Admin Portal' : 'View My Submissions'}</span>
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteModalState.isOpen && (
        <div className="submission-modal-backdrop">
          <div className="submission-modal-box delete-confirm-modal-box">
            <div className="submission-modal-icon delete-icon-badge">
              <AlertCircle size={46} color="#dc2626" />
            </div>
            <h3 className="submission-modal-title">Delete Submission?</h3>
            <p className="submission-modal-desc">
              Are you sure you want to delete submission #{formatSubmissionId(deleteModalState.submission)}?
              {deleteModalState.submission?.category && (
                <span style={{ display: 'block', marginTop: '6px', fontWeight: 600, color: '#0f172a' }}>
                  Category: {deleteModalState.submission.category}
                </span>
              )}
              This action cannot be undone and will remove all uploaded files.
            </p>
            <div className="submission-modal-actions">
              <button
                type="button"
                className="btn-modal-exit"
                onClick={() => setDeleteModalState({ isOpen: false, submission: null, isDeleting: false })}
                disabled={deleteModalState.isDeleting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-modal-confirm-delete"
                onClick={confirmDeleteSubmission}
                disabled={deleteModalState.isDeleting}
              >
                {deleteModalState.isDeleting ? 'Deleting...' : 'Yes, Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
};

export default ApplicationForm;
