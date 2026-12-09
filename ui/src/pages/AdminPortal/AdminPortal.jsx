import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import Footer from '../../components/Footer/Footer';
import ApplicationPreview from '../../components/ApplicationPreview/ApplicationPreview';
import {
  getAdminApplications,
  getAdminUsers,
  getAdminPanelChairReport,
  getApplicationReview,
  getPublicPanelMembers,
  adminCreatePanelMember,
  adminUpdatePanelMember,
  adminDeletePanelMember,
  adminUploadPanelMemberImage,
  getPublicPastWinners,
  adminCreatePastWinner,
  adminUpdatePastWinner,
  adminDeletePastWinner,
  adminUploadPastWinnerImage,
  getFileUrl,
  logout,
  clearTokens,
  adminDeleteApplication
} from '../../utils/api';
import {
  exportValidatorApplicationsExcel,
  exportJuryApplicationsExcel,
  exportApplicationsExcel,
  exportRegistrationsExcel,
  exportDraftApplicationsExcel,
  exportSubmissionsExcel,
  exportEvaluationRankingExcel,
  exportJuryMembersExcel
} from '../../utils/excelExport';
import {
  exportRegistrationsWord,
  exportDraftApplicationsWord,
  exportSubmissionsDossierWord,
  exportSingleApplicationDossierWord
} from '../../utils/wordExport';
import { fetchAndDownloadApplicationZip } from '../../utils/applicationDownload';
import { LogOut, Download, Filter, Eye, EyeOff, Pencil, X, ChevronDown, Plus, Upload, Trash2, ChevronLeft, ChevronRight, FileText } from 'lucide-react';
import oppiLogo from '../../assets/OPPI-logo-black.png';
import prabhatImg from '../../assets/Prabhat.png';
import wellingImg from '../../assets/Welling.png';
import shekharImg from '../../assets/Shekhar.png';
import balaramImg from '../../assets/Balaram.png';
import akamanchiImg from '../../assets/Akamanchi.png';
import ykImg from '../../assets/YK.png';
import ceremonyPhoto from '../../assets/past-winner-ceremony.jpg';
import { AWARD_CATEGORIES, isCategoryMatch, normalizeCategoryKey } from '../../constants/categories';
import { getCategoryCriteria, getCategoryCriteriaMeta, parseJuryReviewComments, getCriterionPoint } from '../../constants/scoringCriteria';
import { ORGANISATIONS, isOrgMatch } from '../../constants/organisations';
import './AdminPortal.css';

const formatDate = (dateStr) => {
  if (!dateStr) return '—';
  try {
    let str = String(dateStr).trim();
    if (!str.endsWith('Z') && !/[+-]\d{2}:?\d{2}$/.test(str)) {
      str = str.replace(' ', 'T') + 'Z';
    }
    const d = new Date(str);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
  } catch (e) {
    return '—';
  }
};

const formatDateTime = (dateStr) => {
  if (!dateStr) return '—';
  try {
    let str = String(dateStr).trim();
    if (!str.endsWith('Z') && !/[+-]\d{2}:?\d{2}$/.test(str)) {
      str = str.replace(' ', 'T') + 'Z';
    }
    const d = new Date(str);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });
  } catch (e) {
    return '—';
  }
};

const renderDateTimeCell = (dateStr) => {
  const formatted = formatDateTime(dateStr);
  if (formatted === '—') return '—';
  const parts = formatted.split(',');
  if (parts.length >= 2) {
    return (
      <div className="dt-cell">
        <span className="dt-cell-date">{parts[0].trim()}</span>
        <span className="dt-cell-time">{parts.slice(1).join(',').trim()}</span>
      </div>
    );
  }
  return <div className="dt-cell"><span className="dt-cell-date">{formatted}</span></div>;
};

export const getAppStatusPill = (status) => {
  const s = (status || '').toUpperCase().trim();
  if (!s || s === 'DRAFT') {
    return { label: 'Draft', className: 'pill-draft' };
  }
  if (s === 'SUBMITTED') {
    return { label: 'Submitted', className: 'pill-submitted' };
  }
  if (s === 'UNDER_JURY_REVIEW') {
    return { label: 'Under Jury Review', className: 'pill-under-review' };
  }
  if (s === 'VALIDATOR_APPROVED') {
    return { label: 'Validator Approved', className: 'pill-reviewed' };
  }
  if (s === 'VALIDATOR_REJECTED') {
    return { label: 'Validator Rejected', className: 'pill-rejected' };
  }
  if (s === 'JURY_APPROVED') {
    return { label: 'Jury Approved', className: 'pill-reviewed' };
  }
  if (s === 'JURY_REJECTED') {
    return { label: 'Jury Rejected', className: 'pill-rejected' };
  }
  if (s === 'PANEL_APPROVED') {
    return { label: 'Panel Approved', className: 'pill-reviewed' };
  }
  if (s === 'PANEL_REJECTED') {
    return { label: 'Panel Rejected', className: 'pill-rejected' };
  }
  return {
    label: s.replace(/_/g, ' '),
    className: 'pill-submitted'
  };
};



const AdminPortal = () => {
  const navigate = useNavigate();
  const [apps, setApps] = useState([]);
  const [users, setUsers] = useState([]);
  const [panelMembers, setPanelMembers] = useState([]);
  const [pastWinners, setPastWinners] = useState([]);

  const [selectedAppId, setSelectedAppId] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  // Selected app details/reviews
  const [selectedAppDetail, setSelectedAppDetail] = useState(null);

  // Filters
  const [userFilter, setUserFilter] = useState('ALL');
  const [userOrgFilter, setUserOrgFilter] = useState('ALL');
  const [userCategoryFilter, setUserCategoryFilter] = useState('ALL');
  const [showUserFilterDropdown, setShowUserFilterDropdown] = useState(false);
  const [showUserOrgDropdown, setShowUserOrgDropdown] = useState(false);
  const [showUserCatDropdown, setShowUserCatDropdown] = useState(false);
  const [showUserExportDropdown, setShowUserExportDropdown] = useState(false);

  const [appFilter, setAppFilter] = useState('ALL');
  const [appOrgFilter, setAppOrgFilter] = useState('ALL');
  const [appCategoryFilter, setAppCategoryFilter] = useState('ALL');
  const [appStatusFilter, setAppStatusFilter] = useState('ALL');
  const [showAppFilterDropdown, setShowAppFilterDropdown] = useState(false);
  const [showAppOrgDropdown, setShowAppOrgDropdown] = useState(false);
  const [showAppCatDropdown, setShowAppCatDropdown] = useState(false);
  const [showAppStatusDropdown, setShowAppStatusDropdown] = useState(false);
  const [showAppExportDropdown, setShowAppExportDropdown] = useState(false);

  const [juryCategoryFilter, setJuryCategoryFilter] = useState('ALL');
  const [showJuryCatDropdown, setShowJuryCatDropdown] = useState(false);
  const [showJuryExportDropdown, setShowJuryExportDropdown] = useState(false);

  const [evalReport, setEvalReport] = useState(null);
  const [evalCategoryFilter, setEvalCategoryFilter] = useState('ALL');
  const [evalStatusFilter, setEvalStatusFilter] = useState('ALL');
  const [showEvalCatDropdown, setShowEvalCatDropdown] = useState(false);
  const [showEvalStatusDropdown, setShowEvalStatusDropdown] = useState(false);

  const [showExcelDropdown, setShowExcelDropdown] = useState(false);

  // Pagination
  const [appPage, setAppPage] = useState(1);
  const appPageSize = 10;
  const [userPage, setUserPage] = useState(1);
  const userPageSize = 10;

  const userDropdownRef = useRef(null);
  const userOrgDropdownRef = useRef(null);
  const userCatDropdownRef = useRef(null);
  const userExportDropdownRef = useRef(null);

  const appDropdownRef = useRef(null);
  const appOrgDropdownRef = useRef(null);
  const appCatDropdownRef = useRef(null);
  const appStatusDropdownRef = useRef(null);
  const appExportDropdownRef = useRef(null);

  const juryCatDropdownRef = useRef(null);
  const juryExportDropdownRef = useRef(null);

  const evalCatDropdownRef = useRef(null);
  const evalStatusDropdownRef = useRef(null);

  const excelDropdownRef = useRef(null);
  const winnerYearDropdownRef = useRef(null);
  const winnerCatDropdownRef = useRef(null);

  // Panel Member Form States
  const [showPanelForm, setShowPanelForm] = useState(false);
  const [editingMember, setEditingMember] = useState(null);
  const [panelName, setPanelName] = useState('');
  const [panelRole, setPanelRole] = useState('');
  const [panelType, setPanelType] = useState('JURY');
  const [panelCategory, setPanelCategory] = useState('');
  const [panelImagePath, setPanelImagePath] = useState('');
  const [panelSortOrder, setPanelSortOrder] = useState(0);
  const [panelEmail, setPanelEmail] = useState('');
  const [panelPassword, setPanelPassword] = useState('');
  const [showPanelPassword, setShowPanelPassword] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  // Past Winners Form & Filter States
  const [showWinnerForm, setShowWinnerForm] = useState(false);
  const [editingWinner, setEditingWinner] = useState(null);
  const [selectedExistingApplicant, setSelectedExistingApplicant] = useState('');
  const [winnerYear, setWinnerYear] = useState(new Date().getFullYear());
  const [winnerYearStr, setWinnerYearStr] = useState('2025-2026');
  const [winnerCategory, setWinnerCategory] = useState(AWARD_CATEGORIES[0]);
  const [winnerOrganisation, setWinnerOrganisation] = useState('');
  const [winnerPosition, setWinnerPosition] = useState('Winner');
  const [winnerDescription, setWinnerDescription] = useState('');
  const [winnerImagePath, setWinnerImagePath] = useState('');
  const [winnerColor, setWinnerColor] = useState('#00a3e0');
  const [uploadingWinnerImage, setUploadingWinnerImage] = useState(false);

  // Past Winners Filter States
  const [winnerFilterYear, setWinnerFilterYear] = useState('ALL');
  const [winnerFilterCategory, setWinnerFilterCategory] = useState('ALL');
  const [showWinnerYearDropdown, setShowWinnerYearDropdown] = useState(false);
  const [showWinnerCatDropdown, setShowWinnerCatDropdown] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      const [appsRes, usersRes, panelMembersRes, pastWinnersRes, evalRes] = await Promise.all([
        getAdminApplications().catch(() => []),
        getAdminUsers().catch(() => []),
        getPublicPanelMembers().catch(() => []),
        getPublicPastWinners().catch(() => []),
        getAdminPanelChairReport().catch(() => null)
      ]);
      setApps(appsRes || []);
      setUsers(usersRes || []);
      setPanelMembers(panelMembersRes || []);
      setPastWinners(pastWinnersRes || []);
      setEvalReport(evalRes || null);
    } catch (err) {
      console.error('Failed to load admin data:', err);
      setError('Failed to fetch administrative data. Please check connection.');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteApplicationClick = (app) => {
    const displayName = app.applicant_name || app.user_name || `Application #${app.id}`;
    setDeleteTarget({
      type: 'APPLICATION',
      id: app.id,
      name: `${displayName} (App #${String(app.id).padStart(2, '0')})`
    });
  };

  const handleDeleteApp = async (appId) => {
    if (!window.confirm(`Are you sure you want to permanently delete application #${appId}? This action cannot be undone.`)) {
      return;
    }
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      await adminDeleteApplication(appId);
      setSuccess(`Application #${appId} deleted successfully.`);
      await loadData();
    } catch (err) {
      console.error('Failed to delete application:', err);
      setError(err?.message || 'Failed to delete application.');
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (!selectedAppId || !showModal) {
      setSelectedAppDetail(null);
      return;
    }
    const fetchAppDetail = async () => {
      try {
        const data = await getApplicationReview(selectedAppId);
        setSelectedAppDetail(data);
      } catch (err) {
        console.error('Failed to load application detail:', err);
      }
    };
    fetchAppDetail();
  }, [selectedAppId, showModal]);

  // Click outside listener for filter dropdowns
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (userDropdownRef.current && !userDropdownRef.current.contains(e.target)) {
        setShowUserFilterDropdown(false);
      }
      if (userOrgDropdownRef.current && !userOrgDropdownRef.current.contains(e.target)) {
        setShowUserOrgDropdown(false);
      }
      if (userCatDropdownRef.current && !userCatDropdownRef.current.contains(e.target)) {
        setShowUserCatDropdown(false);
      }
      if (userExportDropdownRef.current && !userExportDropdownRef.current.contains(e.target)) {
        setShowUserExportDropdown(false);
      }
      if (appDropdownRef.current && !appDropdownRef.current.contains(e.target)) {
        setShowAppFilterDropdown(false);
      }
      if (appOrgDropdownRef.current && !appOrgDropdownRef.current.contains(e.target)) {
        setShowAppOrgDropdown(false);
      }
      if (appCatDropdownRef.current && !appCatDropdownRef.current.contains(e.target)) {
        setShowAppCatDropdown(false);
      }
      if (appStatusDropdownRef.current && !appStatusDropdownRef.current.contains(e.target)) {
        setShowAppStatusDropdown(false);
      }
      if (appExportDropdownRef.current && !appExportDropdownRef.current.contains(e.target)) {
        setShowAppExportDropdown(false);
      }
      if (juryCatDropdownRef.current && !juryCatDropdownRef.current.contains(e.target)) {
        setShowJuryCatDropdown(false);
      }
      if (juryExportDropdownRef.current && !juryExportDropdownRef.current.contains(e.target)) {
        setShowJuryExportDropdown(false);
      }
      if (evalCatDropdownRef.current && !evalCatDropdownRef.current.contains(e.target)) {
        setShowEvalCatDropdown(false);
      }
      if (evalStatusDropdownRef.current && !evalStatusDropdownRef.current.contains(e.target)) {
        setShowEvalStatusDropdown(false);
      }
      if (excelDropdownRef.current && !excelDropdownRef.current.contains(e.target)) {
        setShowExcelDropdown(false);
      }
      if (winnerYearDropdownRef.current && !winnerYearDropdownRef.current.contains(e.target)) {
        setShowWinnerYearDropdown(false);
      }
      if (winnerCatDropdownRef.current && !winnerCatDropdownRef.current.contains(e.target)) {
        setShowWinnerCatDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Helper to find all applications belonging to a user
  const getUserApps = (u) => {
    const userEmail = (u.email || '').toLowerCase().trim();
    const userId = u.id || u.Id;
    return apps.filter(app => {
      const appUserEmail = (app.user_email || '').toLowerCase().trim();
      const appApplicantEmail = (app.applicant_email || '').toLowerCase().trim();
      const matchesEmail = (appUserEmail && appUserEmail === userEmail) || (appApplicantEmail && appApplicantEmail === userEmail);
      const matchesUserId = userId && (app.user_id || app.UserId) && String(app.user_id || app.UserId) === String(userId);
      return matchesEmail || matchesUserId;
    });
  };

  // Build registration rows: each nomination application (App ID) as a separate entry (newest first),
  // or one row with '—' if a registered user has not created any application yet.
  const registrationRows = [];
  users.forEach(u => {
    if (u.role?.toUpperCase() !== 'USER') return;

    const userApps = getUserApps(u);
    const hasSubmitted = userApps.some(app => app.status && app.status !== 'DRAFT');
    const status = userApps.length === 0 ? 'REGISTERED' : (hasSubmitted ? 'SUBMITTED' : 'DRAFT');

    if (userFilter !== 'ALL') {
      if (userFilter === 'REGISTERED' || userFilter === 'NEW') {
        if (status !== 'REGISTERED') return;
      } else if (status !== userFilter) {
        return;
      }
    }

    const fullName = `${u.firstName || ''} ${u.lastName || ''}`.trim() || '—';
    const baseOrg = u.organisation || userApps[0]?.company || userApps[0]?.institute_name || '—';
    const baseMobile = u.mobile || userApps[0]?.applicant_mobile || userApps[0]?.user_mobile || userApps[0]?.mobile || '—';
    const baseDate = u.createdAt || u.created_at;

    if (userApps.length === 0) {
      if (userOrgFilter !== 'ALL' && !isOrgMatch(baseOrg, userOrgFilter)) return;
      if (userCategoryFilter !== 'ALL') return;

      registrationRows.push({
        rowKey: `user-${u.id}`,
        sortId: Number(u.id) || 0,
        user: u,
        app: null,
        dateTime: baseDate,
        appId: '—',
        organisation: baseOrg,
        fullName,
        email: u.email || '—',
        mobile: baseMobile,
        category: '—'
      });
    } else {
      userApps.forEach(app => {
        const rowOrg = u.organisation || app.company || app.institute_name || app.instituteName || '—';
        const rowCategory = app.category?.trim() || '—';

        if (userOrgFilter !== 'ALL' && !isOrgMatch(rowOrg, userOrgFilter)) return;
        if (userCategoryFilter !== 'ALL' && !isCategoryMatch(rowCategory, userCategoryFilter)) return;

        registrationRows.push({
          rowKey: `user-${u.id}-app-${app.id}`,
          sortId: Number(app.id) || 0,
          user: u,
          app,
          dateTime: app.createdAt || app.created_at || baseDate,
          appId: `#${String(app.id).padStart(2, '0')}`,
          organisation: rowOrg,
          fullName: fullName !== '—' ? fullName : (app.applicant_name || app.user_name || '—'),
          email: u.email || app.applicant_email || app.user_email || '—',
          mobile: u.mobile || app.applicant_mobile || app.user_mobile || app.mobile || '—',
          category: rowCategory
        });
      });
    }
  });

  registrationRows.sort((a, b) => {
    const dateA = new Date(a.dateTime || 0).getTime();
    const dateB = new Date(b.dateTime || 0).getTime();
    if (dateB !== dateA) return dateB - dateA;
    return (b.sortId || 0) - (a.sortId || 0);
  });

  const ANNUAL_AWARD_CATEGORIES = AWARD_CATEGORIES;

  const filteredApps = apps
    .filter(app => {
      const org = app.company || app.institute_name || app.instituteName || '';

      // Organisation filter
      if (appOrgFilter !== 'ALL') {
        if (!isOrgMatch(org, appOrgFilter)) return false;
      }

      // Category filter
      if (appCategoryFilter !== 'ALL' && !isCategoryMatch(app.category, appCategoryFilter)) return false;

      // Status filter
      if (appStatusFilter === 'ALL') return true;
      if (appStatusFilter === 'DRAFT') return app.status === 'DRAFT';
      if (appStatusFilter === 'SUBMITTED') return app.status === 'SUBMITTED';
      if (appStatusFilter === 'UNDER_JURY_REVIEW') return app.status === 'UNDER_JURY_REVIEW';
      if (appStatusFilter === 'JURY') return app.status === 'JURY_APPROVED' || app.status?.startsWith('JURY');
      if (appStatusFilter === 'PANEL_CHAIR') return app.status?.startsWith('PANEL');
      if (appStatusFilter === 'REJECTED') return app.status?.endsWith('_REJECTED') || ['VALIDATOR_REJECTED', 'JURY_REJECTED', 'PANEL_REJECTED'].includes(app.status);
      return true;
    })
    .sort((a, b) => {
      const dateA = new Date(a.submittedAt || a.submitted_at || a.createdAt || a.created_at || 0).getTime();
      const dateB = new Date(b.submittedAt || b.submitted_at || b.createdAt || b.created_at || 0).getTime();
      if (dateB !== dateA) return dateB - dateA;
      return (Number(b.id) || 0) - (Number(a.id) || 0);
    });

  const displayedJuryMembers = useMemo(() => {
    const juryOnly = panelMembers.filter(m => {
      const type = (m.type || m.Type || '').toUpperCase();
      return type === 'JURY' || type === 'JURY_MEMBER';
    });
    const baseList = juryOnly.length > 0 ? juryOnly : panelMembers;

    const filtered = juryCategoryFilter === 'ALL' ? [...baseList] : baseList.filter(m => {
      const cat = m.category || m.Category;
      if (cat && isCategoryMatch(cat, juryCategoryFilter)) return true;

      const ej = evalReport?.juries?.find(j =>
        (j.panelMemberId && Number(j.panelMemberId) === Number(m.id)) ||
        (j.userId && (m.user_id || m.userId) && Number(j.userId) === Number(m.user_id || m.userId)) ||
        (j.email && m.email && j.email.trim().toLowerCase() === m.email.trim().toLowerCase()) ||
        (j.name && m.name && j.name.trim().toLowerCase() === m.name.trim().toLowerCase())
      );
      if (ej?.category && isCategoryMatch(ej.category, juryCategoryFilter)) return true;

      if (evalReport?.reviews && Array.isArray(evalReport.reviews)) {
        const juryIdList = ej?.userIds && ej.userIds.length > 0
          ? ej.userIds.map(Number)
          : (ej?.userId ? [Number(ej.userId)] : (ej?.id ? [Number(ej.id)] : ((m.user_id || m.userId) ? [Number(m.user_id || m.userId)] : [])));
        const reviewedInCat = evalReport.reviews.some(r => {
          if (r.is_draft || r.isDraft) return false;
          if (!juryIdList.includes(Number(r.jury_id))) return false;
          const targetApp = apps.find(a => Number(a.id) === Number(r.application_id)) ||
                            evalReport?.applications?.find(a => Number(a.id) === Number(r.application_id));
          return targetApp && isCategoryMatch(targetApp.category, juryCategoryFilter);
        });
        if (reviewedInCat) return true;
      }

      return false;
    });

    // Keep newly added/updated jury members at the top (DESC order)
    return filtered.sort((a, b) => {
      const dateA = new Date(a.createdAt || a.created_at || 0).getTime();
      const dateB = new Date(b.createdAt || b.created_at || 0).getTime();
      if (dateB !== dateA) return dateB - dateA;
      return (Number(b.id) || 0) - (Number(a.id) || 0);
    });
  }, [panelMembers, juryCategoryFilter, evalReport, apps]);

  const getEvaluationStatus = (member) => {
    const memberCat = member.category || member.Category;
    const targetCategory = juryCategoryFilter !== 'ALL' ? juryCategoryFilter : memberCat;
    const categoryApps = apps.filter(a => a.status !== 'DRAFT' && (!targetCategory || isCategoryMatch(a.category, targetCategory)));
    const totalCount = categoryApps.length;

    const ej = evalReport?.juries?.find(j => 
      (j.panelMemberId && Number(j.panelMemberId) === Number(member.id)) ||
      (j.userId && (member.user_id || member.userId) && Number(j.userId) === Number(member.user_id || member.userId)) ||
      (j.email && member.email && j.email.trim().toLowerCase() === member.email.trim().toLowerCase()) ||
      (j.name && member.name && j.name.trim().toLowerCase() === member.name.trim().toLowerCase())
    );
    const juryIdList = ej?.userIds && ej.userIds.length > 0
      ? ej.userIds.map(Number)
      : (ej?.userId ? [Number(ej.userId)] : (ej?.id ? [Number(ej.id)] : ((member.user_id || member.userId) ? [Number(member.user_id || member.userId)] : [])));

    let reviewedCount = 0;
    if (evalReport?.reviews && Array.isArray(evalReport.reviews)) {
      const completedAppIds = new Set();
      evalReport.reviews.forEach(r => {
        // Count ONLY finalized/submitted evaluations (exclude draft scores)
        if (r.is_draft || r.isDraft) return;
        if (!juryIdList.includes(Number(r.jury_id))) return;
        const targetApp = apps.find(a => Number(a.id) === Number(r.application_id)) ||
                          evalReport?.applications?.find(a => Number(a.id) === Number(r.application_id));
        if (!targetApp || targetApp.status === 'DRAFT') return;
        if (!targetCategory || isCategoryMatch(targetApp.category, targetCategory)) {
          completedAppIds.add(Number(r.application_id));
        }
      });
      reviewedCount = completedAppIds.size;
    } else {
      reviewedCount = categoryApps.filter(a => 
        a.jury_reviews?.some(r =>
          !r.isDraft &&
          !r.is_draft && (
            (r.jury_email && member.email && r.jury_email.toLowerCase() === member.email.toLowerCase()) || 
            (r.jury_name && member.name && r.jury_name.toLowerCase() === member.name.toLowerCase()) ||
            (juryIdList.length > 0 && juryIdList.includes(Number(r.jury_id)))
          )
        )
      ).length;
    }

    return `${String(reviewedCount).padStart(2, '0')}/${String(totalCount).padStart(2, '0')}`;
  };

  const downloadJuryExcel = async () => {
    try {
      await exportJuryMembersExcel(displayedJuryMembers, getEvaluationStatus);
      setSuccess('Jury members Excel report downloaded successfully.');
      setTimeout(() => setSuccess(''), 3500);
    } catch (err) {
      console.error('Failed to export Jury Members Excel:', err);
      setError('Failed to export Jury Members Excel file.');
    }
  };

  const handleAppFilterChange = (filter) => {
    setAppFilter(filter);
    setAppPage(1);
    setShowAppFilterDropdown(false);
  };

  const handleUserFilterChange = (filter) => {
    setUserFilter(filter);
    setUserPage(1);
    setShowUserFilterDropdown(false);
  };

  const displayedWinners = pastWinners
    .filter(w => {
      if (winnerFilterYear !== 'ALL') {
        const matchYear = (w.yearStr && w.yearStr === winnerFilterYear) || (String(w.year) === String(winnerFilterYear));
        if (!matchYear) return false;
      }
      if (winnerFilterCategory !== 'ALL') {
        if (!isCategoryMatch(w.category, winnerFilterCategory)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      const dateA = new Date(a.createdAt || a.created_at || 0).getTime();
      const dateB = new Date(b.createdAt || b.created_at || 0).getTime();
      if (dateB !== dateA) return dateB - dateA;
      return (Number(b.id) || 0) - (Number(a.id) || 0);
    });

  const availableWinnerYears = Array.from(new Set(pastWinners.map(w => w.yearStr || String(w.year)).filter(Boolean)));
  if (!availableWinnerYears.includes('2025-2026')) availableWinnerYears.unshift('2025-2026');
  if (!availableWinnerYears.includes('2024-2025')) availableWinnerYears.push('2024-2025');
  if (!availableWinnerYears.includes('2023-2024')) availableWinnerYears.push('2023-2024');

  const totalAppPages = Math.ceil(filteredApps.length / appPageSize) || 1;
  const paginatedApps = filteredApps.slice((appPage - 1) * appPageSize, appPage * appPageSize);

  const totalUserPages = Math.ceil(registrationRows.length / userPageSize) || 1;
  const paginatedRegistrationRows = registrationRows.slice((userPage - 1) * userPageSize, userPage * userPageSize);

  // Final Evaluation and Ranking Juries and List
  const evalJuries = useMemo(() => {
    if (evalReport?.juries && evalReport.juries.length > 0) {
      return evalReport.juries.map((j, idx) => {
        const matchedPm = panelMembers.find(m =>
          (j.panelMemberId && Number(m.id) === Number(j.panelMemberId)) ||
          (j.email && m.email && j.email.trim().toLowerCase() === m.email.trim().toLowerCase()) ||
          (j.name && m.name && j.name.trim().toLowerCase() === m.name.trim().toLowerCase())
        );
        const category = j.category || matchedPm?.category || matchedPm?.Category || '';
        const juryKey = j.panelMemberId ? `pm-${j.panelMemberId}` : `u-${j.id ?? idx}`;
        return {
          ...j,
          category,
          juryKey
        };
      });
    }
    return panelMembers
      .filter(m => {
        const type = (m.type || m.Type || '').toUpperCase();
        return type === 'JURY' || type === 'JURY_MEMBER';
      })
      .map((m, idx) => {
        const matchingUser = users.find(u =>
          (u.email && m.email && u.email.trim().toLowerCase() === m.email.trim().toLowerCase()) ||
          (`${u.first_name || u.firstName || ''} ${u.last_name || u.lastName || ''}`.trim().toLowerCase() === (m.name || '').trim().toLowerCase())
        );
        const uId = matchingUser?.id || m.user_id || m.id;
        return {
          id: uId,
          userId: matchingUser?.id || null,
          userIds: matchingUser ? [matchingUser.id] : [uId],
          panelMemberId: m.id,
          juryKey: m.id ? `pm-${m.id}` : `u-${uId ?? idx}`,
          name: m.name,
          email: m.email,
          category: m.category || m.Category || ''
        };
      });
  }, [evalReport, panelMembers, users]);

  // Show only jury members belonging to the selected award category (or all when 'ALL')
  const displayedEvalJuries = useMemo(() => {
    if (evalCategoryFilter === 'ALL') return evalJuries;

    return evalJuries.filter(j => {
      if (j.category && isCategoryMatch(j.category, evalCategoryFilter)) {
        return true;
      }

      // Also include if this jury has submitted a finalized review for an application in the selected category
      if (evalReport?.reviews && Array.isArray(evalReport.reviews)) {
        const targetUserIds = j.userIds && j.userIds.length > 0
          ? j.userIds.map(Number)
          : (j.userId ? [Number(j.userId)] : [Number(j.id)]);

        const reviewedInCat = evalReport.reviews.some(r => {
          if (r.is_draft || r.isDraft) return false;
          if (!targetUserIds.includes(Number(r.jury_id))) return false;
          const targetApp = apps.find(a => Number(a.id) === Number(r.application_id)) ||
                            evalReport?.applications?.find(a => Number(a.id) === Number(r.application_id));
          return targetApp && isCategoryMatch(targetApp.category, evalCategoryFilter);
        });
        if (reviewedInCat) return true;
      }

      return false;
    });
  }, [evalJuries, evalCategoryFilter, evalReport, apps]);

  // Only show applications that have been fully scored by all assigned juries (JURY_APPROVED / PANEL_APPROVED).
  // Applications still under UNDER_JURY_REVIEW or SUBMITTED must not appear in Final Evaluation and Ranking.
  const candidateApps = apps.filter(a => {
    const s = (a.status || '').toUpperCase();
    return s === 'JURY_APPROVED' || s === 'PANEL_APPROVED';
  });

  const processedEvalItems = candidateApps.map((app, idx) => {
    const scores = {};
    let totalScore = 0;
    let evaluatedCount = 0;

    evalJuries.forEach(j => {
      const key = j.juryKey;
      let revScore = null;
      const targetUserIds = j.userIds && j.userIds.length > 0
        ? j.userIds.map(Number)
        : (j.userId ? [Number(j.userId)] : [Number(j.id)]);

      if (evalReport?.reviews && Array.isArray(evalReport.reviews)) {
        const found = evalReport.reviews.find(r =>
          !r.is_draft &&
          !r.isDraft &&
          Number(r.application_id) === Number(app.id) &&
          targetUserIds.includes(Number(r.jury_id))
        );
        if (found && typeof found.weighted_score === 'number') {
          revScore = found.weighted_score;
        }
      }

      if (revScore === null && app.jury_reviews && Array.isArray(app.jury_reviews)) {
        const found = app.jury_reviews.find(r =>
          !r.isDraft &&
          !r.is_draft && (
            targetUserIds.includes(Number(r.jury_id)) ||
            (r.jury_email && j.email && r.jury_email.toLowerCase() === j.email.toLowerCase()) ||
            (r.jury_name && j.name && r.jury_name.toLowerCase() === j.name.toLowerCase())
          )
        );
        if (found && typeof found.weightedScore === 'number') {
          revScore = found.weightedScore;
        }
      }

      if (revScore !== null) {
        scores[key] = revScore;
        totalScore += revScore;
        evaluatedCount += 1;
      } else {
        scores[key] = null;
      }
    });

    const roundedTotal = Math.round(totalScore * 100) / 100;
    const finalTotal = roundedTotal > 0 ? roundedTotal : (app.average_score > 0 ? Number(app.average_score.toFixed(2)) : 0);
    const averageScore = evaluatedCount > 0
      ? Math.round((totalScore / evaluatedCount) * 100) / 100
      : (app.average_score > 0 ? Number(app.average_score.toFixed(2)) : 0);

    return {
      id: app.id,
      displayId: String(app.id || idx + 1).padStart(2, '0'),
      name: app.applicant_name || app.user_name || 'Anonymous',
      organisation: app.company || app.institute_name || app.instituteName || '—',
      category: app.category || '—',
      scores,
      evaluatedCount,
      total: finalTotal,
      average: averageScore
    };
  });

  // Group by normalized category to rank within each award category.
  // Ranks by Average score (identical to Total when all juries evaluate every application,
  // and remains fair when a jury recuses from an application due to conflict of interest).
  const categoryRankedMap = {};
  processedEvalItems.forEach(item => {
    const catKey = normalizeCategoryKey(item.category) || (item.category || 'uncategorized').trim().toLowerCase();
    if (!categoryRankedMap[catKey]) categoryRankedMap[catKey] = [];
    categoryRankedMap[catKey].push(item);
  });

  Object.keys(categoryRankedMap).forEach(catKey => {
    const catItems = categoryRankedMap[catKey];
    const scoredItems = catItems.filter(item => item.total > 0);
    const unscoredItems = catItems.filter(item => item.total <= 0);

    scoredItems.sort((a, b) => {
      if (b.average !== a.average) return b.average - a.average;
      return b.total - a.total;
    });

    scoredItems.forEach((item, rIdx) => {
      if (rIdx === 0) item.position = 'Winner';
      else if (rIdx === 1) item.position = 'Runner Up';
      else item.position = `Rank ${rIdx + 1}`;
    });

    unscoredItems.forEach(item => {
      item.position = 'Pending';
    });
  });

  // Default demo rows if no submitted applications yet (matching Figma mockup)
  const demoRankingRows = [
    {
      id: 'demo-1',
      displayId: '01',
      name: 'Shrey',
      organisation: 'Company name 123',
      category: 'OPPI Healthcare Communications Award',
      scores: {
        [evalJuries[0]?.juryKey || 'u-1']: 6,
        [evalJuries[1]?.juryKey || 'u-2']: 6.5,
        [evalJuries[2]?.juryKey || 'u-3']: 7.5,
        [evalJuries[3]?.juryKey || 'u-4']: 5.75
      },
      total: 25.75,
      average: 6.44,
      position: 'Winner'
    },
    {
      id: 'demo-2',
      displayId: '02',
      name: 'Disha',
      organisation: 'Company name 124',
      category: 'OPPI Healthcare Communications Award',
      scores: {
        [evalJuries[0]?.juryKey || 'u-1']: 6.75,
        [evalJuries[1]?.juryKey || 'u-2']: 6.25,
        [evalJuries[2]?.juryKey || 'u-3']: 8.25,
        [evalJuries[3]?.juryKey || 'u-4']: 4
      },
      total: 25.25,
      average: 6.31,
      position: 'Runner Up'
    },
    {
      id: 'demo-3',
      displayId: '03',
      name: 'Srishti',
      organisation: 'Company name 124',
      category: 'OPPI Healthcare Communications Award',
      scores: {
        [evalJuries[0]?.juryKey || 'u-1']: 6.75,
        [evalJuries[1]?.juryKey || 'u-2']: 6.25,
        [evalJuries[2]?.juryKey || 'u-3']: 8.25,
        [evalJuries[3]?.juryKey || 'u-4']: 4
      },
      total: 25.25,
      average: 6.31,
      position: 'Rank 3'
    }
  ];

  const effectiveRankingItems = processedEvalItems;

  const evaluationRankingList = effectiveRankingItems.filter(item => {
    if (evalCategoryFilter !== 'ALL' && !isCategoryMatch(item.category, evalCategoryFilter)) return false;
    if (evalStatusFilter !== 'ALL') {
      const posClean = (item.position || '').toLowerCase();
      const filterClean = evalStatusFilter.toLowerCase();
      if (!posClean.includes(filterClean)) return false;
    }
    return true;
  });

  // Role casing mapper
  const getRoleLabel = (role) => {
    switch (role?.toUpperCase()) {
      case 'VALIDATOR': return 'Validator';
      case 'PANEL_CHAIR': return 'Panel chair';
      case 'JURY': return 'Jury';
      case 'ADMIN': return 'Admin';
      case 'USER': return 'User';
      default: return role || '';
    }
  };

  // Logout handler
  const handleLogout = async () => {
    try {
      await logout();
    } catch (e) {
      console.warn('API logout failed, clearing local session anyway:', e);
    }
    clearTokens();
    window.location.href = '/';
  };

  // Helper to resolve mobile number for an application (with fallback to users list)
  const getAppMobile = (app) => {
    const direct = app.applicant_mobile || app.user_mobile || app.mobile;
    if (direct && String(direct).trim()) return String(direct).trim();
    const appUserId = app.user_id || app.UserId;
    const appEmail = (app.applicant_email || app.user_email || '').toLowerCase().trim();
    const matchedUser = users.find(u =>
      (appUserId && String(u.id || u.Id) === String(appUserId)) ||
      (appEmail && (u.email || '').toLowerCase().trim() === appEmail)
    );
    return (matchedUser?.mobile && String(matchedUser.mobile).trim()) ? String(matchedUser.mobile).trim() : '—';
  };

  // CSV download handlers
  const downloadUsersCSV = () => {
    const headers = ['Date & Time', 'App ID', 'Organization', 'Applicant Name', 'Email id', 'Mobile', 'Category'];
    const rows = registrationRows.map((row) => [
      formatDateTime(row.dateTime),
      row.appId,
      row.organisation,
      row.fullName,
      row.email,
      row.mobile,
      row.category
    ]);
    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const csvContent = [headers.map(escapeCsv).join(','), ...rows.map(r => r.map(escapeCsv).join(','))].join('\n');
    const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `OPPI_Annual_Awards_Registered_Users_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const downloadAppsCSV = () => {
    const headers = ['Date & Time', 'App ID', 'Organization', 'Applicant Name', 'Email id', 'Mobile', 'Category', 'Status'];
    const rows = filteredApps.map(app => {
      const statusInfo = getAppStatusPill(app.status);
      return [
        formatDateTime(app.submittedAt || app.submitted_at || app.createdAt || app.created_at),
        `#${String(app.id).padStart(2, '0')}`,
        app.company || app.institute_name || app.instituteName || '—',
        app.applicant_name || app.user_name || 'Anonymous',
        app.applicant_email || app.user_email || '—',
        getAppMobile(app),
        app.category || '—',
        statusInfo.label
      ];
    });
    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const csvContent = [headers.map(escapeCsv).join(','), ...rows.map(r => r.map(escapeCsv).join(','))].join('\n');
    const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `OPPI_Annual_Awards_Applications_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Multi-format export helpers for Applications
  const handleExportFinalSubmissionsExcel = async () => {
    setShowAppExportDropdown(false);
    const submitted = apps.filter(a => a.status !== 'DRAFT');
    await exportSubmissionsExcel(submitted, users);
    setSuccess('Final Submissions Excel report downloaded.');
    setTimeout(() => setSuccess(''), 3500);
  };

  const handleExportDraftsExcel = async () => {
    setShowAppExportDropdown(false);
    const drafts = apps.filter(a => a.status === 'DRAFT');
    await exportDraftApplicationsExcel(drafts, users);
    setSuccess('Draft Applications Excel report downloaded.');
    setTimeout(() => setSuccess(''), 3500);
  };

  const handleExportAllAppsExcel = async () => {
    setShowAppExportDropdown(false);
    await exportApplicationsExcel(filteredApps, 'OPPI Annual Awards — Applications Report', 'OPPI_Annual_Awards_Applications', users);
    setSuccess('Filtered applications Excel sheet downloaded successfully.');
    setTimeout(() => setSuccess(''), 3500);
  };

  const handleExportFinalSubmissionsWord = () => {
    setShowAppExportDropdown(false);
    const submitted = apps.filter(a => a.status !== 'DRAFT');
    exportSubmissionsDossierWord(submitted, users);
    setSuccess('Final Submissions Word Dossier downloaded.');
    setTimeout(() => setSuccess(''), 3500);
  };

  const handleExportDraftsWord = () => {
    setShowAppExportDropdown(false);
    const drafts = apps.filter(a => a.status === 'DRAFT');
    exportDraftApplicationsWord(drafts, users);
    setSuccess('Draft Applications Word Report downloaded.');
    setTimeout(() => setSuccess(''), 3500);
  };

  // Multi-format export helpers for Users
  const handleExportUsersExcel = async () => {
    setShowUserExportDropdown(false);
    await exportRegistrationsExcel(registrationRows, apps);
    setSuccess('Registered Members Excel report downloaded.');
    setTimeout(() => setSuccess(''), 3500);
  };

  const handleExportUsersWord = () => {
    setShowUserExportDropdown(false);
    exportRegistrationsWord(registrationRows, apps);
    setSuccess('Registered Members Word Report downloaded.');
    setTimeout(() => setSuccess(''), 3500);
  };

  const [downloadingExcel, setDownloadingExcel] = useState(false);
  const [downloadingAppId, setDownloadingAppId] = useState(null);

  const handleDownloadApplicationZip = async (appId) => {
    if (!appId) return;
    setDownloadingAppId(appId);
    setError('');
    try {
      await fetchAndDownloadApplicationZip(appId, { isReviewer: true });
      setSuccess(`Application #${String(appId).padStart(2, '0')} ZIP downloaded successfully.`);
      setTimeout(() => setSuccess(''), 3500);
    } catch (err) {
      console.error('Failed to download application ZIP:', err);
      setError(err.message || 'Failed to download application ZIP.');
    } finally {
      setDownloadingAppId(null);
    }
  };

  const handleExportExcel = async (type) => {
    setShowExcelDropdown(false);
    setDownloadingExcel(true);
    setError('');
    try {
      if (type === 'VALIDATOR_APPROVED') {
        const valApproved = apps.filter(a => a.status !== 'DRAFT' && a.status !== 'SUBMITTED' && a.status !== 'VALIDATOR_REJECTED');
        await exportValidatorApplicationsExcel(valApproved, 'APPROVED', users);
        setSuccess('Validator Approved applications Excel sheet downloaded successfully.');
      } else if (type === 'VALIDATOR_REJECTED') {
        const valRejected = apps.filter(a => a.status === 'VALIDATOR_REJECTED');
        await exportValidatorApplicationsExcel(valRejected, 'REJECTED', users);
        setSuccess('Validator Rejected applications Excel sheet downloaded successfully.');
      } else if (type === 'JURY_APPROVED') {
        const juryApproved = apps.filter(a => a.status === 'JURY_APPROVED' || a.status === 'PANEL_APPROVED' || a.status === 'PANEL_REJECTED');
        await exportJuryApplicationsExcel(juryApproved, 'SCORED', users);
        setSuccess('Jury Approved applications Excel sheet downloaded successfully.');
      } else {
        await exportApplicationsExcel(filteredApps, 'OPPI Annual Awards — Applications Report', 'Applications_Report', users);
        setSuccess('Filtered applications Excel sheet downloaded successfully.');
      }
      setTimeout(() => setSuccess(''), 3500);
    } catch (err) {
      console.error('Failed to export Excel:', err);
      setError('Failed to export Excel file.');
    } finally {
      setDownloadingExcel(false);
    }
  };

  const handleDownloadPanelChairExcel = async () => {
    setDownloadingExcel(true);
    setError('');
    try {
      const reportData = await getAdminPanelChairReport();
      await generatePanelChairExcel(reportData);
      setSuccess('Final Excel for Panel Chair generated and downloaded successfully!');
    } catch (err) {
      console.error('Failed to fetch/generate Panel Chair report:', err);
      const errMsg = typeof err === 'string' ? err : (err?.message || err?.detail || err?.error || (err?.title ? `${err.title}: ${err.detail || ''}` : 'Failed to generate Panel Chair Excel file.'));
      setError(errMsg);
    } finally {
      setDownloadingExcel(false);
    }
  };

  const handleDownloadEvaluationExcel = async () => {
    setDownloadingExcel(true);
    setError('');
    try {
      await exportEvaluationRankingExcel(
        evaluationRankingList,
        displayedEvalJuries,
        evalCategoryFilter !== 'ALL' ? evalCategoryFilter : 'All Categories'
      );
      setSuccess('Final Evaluation & Ranking Excel report downloaded successfully!');
      setTimeout(() => setSuccess(''), 3500);
    } catch (err) {
      console.error('Failed to export Evaluation Excel:', err);
      setError('Failed to export Evaluation Excel file.');
    } finally {
      setDownloadingExcel(false);
    }
  };

  // Panel Member CRUD Handlers
  const getNextSortOrderForType = (typeStr = 'JURY') => {
    const normalizedType = (typeStr || 'JURY').toUpperCase();
    const matching = panelMembers.filter(m => {
      const t = (m.type || m.Type || '').toUpperCase();
      if (normalizedType === 'JURY') return t === 'JURY' || t === 'JURY_MEMBER';
      return t === normalizedType;
    });
    return matching.length + 1;
  };

  const handleOpenCreateForm = () => {
    setEditingMember(null);
    setPanelName('');
    setPanelRole('');
    setPanelType('JURY');
    setPanelCategory(juryCategoryFilter !== 'ALL' ? juryCategoryFilter : ANNUAL_AWARD_CATEGORIES[0]);
    setPanelImagePath('');
    setPanelSortOrder(getNextSortOrderForType('JURY'));
    setPanelEmail('');
    setPanelPassword('');
    setShowPanelPassword(false);
    setError('');
    setSuccess('');
    setFieldErrors({});
    setShowPanelForm(true);
  };

  const handleOpenEditForm = (member) => {
    setEditingMember(member);
    setPanelName(member.name);
    setPanelRole(member.role);
    setPanelType(member.type);
    setPanelCategory(member.category || member.Category || ANNUAL_AWARD_CATEGORIES[0]);
    setPanelImagePath(member.imagePath || '');
    setPanelSortOrder(member.sortOrder);
    setPanelEmail(member.email || '');
    setPanelPassword('');
    setShowPanelPassword(false);
    setError('');
    setSuccess('');
    setFieldErrors({});
    setShowPanelForm(true);
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploadingImage(true);
    setError('');
    setFieldErrors(prev => ({ ...prev, image: null }));
    try {
      const response = await adminUploadPanelMemberImage(file);
      setPanelImagePath(response.url);
      setSuccess('Image uploaded successfully.');
    } catch (err) {
      console.error('Image upload failed:', err);
      setError('Image upload failed.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSavePanelMember = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setFieldErrors({});

    const validationErrors = {};
    if (!panelName || !panelName.trim()) {
      validationErrors.name = 'Full Name is required.';
    }
    if (!panelRole || !panelRole.trim()) {
      validationErrors.role = 'Role description is required.';
    }
    if (!panelEmail || !panelEmail.trim()) {
      validationErrors.email = 'Email ID is required.';
    } else {
      const emailLower = panelEmail.trim().toLowerCase();
      const duplicateInPanel = panelMembers.some(
        m => m.id !== editingMember?.id && m.email && m.email.trim().toLowerCase() === emailLower
      );
      if (duplicateInPanel) {
        validationErrors.email = 'This email is already assigned to another member. Email must be unique.';
      }
    }
    if (!panelImagePath || !panelImagePath.trim()) {
      validationErrors.image = 'Photo upload is required.';
    }
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
    if (!editingMember) {
      if (!panelPassword || !panelPassword.trim()) {
        validationErrors.password = 'Password is required.';
      } else if (!passwordRegex.test(panelPassword)) {
        validationErrors.password = 'Password must be at least 8 characters long and contain at least 1 uppercase letter, 1 lowercase letter, and 1 number.';
      }
    } else {
      if (panelPassword && panelPassword.trim().length > 0 && !passwordRegex.test(panelPassword)) {
        validationErrors.password = 'Password must be at least 8 characters long and contain at least 1 uppercase letter, 1 lowercase letter, and 1 number.';
      }
    }

    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      return;
    }

    const payload = {
      name: panelName,
      role: panelRole,
      type: panelType,
      category: panelType === 'JURY' ? panelCategory : null,
      imagePath: panelImagePath,
      sortOrder: parseInt(panelSortOrder) || 0,
      email: panelEmail,
      password: panelPassword
    };

    setLoading(true);
    try {
      if (editingMember) {
        await adminUpdatePanelMember(editingMember.id, payload);
        setSuccess('Panel member updated successfully.');
      } else {
        await adminCreatePanelMember(payload);
        setSuccess('Panel member created successfully.');
      }
      setShowPanelForm(false);
      const updatedList = await getPublicPanelMembers();
      setPanelMembers(updatedList || []);
    } catch (err) {
      console.error('Failed to save panel member:', err);
      const errMsg = err.message || 'Failed to save panel member details.';
      if (errMsg.toLowerCase().includes('email')) {
        setFieldErrors(prev => ({ ...prev, email: errMsg }));
      } else {
        setError(errMsg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDeletePanelMember = (member) => {
    setDeleteTarget({ type: 'MEMBER', id: member.id, name: member.name });
  };

  // Past Winners Handlers
  const handleOpenWinnerCreate = () => {
    setEditingWinner(null);
    setSelectedExistingApplicant('');
    setWinnerYear(new Date().getFullYear());
    setWinnerYearStr('2025-2026');
    setWinnerCategory(AWARD_CATEGORIES[0]);
    setWinnerOrganisation('');
    setWinnerPosition('Winner');
    setWinnerDescription('');
    setWinnerImagePath('');
    setWinnerColor('#00a3e0');
    setError('');
    setSuccess('');
    setFieldErrors({});
    setShowWinnerForm(true);
  };

  const handleOpenWinnerEdit = (w) => {
    setEditingWinner(w);
    setSelectedExistingApplicant('');
    setWinnerYear(w.year || new Date().getFullYear());
    setWinnerYearStr(w.yearStr || (w.year ? `${w.year - 1}-${w.year}` : '2025-2026'));
    setWinnerCategory(w.category || AWARD_CATEGORIES[0]);
    setWinnerOrganisation(w.organisation || w.name || '');
    const isRunner = w.position && (w.position.toLowerCase().includes('runner') || w.position.includes('1st') || w.position.includes('2nd'));
    setWinnerPosition(isRunner ? 'Runner Up' : (w.position || 'Winner'));
    setWinnerDescription(w.description || '');
    setWinnerImagePath(w.imagePath || '');
    setWinnerColor(w.color || (isRunner ? '#f97316' : '#00a3e0'));
    setError('');
    setSuccess('');
    setFieldErrors({});
    setShowWinnerForm(true);
  };

  const handleWinnerImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploadingWinnerImage(true);
    setError('');
    setFieldErrors(prev => ({ ...prev, image: null }));
    try {
      const response = await adminUploadPastWinnerImage(file);
      setWinnerImagePath(response.url);
      setSuccess('Winner photo uploaded successfully.');
    } catch (err) {
      console.error('Winner image upload failed:', err);
      setError('Image upload failed.');
    } finally {
      setUploadingWinnerImage(false);
    }
  };

  const handleSaveWinner = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setFieldErrors({});

    const validationErrors = {};
    if (!winnerOrganisation || !winnerOrganisation.trim()) {
      validationErrors.organisation = 'Organisation / Company is required.';
    }
    if (!winnerYearStr || !winnerYearStr.trim()) {
      validationErrors.yearStr = 'Award Year / Session is required (e.g. 2025-2026).';
    }
    if (!editingWinner && (!winnerImagePath || !winnerImagePath.trim())) {
      validationErrors.image = 'Winner photo upload is required.';
    }

    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      return;
    }

    let parsedYear = 2026;
    const yearMatches = winnerYearStr.match(/\d{4}/g);
    if (yearMatches && yearMatches.length > 0) {
      parsedYear = parseInt(yearMatches[yearMatches.length - 1]);
    }

    const isRunner = winnerPosition && (winnerPosition.toLowerCase().includes('runner') || winnerPosition.includes('1st') || winnerPosition.includes('2nd'));
    const orgTrimmed = winnerOrganisation.trim();
    const payload = {
      year: parsedYear,
      yearStr: winnerYearStr.trim(),
      category: winnerCategory,
      name: orgTrimmed,
      organisation: orgTrimmed,
      caption: '',
      position: isRunner ? 'Runner Up' : (winnerPosition || 'Winner'),
      description: winnerDescription.trim() || '',
      imagePath: winnerImagePath,
      color: winnerColor || (isRunner ? '#f97316' : '#00a3e0')
    };

    setLoading(true);
    try {
      if (editingWinner) {
        await adminUpdatePastWinner(editingWinner.id, payload);
        setSuccess('Winner details updated successfully.');
      } else {
        await adminCreatePastWinner(payload);
        setSuccess('New past winner added successfully.');
      }
      setShowWinnerForm(false);
      const list = await getPublicPastWinners();
      setPastWinners(list || []);
    } catch (err) {
      console.error('Failed to save past winner:', err);
      setError(err.message || 'Failed to save past winner details.');
    } finally {
      setLoading(false);
    }
  };

  const downloadPastWinnersCSV = () => {
    const winnersToExport = displayedWinners;
    const headers = ['S. No.', 'Organisation', 'Category', 'Year', 'Position'];
    const rows = winnersToExport.map((w, idx) => {
      const isRunner = w.position && (w.position.toLowerCase().includes('runner') || w.position.includes('1st') || w.position.includes('2nd'));
      const posLabel = isRunner ? 'Runner Up' : (w.position || 'Winner');
      return [
        String(idx + 1).padStart(2, '0'),
        `"${(w.organisation || '').replace(/"/g, '""')}"`,
        `"${(w.category || '').replace(/"/g, '""')}"`,
        `"${(w.yearStr || w.year || '').replace(/"/g, '""')}"`,
        `"${posLabel.replace(/"/g, '""')}"`
      ];
    });

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `OPPI_Past_Winners_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteWinner = (winner) => {
    setDeleteTarget({ type: 'WINNER', id: winner.id, name: winner.organisation || winner.name || 'Winner' });
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const { type, id } = deleteTarget;
    setDeleteTarget(null);
    setError('');
    setSuccess('');
    setLoading(true);
    try {
      if (type === 'APPLICATION') {
        await adminDeleteApplication(id);
        setSuccess(`Application #${id} deleted successfully.`);
        await loadData();
      } else if (type === 'MEMBER') {
        await adminDeletePanelMember(id);
        setSuccess('Panel member deleted.');
        const updatedList = await getPublicPanelMembers();
        setPanelMembers(updatedList || []);
      } else if (type === 'WINNER') {
        await adminDeletePastWinner(id);
        setSuccess('Winner record deleted successfully.');
        const list = await getPublicPastWinners();
        setPastWinners(list || []);
      }
    } catch (err) {
      console.error('Failed to delete item:', err);
      setError(err.message || 'Failed to delete record.');
    } finally {
      setLoading(false);
    }
  };

  const getResolvedImage = (path, type = 'JURY') => {
    if (!path || (typeof path === 'string' && !path.trim())) {
      if (type === 'WINNER') return ceremonyPhoto;
      if (type === 'VALIDATOR') return prabhatImg;
      if (type === 'PANEL_CHAIR') return wellingImg;
      return shekharImg;
    }
    if (typeof path !== 'string') return path;
    if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:') || path.startsWith('blob:')) {
      return path;
    }
    // Note: do NOT return ceremonyPhoto for winner paths — uploaded images should display
    if (path.includes('Prabhat') || path.includes('validator.png')) return prabhatImg;
    if (path.includes('Welling') || path.includes('jury1.png')) return wellingImg;
    if (path.includes('Shekhar') || path.includes('jury2.png')) return shekharImg;
    if (path.includes('Balaram')) return balaramImg;
    if (path.includes('Akamanchi')) return akamanchiImg;
    if (path.includes('YK')) return ykImg;

    if (path.startsWith('/') && !path.startsWith('/uploads')) return path;
    return getFileUrl(path);
  };

  const triggerViewApp = (id) => {
    setSelectedAppId(id);
    setShowModal(true);
  };

  return (
    <div className="admin-dashboard-page">
      <div className="admin-dashboard-container">
        {/* Floating Capsule Header */}
        <header className="admin-floating-header">
          <div className="header-logo-section">
            <img src={oppiLogo} alt="OPPI Logo" className="header-logo-img" />
          </div>

          <div className="header-title-section">
            <h2>ADMIN DASHBOARD</h2>
          </div>

          <div className="header-logout-section">
            <button className="header-logout-pill-btn" onClick={handleLogout}>
              <span>LOG OUT</span>
              <LogOut size={16} />
            </button>
          </div>
        </header>

        {error && !showPanelForm && !showWinnerForm && !showModal && <div className="portal-error-banner">⚠️ {error}</div>}
        {success && !showPanelForm && !showWinnerForm && !showModal && <div className="portal-success-banner">✓ {success}</div>}

        {/* FOUR CARDS STACKED VERTICALLY IN FIGMA ORDER */}
        <div className="dashboard-content-stack">
          {/* Card 1: Registrations */}
          <div className="dashboard-card">
            <div className="card-header-bar">
              <div className="card-title-group">
                <h3 className="card-title">Registrations({String(registrationRows.length).padStart(2, '0')})</h3>
              </div>

              <div className="card-actions">
                {/* Organisation Dropdown */}
                <div className="filter-dropdown-container" ref={userOrgDropdownRef}>
                  <button
                    className="btn-filter-pill-select"
                    onClick={() => {
                      setShowUserOrgDropdown(!showUserOrgDropdown);
                      setShowUserCatDropdown(false);
                      setShowUserExportDropdown(false);
                    }}
                  >
                    <span>
                      {userOrgFilter === 'ALL'
                        ? 'ORGANISATION'
                        : (userOrgFilter.length > 25 ? userOrgFilter.slice(0, 22) + '...' : userOrgFilter)}
                    </span>
                    <ChevronDown size={14} />
                  </button>
                  {showUserOrgDropdown && (
                    <div className="filter-dropdown-menu" style={{ minWidth: '300px', maxHeight: '350px', overflowY: 'auto', right: 0 }}>
                      <div
                        className={`filter-menu-item ${userOrgFilter === 'ALL' ? 'active' : ''}`}
                        onClick={() => { setUserOrgFilter('ALL'); setUserPage(1); setShowUserOrgDropdown(false); }}
                      >
                        <strong>All Organisations</strong>
                      </div>
                      <div style={{ borderTop: '1px solid #edf2f7', margin: '4px 0' }} />
                      {ORGANISATIONS.map(org => (
                        <div
                          key={org}
                          className={`filter-menu-item ${userOrgFilter === org ? 'active' : ''}`}
                          onClick={() => { setUserOrgFilter(org); setUserPage(1); setShowUserOrgDropdown(false); }}
                        >
                          {org}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Category Dropdown */}
                <div className="filter-dropdown-container" ref={userCatDropdownRef}>
                  <button
                    className="btn-filter-pill-select"
                    onClick={() => {
                      setShowUserCatDropdown(!showUserCatDropdown);
                      setShowUserOrgDropdown(false);
                    }}
                  >
                    <span>{userCategoryFilter === 'ALL' ? 'CATEGORY' : (userCategoryFilter.length > 25 ? userCategoryFilter.slice(0, 22) + '...' : userCategoryFilter)}</span>
                    <ChevronDown size={14} />
                  </button>
                  {showUserCatDropdown && (
                    <div className="filter-dropdown-menu" style={{ minWidth: '320px', maxHeight: '350px', overflowY: 'auto', right: 0 }}>
                      <div className="filter-menu-item" onClick={() => { setUserCategoryFilter('ALL'); setUserPage(1); setShowUserCatDropdown(false); }}>
                        <strong>All Categories</strong>
                      </div>
                      <div style={{ borderTop: '1px solid #edf2f7', margin: '4px 0' }} />
                      {ANNUAL_AWARD_CATEGORIES.map(cat => (
                        <div
                          key={cat}
                          className={`filter-menu-item ${userCategoryFilter === cat ? 'active' : ''}`}
                          onClick={() => { setUserCategoryFilter(cat); setUserPage(1); setShowUserCatDropdown(false); }}
                        >
                          {cat}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Download Dropdown */}
                <div className="filter-dropdown-container" ref={userExportDropdownRef}>
                  <button
                    className="btn-download-cyan"
                    onClick={() => setShowUserExportDropdown(!showUserExportDropdown)}
                  >
                    <span>DOWNLOAD</span>
                    <Download size={14} />
                  </button>
                  {showUserExportDropdown && (
                    <div className="filter-dropdown-menu" style={{ right: 0, minWidth: '200px' }}>
                      <div className="filter-menu-item" onClick={handleExportUsersExcel}>Export Excel (.xlsx)</div>
                      <div className="filter-menu-item" onClick={handleExportUsersWord}>Export Word (.doc)</div>
                      <div className="filter-menu-item" onClick={() => { setShowUserExportDropdown(false); downloadUsersCSV(); }}>Export CSV (.csv)</div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="table-wrapper">
              <table className="oppi-dashboard-table admin-compact-table">
                <thead>
                  <tr>
                    <th>Date &amp; Time</th>
                    <th>App ID</th>
                    <th>Organization</th>
                    <th>Applicant Name</th>
                    <th>Email id</th>
                    <th>Mobile</th>
                    <th>Category</th>
                  </tr>
                </thead>
                <tbody>
                  {loading && users.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="table-loading">Loading registrations...</td>
                    </tr>
                  ) : registrationRows.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="table-empty">No registrations found.</td>
                    </tr>
                  ) : (
                    paginatedRegistrationRows.map((row) => (
                      <tr key={row.rowKey}>
                        <td>{renderDateTimeCell(row.dateTime)}</td>
                        <td className="id-col" style={{ whiteSpace: 'nowrap' }}>
                          {row.appId !== '—' ? (
                            <span className="app-id-chip">{row.appId}</span>
                          ) : '—'}
                        </td>
                        <td style={{ maxWidth: '155px' }}>{row.organisation}</td>
                        <td className="bold-text" style={{ maxWidth: '140px' }}>{row.fullName}</td>
                        <td className="email-text" style={{ maxWidth: '205px' }}>{row.email}</td>
                        <td style={{ whiteSpace: 'nowrap' }}>{row.mobile}</td>
                        <td style={{ minWidth: '170px', maxWidth: '250px', fontSize: '0.8rem' }}>{row.category}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="card-pagination-bar">
              <div className="pagination-info">
                Showing <strong>{registrationRows.length === 0 ? 0 : (userPage - 1) * userPageSize + 1}</strong> to <strong>{Math.min(userPage * userPageSize, registrationRows.length)}</strong> of <strong>{registrationRows.length}</strong> entries
              </div>
              <div className="pagination-controls">
                <button
                  className="pagination-btn"
                  onClick={() => setUserPage(p => Math.max(p - 1, 1))}
                  disabled={userPage === 1}
                >
                  <ChevronLeft size={16} />
                  <span>Previous</span>
                </button>
                <span className="pagination-page-indicator">
                  Page <strong>{userPage}</strong> of <strong>{totalUserPages}</strong>
                </span>
                <button
                  className="pagination-btn"
                  onClick={() => setUserPage(p => Math.min(p + 1, totalUserPages))}
                  disabled={userPage >= totalUserPages}
                >
                  <span>Next</span>
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </div>

          {/* Card 2: Applications */}
          <div className="dashboard-card">
            <div className="card-header-bar">
              <div className="card-title-group">
                <h3 className="card-title">Applications({String(filteredApps.length).padStart(2, '0')})</h3>
              </div>

              <div className="card-actions">
                {/* Organisation Dropdown */}
                <div className="filter-dropdown-container" ref={appOrgDropdownRef}>
                  <button
                    className="btn-filter-pill-select"
                    onClick={() => {
                      setShowAppOrgDropdown(!showAppOrgDropdown);
                      setShowAppCatDropdown(false);
                      setShowAppStatusDropdown(false);
                      setShowAppExportDropdown(false);
                    }}
                  >
                    <span>
                      {appOrgFilter === 'ALL'
                        ? 'ORGANISATION'
                        : (appOrgFilter.length > 25 ? appOrgFilter.slice(0, 22) + '...' : appOrgFilter)}
                    </span>
                    <ChevronDown size={14} />
                  </button>
                  {showAppOrgDropdown && (
                    <div className="filter-dropdown-menu" style={{ minWidth: '300px', maxHeight: '350px', overflowY: 'auto' }}>
                      <div
                        className={`filter-menu-item ${appOrgFilter === 'ALL' ? 'active' : ''}`}
                        onClick={() => { setAppOrgFilter('ALL'); setAppPage(1); setShowAppOrgDropdown(false); }}
                      >
                        <strong>All Organisations</strong>
                      </div>
                      <div style={{ borderTop: '1px solid #edf2f7', margin: '4px 0' }} />
                      {ORGANISATIONS.map(org => (
                        <div
                          key={org}
                          className={`filter-menu-item ${appOrgFilter === org ? 'active' : ''}`}
                          onClick={() => { setAppOrgFilter(org); setAppPage(1); setShowAppOrgDropdown(false); }}
                        >
                          {org}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Category Dropdown */}
                <div className="filter-dropdown-container" ref={appCatDropdownRef}>
                  <button
                    className="btn-filter-pill-select"
                    onClick={() => {
                      setShowAppCatDropdown(!showAppCatDropdown);
                      setShowAppOrgDropdown(false);
                      setShowAppStatusDropdown(false);
                    }}
                  >
                    <span>{appCategoryFilter === 'ALL' ? 'CATEGORY' : (appCategoryFilter.length > 25 ? appCategoryFilter.slice(0, 22) + '...' : appCategoryFilter)}</span>
                    <ChevronDown size={14} />
                  </button>
                  {showAppCatDropdown && (
                    <div className="filter-dropdown-menu" style={{ minWidth: '320px', maxHeight: '350px', overflowY: 'auto' }}>
                      <div className="filter-menu-item" onClick={() => { setAppCategoryFilter('ALL'); setAppPage(1); setShowAppCatDropdown(false); }}>
                        <strong>All Categories</strong>
                      </div>
                      <div style={{ borderTop: '1px solid #edf2f7', margin: '4px 0' }} />
                      {ANNUAL_AWARD_CATEGORIES.map(cat => (
                        <div
                          key={cat}
                          className={`filter-menu-item ${appCategoryFilter === cat ? 'active' : ''}`}
                          onClick={() => { setAppCategoryFilter(cat); setAppPage(1); setShowAppCatDropdown(false); }}
                        >
                          {cat}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Filter / Status Dropdown */}
                <div className="filter-dropdown-container" ref={appStatusDropdownRef}>
                  <button
                    className="btn-filter-pill-select"
                    onClick={() => {
                      setShowAppStatusDropdown(!showAppStatusDropdown);
                      setShowAppOrgDropdown(false);
                      setShowAppCatDropdown(false);
                    }}
                  >
                    <span>
                      {appStatusFilter === 'SUBMITTED' ? 'Submitted' :
                       appStatusFilter === 'UNDER_JURY_REVIEW' ? 'Under Jury Review' :
                       appStatusFilter === 'DRAFT' ? 'Draft' :
                       appStatusFilter === 'JURY' ? 'Jury Approved' :
                       appStatusFilter === 'REJECTED' ? 'Rejected' : 'STATUS'}
                    </span>
                    <ChevronDown size={14} />
                  </button>
                  {showAppStatusDropdown && (
                    <div className="filter-dropdown-menu" style={{ minWidth: '180px' }}>
                      <div className={`filter-menu-item ${appStatusFilter === 'ALL' ? 'active' : ''}`} onClick={() => { setAppStatusFilter('ALL'); setAppPage(1); setShowAppStatusDropdown(false); }}>All Status</div>
                      <div className={`filter-menu-item ${appStatusFilter === 'SUBMITTED' ? 'active' : ''}`} onClick={() => { setAppStatusFilter('SUBMITTED'); setAppPage(1); setShowAppStatusDropdown(false); }}>Submitted</div>
                      <div className={`filter-menu-item ${appStatusFilter === 'UNDER_JURY_REVIEW' ? 'active' : ''}`} onClick={() => { setAppStatusFilter('UNDER_JURY_REVIEW'); setAppPage(1); setShowAppStatusDropdown(false); }}>Under Jury Review</div>
                      <div className={`filter-menu-item ${appStatusFilter === 'DRAFT' ? 'active' : ''}`} onClick={() => { setAppStatusFilter('DRAFT'); setAppPage(1); setShowAppStatusDropdown(false); }}>Draft</div>
                      <div className={`filter-menu-item ${appStatusFilter === 'JURY' ? 'active' : ''}`} onClick={() => { setAppStatusFilter('JURY'); setAppPage(1); setShowAppStatusDropdown(false); }}>Jury Approved</div>
                      <div className={`filter-menu-item ${appStatusFilter === 'REJECTED' ? 'active' : ''}`} onClick={() => { setAppStatusFilter('REJECTED'); setAppPage(1); setShowAppStatusDropdown(false); }}>Rejected</div>
                    </div>
                  )}
                </div>

                {/* Download Dropdown */}
                <div className="filter-dropdown-container" ref={appExportDropdownRef}>
                  <button
                    className="btn-download-cyan"
                    onClick={() => setShowAppExportDropdown(!showAppExportDropdown)}
                  >
                    <span>DOWNLOAD</span>
                    <Download size={14} />
                  </button>
                  {showAppExportDropdown && (
                    <div className="filter-dropdown-menu" style={{ right: 0, minWidth: '220px' }}>
                      <div style={{ padding: '6px 12px', fontSize: '11px', fontWeight: 'bold', color: '#718096', textTransform: 'uppercase' }}>Excel Format (.xlsx)</div>
                      <div className="filter-menu-item" onClick={handleExportFinalSubmissionsExcel}>Final Submissions (.xlsx)</div>
                      <div className="filter-menu-item" onClick={handleExportDraftsExcel}>Draft Applications (.xlsx)</div>
                      <div className="filter-menu-item" onClick={handleExportAllAppsExcel}>All Filtered Apps (.xlsx)</div>
                      <div style={{ borderTop: '1px solid #edf2f7', margin: '4px 0' }} />
                      <div style={{ padding: '6px 12px', fontSize: '11px', fontWeight: 'bold', color: '#718096', textTransform: 'uppercase' }}>Word Format (.doc)</div>
                      <div className="filter-menu-item" onClick={handleExportFinalSubmissionsWord}>Submissions Dossier (.doc)</div>
                      <div className="filter-menu-item" onClick={handleExportDraftsWord}>Drafts Report (.doc)</div>
                      <div style={{ borderTop: '1px solid #edf2f7', margin: '4px 0' }} />
                      <div className="filter-menu-item" onClick={() => { setShowAppExportDropdown(false); downloadAppsCSV(); }}>Download CSV (.csv)</div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="table-wrapper">
              <table className="oppi-dashboard-table admin-compact-table">
                <thead>
                  <tr>
                    <th>Date &amp; Time</th>
                    <th>App ID</th>
                    <th>Organization</th>
                    <th>Applicant Name</th>
                    <th>Email id</th>
                    <th>Mobile</th>
                    <th>Category</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {loading && apps.length === 0 ? (
                    <tr>
                      <td colSpan="9" className="table-loading">Loading applications...</td>
                    </tr>
                  ) : filteredApps.length === 0 ? (
                    <tr>
                      <td colSpan="9" className="table-empty">No applications found.</td>
                    </tr>
                  ) : (
                    paginatedApps.map((app, idx) => {
                      const displayId = `#${String(app.id || idx + 1).padStart(2, '0')}`;
                      const statusInfo = getAppStatusPill(app.status);

                      return (
                        <tr key={app.id}>
                          <td>{renderDateTimeCell(app.submittedAt || app.submitted_at || app.createdAt || app.created_at)}</td>
                          <td className="id-col" style={{ whiteSpace: 'nowrap' }}>{displayId}</td>
                          <td style={{ maxWidth: '145px' }}>{app.company || app.institute_name || app.instituteName || '—'}</td>
                          <td className="bold-text" style={{ maxWidth: '130px' }}>{app.applicant_name || app.user_name || 'Anonymous'}</td>
                          <td className="email-text" style={{ maxWidth: '185px' }}>{app.applicant_email || app.user_email || '—'}</td>
                          <td style={{ whiteSpace: 'nowrap' }}>{getAppMobile(app)}</td>
                          <td style={{ minWidth: '170px', maxWidth: '220px', fontSize: '0.8rem' }}>{app.category || '—'}</td>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            <span className={`oppi-status-pill ${statusInfo.className}`}>
                              {statusInfo.label}
                            </span>
                          </td>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                              <button className="action-btn-pill-view" onClick={() => triggerViewApp(app.id)}>
                                View
                              </button>
                              <button className="action-btn-pill-edit" onClick={() => navigate(`/application?appId=${app.id}`)}>
                                Edit
                              </button>
                              <button
                                type="button"
                                className="action-btn-pill-download"
                                onClick={() => handleDownloadApplicationZip(app.id)}
                                disabled={downloadingAppId === app.id}
                                title="Download application form details & uploaded files (ZIP)"
                              >
                                <Download size={12} />
                                <span>{downloadingAppId === app.id ? '...' : 'Download'}</span>
                              </button>
                              <button
                                className="action-btn-trash"
                                onClick={() => handleDeleteApplicationClick(app)}
                                title="Delete Application"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="card-pagination-bar">
              <div className="pagination-info">
                Showing <strong>{filteredApps.length === 0 ? 0 : (appPage - 1) * appPageSize + 1}</strong> to <strong>{Math.min(appPage * appPageSize, filteredApps.length)}</strong> of <strong>{filteredApps.length}</strong> entries
              </div>
              <div className="pagination-controls">
                <button
                  className="pagination-btn"
                  onClick={() => setAppPage(p => Math.max(p - 1, 1))}
                  disabled={appPage === 1}
                >
                  <ChevronLeft size={16} />
                  <span>Previous</span>
                </button>
                <span className="pagination-page-indicator">
                  Page <strong>{appPage}</strong> of <strong>{totalAppPages}</strong>
                </span>
                <button
                  className="pagination-btn"
                  onClick={() => setAppPage(p => Math.min(p + 1, totalAppPages))}
                  disabled={appPage >= totalAppPages}
                >
                  <span>Next</span>
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </div>

          {/* Card 3: Jury Members */}
          <div className="dashboard-card">
            <div className="card-header-bar" style={{ alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
              <div className="card-title-group">
                <h3 className="card-title">Jury Members</h3>
                <span className="card-subtitle">
                  {juryCategoryFilter !== 'ALL' ? juryCategoryFilter : 'All Categories'}
                </span>
              </div>

              <div className="card-actions">
                {/* Category Dropdown */}
                <div className="filter-dropdown-container" ref={juryCatDropdownRef}>
                  <button
                    className="btn-filter-pill-select"
                    onClick={() => setShowJuryCatDropdown(!showJuryCatDropdown)}
                  >
                    <span>{juryCategoryFilter === 'ALL' ? 'CATEGORY' : (juryCategoryFilter.length > 25 ? juryCategoryFilter.slice(0, 22) + '...' : juryCategoryFilter)}</span>
                    <ChevronDown size={14} />
                  </button>
                  {showJuryCatDropdown && (
                    <div className="filter-dropdown-menu" style={{ minWidth: '320px', maxHeight: '350px', overflowY: 'auto' }}>
                      <div className="filter-menu-item" onClick={() => { setJuryCategoryFilter('ALL'); setShowJuryCatDropdown(false); }}>
                        <strong>All Categories</strong>
                      </div>
                      <div style={{ borderTop: '1px solid #edf2f7', margin: '4px 0' }} />
                      {ANNUAL_AWARD_CATEGORIES.map(cat => (
                        <div
                          key={cat}
                          className={`filter-menu-item ${juryCategoryFilter === cat ? 'active' : ''}`}
                          onClick={() => { setJuryCategoryFilter(cat); setShowJuryCatDropdown(false); }}
                        >
                          {cat}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <button className="btn-pill-add" onClick={handleOpenCreateForm}>
                  <Plus size={14} />
                  <span>Add Member</span>
                </button>

                <button className="btn-download-cyan" onClick={downloadJuryExcel} title="Download Jury Members Excel">
                  <span>DOWNLOAD</span>
                  <Download size={14} />
                </button>
              </div>
            </div>

            <div className="table-wrapper">
              <table className="oppi-dashboard-table">
                <thead>
                  <tr>
                    <th>S. No.</th>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Category</th>
                    <th>Evaluation Status</th>
                    <th>Profile</th>
                  </tr>
                </thead>
                <tbody>
                  {loading && panelMembers.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="table-loading">Loading jury members...</td>
                    </tr>
                  ) : displayedJuryMembers.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="table-empty">No jury members configured for this category.</td>
                    </tr>
                  ) : (
                    displayedJuryMembers.map((m, idx) => (
                      <tr key={m.id}>
                        <td className="id-col">{String(idx + 1).padStart(2, '0')}</td>
                        <td className="bold-text">{m.name}</td>
                        <td className="email-text">{m.email || '—'}</td>
                        <td style={{ fontSize: '0.82rem', color: '#475569', maxWidth: '240px' }}>{m.category || m.Category || '—'}</td>
                        <td>{getEvaluationStatus(m)}</td>
                        <td>
                          <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center' }}>
                            <button className="action-btn-pill-edit" onClick={() => handleOpenEditForm(m)}>
                              Edit
                            </button>
                            <button className="action-btn-trash" onClick={() => handleDeletePanelMember(m)} title="Delete Member">
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Card 4: Annual Awards Past Winners */}
          <div className="dashboard-card">
            <div className="card-header-bar" style={{ alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
              <div className="card-title-group">
                <h3 className="card-title">Annual Awards Past Winners</h3>
                <span className="card-subtitle">
                  {winnerFilterCategory !== 'ALL' ? winnerFilterCategory : 'OPPI Sustainability Excellence Award'}
                </span>
              </div>

              <div className="card-actions" style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                {/* YEARS Filter Dropdown */}
                <div className="filter-dropdown-container" ref={winnerYearDropdownRef}>
                  <button
                    type="button"
                    className="btn-filter-pill-select"
                    onClick={() => {
                      setShowWinnerYearDropdown(!showWinnerYearDropdown);
                      setShowWinnerCatDropdown(false);
                    }}
                  >
                    <span>{winnerFilterYear === 'ALL' ? 'YEARS' : winnerFilterYear}</span>
                    <ChevronDown size={14} />
                  </button>

                  {showWinnerYearDropdown && (
                    <div className="filter-dropdown-menu" style={{ minWidth: '150px', right: 0, zIndex: 100 }}>
                      <div
                        className={`filter-menu-item ${winnerFilterYear === 'ALL' ? 'active' : ''}`}
                        onClick={() => { setWinnerFilterYear('ALL'); setShowWinnerYearDropdown(false); }}
                      >
                        <strong>All Years</strong>
                      </div>
                      <div style={{ borderTop: '1px solid #edf2f7', margin: '4px 0' }} />
                      {availableWinnerYears.map(yr => (
                        <div
                          key={yr}
                          className={`filter-menu-item ${winnerFilterYear === yr ? 'active' : ''}`}
                          onClick={() => { setWinnerFilterYear(yr); setShowWinnerYearDropdown(false); }}
                        >
                          {yr}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* CATEGORY Filter Dropdown */}
                <div className="filter-dropdown-container" ref={winnerCatDropdownRef}>
                  <button
                    type="button"
                    className="btn-filter-pill-select"
                    onClick={() => {
                      setShowWinnerCatDropdown(!showWinnerCatDropdown);
                      setShowWinnerYearDropdown(false);
                    }}
                  >
                    <span>
                      {winnerFilterCategory === 'ALL' ? 'CATEGORY' : (winnerFilterCategory.length > 25 ? winnerFilterCategory.slice(0, 22) + '...' : winnerFilterCategory)}
                    </span>
                    <ChevronDown size={14} />
                  </button>

                  {showWinnerCatDropdown && (
                    <div className="filter-dropdown-menu" style={{ minWidth: '320px', right: 0, zIndex: 100, maxHeight: '350px', overflowY: 'auto' }}>
                      <div
                        className={`filter-menu-item ${winnerFilterCategory === 'ALL' ? 'active' : ''}`}
                        onClick={() => { setWinnerFilterCategory('ALL'); setShowWinnerCatDropdown(false); }}
                      >
                        <strong>All Categories</strong>
                      </div>
                      <div style={{ borderTop: '1px solid #edf2f7', margin: '4px 0' }} />
                      {ANNUAL_AWARD_CATEGORIES.map(cat => (
                        <div
                          key={cat}
                          className={`filter-menu-item ${winnerFilterCategory === cat ? 'active' : ''}`}
                          onClick={() => { setWinnerFilterCategory(cat); setShowWinnerCatDropdown(false); }}
                        >
                          {cat}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Add Winner Button */}
                <button
                  type="button"
                  className="btn-pill-add"
                  onClick={handleOpenWinnerCreate}
                >
                  <Plus size={14} />
                  <span>Add Winner</span>
                </button>

                {/* Cyan DOWNLOAD Button */}
                <button
                  type="button"
                  className="btn-download-cyan"
                  onClick={downloadPastWinnersCSV}
                  title="Download Past Winners CSV"
                >
                  <span>DOWNLOAD</span>
                  <Download size={14} />
                </button>
              </div>
            </div>

            <div className="table-wrapper">
              <table className="oppi-dashboard-table">
                <thead>
                  <tr>
                    <th style={{ width: '60px' }}>S. No.</th>
                    <th>Organisation</th>
                    <th style={{ width: '80px', textAlign: 'center' }}>Photo</th>
                    <th>Category</th>
                    <th style={{ width: '110px' }}>Year</th>
                    <th style={{ width: '130px', textAlign: 'center' }}>Position</th>
                    <th style={{ width: '110px', textAlign: 'center' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loading && pastWinners.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="table-loading">Loading winners...</td>
                    </tr>
                  ) : displayedWinners.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="table-empty">No winners found matching filters.</td>
                    </tr>
                  ) : (
                    displayedWinners.map((w, idx) => {
                      const isRunnerUp = w.position && (w.position.toLowerCase().includes('runner') || w.position.includes('1st') || w.position.includes('2nd'));
                      const posColor = w.color || (isRunnerUp ? '#f97316' : '#00a3e0');
                      return (
                        <tr key={w.id}>
                          <td className="bold-text" style={{ color: '#64748b' }}>
                            {String(idx + 1).padStart(2, '0')}
                          </td>
                          <td className="bold-text" style={{ color: '#0f172a' }}>
                            {w.organisation || '—'}
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            {w.imagePath && String(w.imagePath).trim() ? (
                              <img
                                src={getResolvedImage(w.imagePath, 'WINNER')}
                                alt={w.organisation || 'Past Winner'}
                                style={{ width: '48px', height: '32px', borderRadius: '4px', objectFit: 'cover', border: '1px solid #cbd5e1', verticalAlign: 'middle' }}
                              />
                            ) : (
                              <span style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 600 }}>No Photo</span>
                            )}
                          </td>
                          <td style={{ fontSize: '13px', color: '#1e293b', fontWeight: '500' }}>
                            {w.category}
                          </td>
                          <td style={{ fontWeight: '600', color: '#334155', whiteSpace: 'nowrap' }}>
                            {w.yearStr || w.year}
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <span
                              className="past-winner-pos-pill"
                              style={{ backgroundColor: posColor }}
                            >
                              {isRunnerUp ? 'Runner Up' : (w.position || 'Winner')}
                            </span>
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <div style={{ display: 'flex', gap: '0.4rem', justifyContent: 'center', alignItems: 'center' }}>
                              <button
                                type="button"
                                className="action-btn-pill-edit"
                                onClick={() => handleOpenWinnerEdit(w)}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="action-btn-trash"
                                onClick={() => handleDeleteWinner(w)}
                                title="Delete Winner"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Card 5: Final Evaluation and Ranking */}
          <div className="dashboard-card">
            <div className="card-header-bar" style={{ alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
              <div className="card-title-group">
                <h3 className="card-title">Final Evaluation and Ranking</h3>
              </div>

              <div className="card-actions" style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                {/* CATEGORY Filter Dropdown */}
                <div className="filter-dropdown-container" ref={evalCatDropdownRef}>
                  <button
                    type="button"
                    className="btn-filter-pill-select"
                    onClick={() => {
                      setShowEvalCatDropdown(!showEvalCatDropdown);
                      setShowEvalStatusDropdown(false);
                    }}
                  >
                    <span>
                      {evalCategoryFilter === 'ALL' ? 'CATEGORY' : (evalCategoryFilter.length > 25 ? evalCategoryFilter.slice(0, 22) + '...' : evalCategoryFilter)}
                    </span>
                    <ChevronDown size={14} />
                  </button>

                  {showEvalCatDropdown && (
                    <div className="filter-dropdown-menu" style={{ minWidth: '320px', right: 0, zIndex: 100, maxHeight: '350px', overflowY: 'auto' }}>
                      <div
                        className={`filter-menu-item ${evalCategoryFilter === 'ALL' ? 'active' : ''}`}
                        onClick={() => { setEvalCategoryFilter('ALL'); setShowEvalCatDropdown(false); }}
                      >
                        <strong>All Categories</strong>
                      </div>
                      <div style={{ borderTop: '1px solid #edf2f7', margin: '4px 0' }} />
                      {ANNUAL_AWARD_CATEGORIES.map(cat => (
                        <div
                          key={cat}
                          className={`filter-menu-item ${evalCategoryFilter === cat ? 'active' : ''}`}
                          onClick={() => { setEvalCategoryFilter(cat); setShowEvalCatDropdown(false); }}
                        >
                          {cat}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* STATUS Filter Dropdown */}
                <div className="filter-dropdown-container" ref={evalStatusDropdownRef}>
                  <button
                    type="button"
                    className="btn-filter-pill-select"
                    onClick={() => {
                      setShowEvalStatusDropdown(!showEvalStatusDropdown);
                      setShowEvalCatDropdown(false);
                    }}
                  >
                    <span>{evalStatusFilter === 'ALL' ? 'STATUS' : evalStatusFilter}</span>
                    <ChevronDown size={14} />
                  </button>

                  {showEvalStatusDropdown && (
                    <div className="filter-dropdown-menu" style={{ minWidth: '160px', right: 0, zIndex: 100 }}>
                      <div
                        className={`filter-menu-item ${evalStatusFilter === 'ALL' ? 'active' : ''}`}
                        onClick={() => { setEvalStatusFilter('ALL'); setShowEvalStatusDropdown(false); }}
                      >
                        <strong>All Status</strong>
                      </div>
                      <div style={{ borderTop: '1px solid #edf2f7', margin: '4px 0' }} />
                      <div
                        className={`filter-menu-item ${evalStatusFilter === 'Winner' ? 'active' : ''}`}
                        onClick={() => { setEvalStatusFilter('Winner'); setShowEvalStatusDropdown(false); }}
                      >
                        Winner
                      </div>
                      <div
                        className={`filter-menu-item ${evalStatusFilter === 'Runner Up' ? 'active' : ''}`}
                        onClick={() => { setEvalStatusFilter('Runner Up'); setShowEvalStatusDropdown(false); }}
                      >
                        Runner Up
                      </div>
                    </div>
                  )}
                </div>

                {/* Cyan DOWNLOAD EXCEL Button */}
                <button
                  type="button"
                  className="btn-download-cyan"
                  onClick={handleDownloadEvaluationExcel}
                  disabled={downloadingExcel}
                  title="Download Final Evaluation & Ranking Excel"
                >
                  <span>{downloadingExcel ? 'DOWNLOADING...' : 'DOWNLOAD EXCEL'}</span>
                  <Download size={14} />
                </button>
              </div>
            </div>

            <div className="table-wrapper sticky-header-wrapper">
              <table className="oppi-dashboard-table sticky-header-table">
                <thead>
                  <tr>
                    <th style={{ width: '60px' }}>App ID</th>
                    <th>Name</th>
                    <th>Organisation</th>
                    <th>Category</th>
                    {displayedEvalJuries.map(j => (
                      <th key={j.juryKey} style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                        {j.name}
                      </th>
                    ))}
                    <th style={{ textAlign: 'center', width: '90px' }}>Total</th>
                    <th style={{ textAlign: 'center', width: '90px' }}>Average</th>
                    <th style={{ textAlign: 'center', width: '130px' }}>Position</th>
                  </tr>
                </thead>
                <tbody>
                  {evaluationRankingList.length === 0 ? (
                    <tr>
                      <td colSpan={7 + displayedEvalJuries.length} className="table-empty">
                        No evaluation ranking records found matching filters.
                      </td>
                    </tr>
                  ) : (
                    evaluationRankingList.map((item) => {
                      const pos = item.position || '';
                      let posClass = 'pos-badge-default';
                      if (pos.toLowerCase() === 'winner') posClass = 'pos-badge-winner';
                      else if (pos.toLowerCase().includes('runner')) posClass = 'pos-badge-runner';

                      return (
                        <tr key={item.id}>
                          <td className="id-col">{item.displayId}</td>
                          <td className="bold-text">{item.name}</td>
                          <td>{item.organisation}</td>
                          <td>{item.category}</td>
                          {displayedEvalJuries.map(j => (
                            <td key={j.juryKey} style={{ textAlign: 'center', fontWeight: '600', color: '#1e293b' }}>
                              {item.scores[j.juryKey] !== undefined && item.scores[j.juryKey] !== null ? item.scores[j.juryKey] : '—'}
                            </td>
                          ))}
                          <td style={{ textAlign: 'center', fontWeight: '800', color: '#0f172a' }}>
                            {typeof item.total === 'number' ? item.total.toFixed(2).replace(/\.00$/, '') : item.total}
                          </td>
                          <td style={{ textAlign: 'center', fontWeight: '700', color: '#0369a1' }}>
                            {typeof item.average === 'number' && item.average > 0 ? item.average.toFixed(2).replace(/\.00$/, '') : '—'}
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <span className={posClass}>
                              {item.position}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* PREMIUM APPLICATION PREVIEW / AUDIT MODAL */}
      {showModal && selectedAppId && (
        <div className="admin-modal-overlay">
          <div className="admin-modal-container">
            <div className="admin-modal-header">
              <h2>Application Audit Trail & Details — #{String(selectedAppId).padStart(2, '0')}</h2>
              <button
                className="admin-modal-close-btn"
                onClick={() => { setShowModal(false); setSelectedAppId(null); }}
              >
                <X size={20} />
              </button>
            </div>

            <div className="admin-modal-body">
              {selectedAppDetail ? (
                <div className="modal-audit-content">
                  <div className="modal-status-banner">
                    <span className="status-label">Current Stage Status:</span>
                    <span className={`oppi-status-tag status-${selectedAppDetail.status?.toLowerCase()}`}>
                      {getAppStatusPill(selectedAppDetail.status).label}
                    </span>
                  </div>

                  {/* Jury Reviews breakdown */}
                  {selectedAppDetail.jury_reviews && selectedAppDetail.jury_reviews.length > 0 && (() => {
                    const selectedAppRecord = apps.find(a => Number(a.id) === Number(selectedAppId));
                    const selectedAppCategory =
                      selectedAppDetail.personal_info?.award_category ||
                      selectedAppDetail.application_detail?.category ||
                      selectedAppRecord?.category ||
                      '';
                    const criteriaMeta = getCategoryCriteriaMeta(selectedAppCategory);
                    const categoryCriteria = getCategoryCriteria(selectedAppCategory);

                    return (
                      <div className="modal-reviews-section">
                        <div className="modal-reviews-header-row">
                          <h3>Jury Review Score Breakdown ({selectedAppDetail.jury_reviews.length} {selectedAppDetail.jury_reviews.length === 1 ? 'review' : 'reviews'})</h3>
                          <span className="modal-reviews-category-pill">
                            {selectedAppCategory || criteriaMeta.categoryName}
                          </span>
                        </div>
                        <div className="table-wrapper modal-reviews-table-wrapper">
                          <table className="modal-reviews-table">
                            <thead>
                              <tr>
                                <th>Jury Member</th>
                                {categoryCriteria.map(crit => (
                                  <th key={crit.name} className="modal-crit-th">
                                    <div className="modal-crit-th-name">{crit.name}</div>
                                    <div className="modal-crit-th-weight">Weight: {crit.weight}%</div>
                                  </th>
                                ))}
                                <th style={{ textAlign: 'center' }}>Total Score</th>
                                <th>Comments</th>
                              </tr>
                            </thead>
                            <tbody>
                              {selectedAppDetail.jury_reviews.map((r, i) => {
                                const { remarks, criterionScores } = parseJuryReviewComments(r.comments);
                                return (
                                  <tr key={i}>
                                    <td className="bold-text">{r.jury_name}</td>
                                    {categoryCriteria.map(crit => {
                                      const pt = getCriterionPoint(criterionScores, crit.name);
                                      const weightedVal = pt !== null
                                        ? Number(((pt / 10) * crit.weight).toFixed(2))
                                        : null;
                                      return (
                                        <td key={crit.name} className="modal-crit-td">
                                          {pt !== null ? (
                                            <div className="modal-crit-score-cell">
                                              <span className="modal-crit-pt">{pt}/10</span>
                                              <span className="modal-crit-weighted">({weightedVal}/{crit.weight})</span>
                                            </div>
                                          ) : (
                                            '—'
                                          )}
                                        </td>
                                      );
                                    })}
                                    <td className="modal-score-highlight" style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                                      {typeof r.weightedScore === 'number'
                                        ? `${Number(r.weightedScore.toFixed(2))}/100`
                                        : `${r.weightedScore}/100`}
                                    </td>
                                    <td className="comment-text-cell">{remarks}</td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Rejection box if panel rejected */}
                  {selectedAppDetail.status === 'PANEL_REJECTED' && selectedAppDetail.rejection_reason && (
                    <div className="modal-rejection-reason-box">
                      <h4>Panel Chair Rejection Comments:</h4>
                      <p>"{selectedAppDetail.rejection_reason}"</p>
                    </div>
                  )}

                  {/* Complete Application Form Details Section */}
                  <div className="modal-form-details-section">
                    <h3>Submitted Form Content</h3>
                    <div className="form-preview-card">
                      <ApplicationPreview appId={selectedAppId} />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="modal-loading-state">
                  <div className="spinner"></div>
                  <span>Fetching application details & audit trail...</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* PREMIUM PANEL MEMBER CREATE/EDIT MODAL */}
      {showPanelForm && (
        <div className="admin-modal-overlay">
          <div className="admin-modal-container compact-modal">
            <div className="admin-modal-header">
              <h2>{editingMember ? 'Edit Panel Members' : 'Add Panel Member'}</h2>
              <button
                className="admin-modal-close-btn"
                onClick={() => setShowPanelForm(false)}
              >
                <X size={20} />
              </button>
            </div>

            <div className="admin-modal-body">
              {error && <div className="modal-error-banner">⚠️ {error}</div>}
              {success && <div className="modal-success-banner">✓ {success}</div>}
              <form onSubmit={handleSavePanelMember} className="modal-crud-form">
                <div className="modal-form-row">
                  <div className={`modal-form-group ${fieldErrors.name ? 'has-error' : ''}`}>
                    <label>Full Name <span className="req">*</span></label>
                    <input
                      type="text"
                      value={panelName}
                      onChange={(e) => {
                        setPanelName(e.target.value);
                        if (fieldErrors.name) setFieldErrors(prev => ({ ...prev, name: null }));
                      }}
                      placeholder="enter name"
                      required
                    />
                    {fieldErrors.name && <span className="field-error-message">⚠️ {fieldErrors.name}</span>}
                  </div>

                  <div className="modal-form-group">
                    <label>Panel Role Type <span className="req">*</span></label>
                    <select value={panelType} onChange={(e) => setPanelType(e.target.value)}>
                      <option value="JURY">Jury Member</option>
                      {/* <option value="VALIDATOR">Validator</option>
                      <option value="PANEL_CHAIR">Panel Chair</option> */}
                    </select>
                  </div>
                </div>

                {panelType === 'JURY' && (
                  <div className="modal-form-group full-width">
                    <label>Award Category</label>
                    <select
                      value={panelCategory}
                      onChange={(e) => setPanelCategory(e.target.value)}
                    >
                      {ANNUAL_AWARD_CATEGORIES.map(cat => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>
                )}

                <div className={`modal-form-group full-width ${fieldErrors.role ? 'has-error' : ''}`}>
                  <label>Designation &amp; Affiliation Description <span className="req">*</span></label>
                  <textarea
                    value={panelRole}
                    onChange={(e) => {
                      setPanelRole(e.target.value);
                      if (fieldErrors.role) setFieldErrors(prev => ({ ...prev, role: null }));
                    }}
                    placeholder="abc...."
                    rows="3"
                    required
                  />
                  {fieldErrors.role && <span className="field-error-message">⚠️ {fieldErrors.role}</span>}
                </div>

                {!(editingMember && panelType === 'PANEL_CHAIR') && (
                  <div className="modal-form-row">
                    <div className={`modal-form-group ${fieldErrors.email ? 'has-error' : ''}`}>
                      <label>Email ID <span className="req">*</span></label>
                      <input
                        type="email"
                        value={panelEmail}
                        onChange={(e) => {
                          setPanelEmail(e.target.value);
                          if (fieldErrors.email) setFieldErrors(prev => ({ ...prev, email: null }));
                        }}
                        placeholder="enter email"
                        required
                      />
                      {fieldErrors.email && <span className="field-error-message">⚠️ {fieldErrors.email}</span>}
                    </div>

                    <div className={`modal-form-group ${fieldErrors.password ? 'has-error' : ''}`}>
                      <label>Password {!editingMember && <span className="req">*</span>}</label>
                      <div className="password-input-wrapper">
                        <input
                          type={showPanelPassword ? 'text' : 'password'}
                          value={panelPassword}
                          onChange={(e) => {
                            setPanelPassword(e.target.value);
                            if (fieldErrors.password) setFieldErrors(prev => ({ ...prev, password: null }));
                          }}
                          placeholder={editingMember ? "Leave blank to keep unchanged" : "••••••••"}
                          required={!editingMember}
                        />
                        <button
                          type="button"
                          className="password-toggle-btn"
                          onClick={() => setShowPanelPassword(!showPanelPassword)}
                        >
                          {showPanelPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                      </div>
                      <span className="field-hint-text">Minimum 8 characters with at least 1 uppercase letter, 1 lowercase letter, and 1 number</span>
                      {fieldErrors.password && <span className="field-error-message">⚠️ {fieldErrors.password}</span>}
                    </div>
                  </div>
                )}

                <div className="modal-form-row">
                  <div className="modal-form-group">
                    <label>Sort Order Index</label>
                    <input
                      type="number"
                      value={panelSortOrder}
                      onChange={(e) => setPanelSortOrder(e.target.value)}
                      min="0"
                    />
                  </div>

                  <div className={`modal-form-group ${fieldErrors.image ? 'has-error' : ''}`}>
                    <label>Upload Photo <span className="req">*</span></label>
                    <div className="modal-file-upload-wrapper">
                      <Upload size={18} style={{ color: '#0284c7', marginBottom: '4px' }} />
                      <span style={{ fontSize: '0.8rem', fontWeight: '700', color: '#475569' }}>
                        {uploadingImage ? 'Uploading image...' : 'Choose image file'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageUpload}
                        className="modal-file-input"
                      />
                    </div>
                    {fieldErrors.image && <span className="field-error-message">⚠️ {fieldErrors.image}</span>}
                  </div>
                </div>

                {panelImagePath && (
                  <div className="modal-upload-preview">
                    <img
                      src={getResolvedImage(panelImagePath)}
                      alt="Preview"
                      className="modal-avatar-preview"
                    />
                    <span className="modal-avatar-path">{panelImagePath}</span>
                  </div>
                )}

                <div className="modal-form-actions">
                  <button
                    type="submit"
                    className="btn-save-item"
                    disabled={uploadingImage || loading}
                  >
                    {loading ? 'Saving...' : 'Save Panel Member'}
                  </button>
                  <button
                    type="button"
                    className="btn-cancel-item"
                    onClick={() => setShowPanelForm(false)}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* PREMIUM PAST WINNER CREATE/EDIT MODAL */}
      {showWinnerForm && (
        <div className="admin-modal-overlay">
          <div className="admin-modal-container compact-modal">
            <div className="admin-modal-header">
              <h2>{editingWinner ? 'Edit Winner Record' : 'Add New Winner Record'}</h2>
              <button
                className="admin-modal-close-btn"
                onClick={() => setShowWinnerForm(false)}
              >
                <X size={20} />
              </button>
            </div>

            <div className="admin-modal-body">
              {error && <div className="modal-error-banner">⚠️ {error}</div>}
              {success && <div className="modal-success-banner">✓ {success}</div>}
              <form onSubmit={handleSaveWinner} className="modal-crud-form">
                <div className="modal-form-group full-width" style={{ background: '#f8fafc', padding: '12px', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '12px' }}>
                  <label style={{ color: '#0f172a', fontWeight: '700' }}>Select Existing Applicant (Optional)</label>
                  <select
                    value={selectedExistingApplicant}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSelectedExistingApplicant(val);
                      if (val) {
                        const selectedApp = apps.find(a => String(a.Id || a.id) === String(val));
                        if (selectedApp) {
                          const category = selectedApp.category || ANNUAL_AWARD_CATEGORIES[0];
                          const institute = selectedApp.company || '';

                          if (category) setWinnerCategory(category);
                          if (institute) {
                            setWinnerOrganisation(institute);
                            if (fieldErrors.organisation) setFieldErrors(prev => ({ ...prev, organisation: null }));
                          }
                          setWinnerDescription(`Excellence in ${category}`);
                        }
                      }
                    }}
                  >
                    <option value="">-- Custom / Non-Existing Winner --</option>
                    {apps
                      .filter(app => String(app.Id || app.id) === String(selectedExistingApplicant) || (app.status && app.status.includes('APPROVED')))
                      .map(app => {
                        const appId = app.Id || app.id;
                        return (
                          <option key={appId} value={appId}>
                            App #{appId} - {app.applicant_name || app.user_name} {app.company ? `(${app.company})` : ''}
                          </option>
                        );
                      })}
                  </select>
                  <span className="field-hint-text">Select an approved applicant to pre-fill winner details, or leave as custom to manually add an external winner.</span>
                </div>

                <div className={`modal-form-group full-width ${fieldErrors.organisation ? 'has-error' : ''}`}>
                  <label>Organisation / Company <span className="req">*</span></label>
                  <input
                    type="text"
                    value={winnerOrganisation}
                    onChange={(e) => {
                      setWinnerOrganisation(e.target.value);
                      if (fieldErrors.organisation) setFieldErrors(prev => ({ ...prev, organisation: null }));
                    }}
                    placeholder="e.g. Company name 123"
                    required
                  />
                  {fieldErrors.organisation && <span className="field-error-message">⚠️ {fieldErrors.organisation}</span>}
                </div>

                <div className="modal-form-row">
                  <div className="modal-form-group">
                    <label>Award Category <span className="req">*</span></label>
                    {(() => {
                      const selectedApp = selectedExistingApplicant
                        ? apps.find(a => String(a.Id || a.id) === String(selectedExistingApplicant))
                        : null;
                      const lockedCat = selectedApp?.category?.trim() || '';
                      const allowedCategories = lockedCat ? [lockedCat] : ANNUAL_AWARD_CATEGORIES;
                      return (
                        <>
                          <select
                            value={lockedCat || winnerCategory}
                            onChange={(e) => setWinnerCategory(e.target.value)}
                            disabled={Boolean(lockedCat)}
                          >
                            {allowedCategories.map(cat => (
                              <option key={cat} value={cat}>{cat}</option>
                            ))}
                          </select>
                          {lockedCat && (
                            <span className="field-hint-text">Locked to the selected applicant&apos;s nominated category.</span>
                          )}
                        </>
                      );
                    })()}
                  </div>

                  <div className={`modal-form-group ${fieldErrors.yearStr ? 'has-error' : ''}`}>
                    <label>Award Year / Session <span className="req">*</span></label>
                    <input
                      type="text"
                      value={winnerYearStr}
                      onChange={(e) => {
                        setWinnerYearStr(e.target.value);
                        if (fieldErrors.yearStr) setFieldErrors(prev => ({ ...prev, yearStr: null }));
                      }}
                      placeholder="2025-2026"
                      required
                    />
                    {fieldErrors.yearStr && <span className="field-error-message">⚠️ {fieldErrors.yearStr}</span>}
                  </div>
                </div>

                <div className="modal-form-row">
                  <div className="modal-form-group">
                    <label>Position <span className="req">*</span></label>
                    <select
                      value={winnerPosition}
                      onChange={(e) => {
                        const pos = e.target.value;
                        setWinnerPosition(pos);
                        if (!editingWinner) {
                          if (pos.toLowerCase().includes('runner') || pos.includes('1st') || pos.includes('2nd')) setWinnerColor('#f97316');
                          else if (pos === 'Winner') setWinnerColor('#00a3e0');
                        }
                      }}
                    >
                      <option value="Winner">Winner</option>
                      <option value="Runner Up">Runner Up</option>
                      <option value="Special Recognition">Special Recognition</option>
                    </select>
                  </div>

                  <div className="modal-form-group">
                    <label>Card Accent Color</label>
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                      <input
                        type="color"
                        value={winnerColor || '#00a3e0'}
                        onChange={(e) => setWinnerColor(e.target.value)}
                        style={{ width: '40px', height: '38px', padding: '2px', cursor: 'pointer', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                      />
                      <input
                        type="text"
                        value={winnerColor}
                        onChange={(e) => setWinnerColor(e.target.value)}
                        placeholder="#00a3e0"
                        style={{ flex: 1 }}
                      />
                    </div>
                  </div>
                </div>

                <div className="modal-form-row">
                  <div className={`modal-form-group full-width ${fieldErrors.image ? 'has-error' : ''}`}>
                    <label>Upload Photo {!editingWinner && <span className="req">*</span>}</label>
                    <div className="modal-file-upload-wrapper">
                      <Upload size={18} style={{ color: '#0284c7', marginBottom: '4px' }} />
                      <span style={{ fontSize: '0.8rem', fontWeight: '700', color: '#475569' }}>
                        {uploadingWinnerImage ? 'Uploading photo...' : 'Choose photo file'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleWinnerImageUpload}
                        className="modal-file-input"
                      />
                    </div>
                    {fieldErrors.image && <span className="field-error-message">⚠️ {fieldErrors.image}</span>}
                  </div>
                </div>

                <div className="modal-form-group full-width">
                  <label>Detailed Description</label>
                  <textarea
                    value={winnerDescription}
                    onChange={(e) => setWinnerDescription(e.target.value)}
                    placeholder="Additional details regarding the achievement or category impact..."
                    rows="3"
                  />
                </div>

                {winnerImagePath && (
                  <div className="modal-upload-preview">
                    <img
                      src={getResolvedImage(winnerImagePath, 'WINNER')}
                      alt="Preview"
                      className="modal-avatar-preview"
                    />
                    <span className="modal-avatar-path">{winnerImagePath}</span>
                  </div>
                )}

                <div className="modal-form-actions">
                  <button
                    type="submit"
                    className="btn-save-item"
                    disabled={uploadingWinnerImage || loading}
                  >
                    {loading ? 'Saving...' : (editingWinner ? 'Update Winner' : 'Add Winner')}
                  </button>
                  <button
                    type="button"
                    className="btn-cancel-item"
                    onClick={() => setShowWinnerForm(false)}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="admin-modal-overlay">
          <div className="admin-modal-container compact-modal confirmation-modal">
            <div className="admin-modal-header" style={{ borderBottom: '1px solid #fee2e2' }}>
              <h2 style={{ color: 'white' }}>Confirm Deletion</h2>
              <button
                className="admin-modal-close-btn"
                onClick={() => setDeleteTarget(null)}
              >
                <X size={20} />
              </button>
            </div>

            <div className="admin-modal-body" style={{ padding: '1.5rem', textAlign: 'center' }}>
              <div style={{ fontSize: '3rem', marginBottom: '0.75rem', lineHeight: 1 }}>⚠️</div>
              <p style={{ fontSize: '1rem', fontWeight: '600', color: '#1e293b', marginBottom: '0.5rem' }}>
                Are you sure you want to delete this {
                  deleteTarget.type === 'APPLICATION'
                    ? 'application'
                    : deleteTarget.type === 'MEMBER'
                    ? 'panel member'
                    : 'winner record'
                }?
              </p>
              <p style={{ fontSize: '1.1rem', fontWeight: '800', color: '#dc2626', marginBottom: '1.25rem' }}>
                {deleteTarget.name}
              </p>
              <p style={{ fontSize: '0.85rem', color: '#64748b' }}>
                This action is permanent and cannot be undone.
              </p>
            </div>

            <div className="modal-form-actions" style={{ justifyContent: 'center', gap: '1rem', padding: '1rem 1.5rem 1.5rem 1.5rem', borderTop: '1px solid #f1f5f9' }}>
              <button
                type="button"
                className="btn-save-item"
                style={{ background: '#dc2626', borderColor: '#dc2626' }}
                onClick={handleConfirmDelete}
              >
                Delete
              </button>
              <button
                type="button"
                className="btn-cancel-item"
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
};

export default AdminPortal;
