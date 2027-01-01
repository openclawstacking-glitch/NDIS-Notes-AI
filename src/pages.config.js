/**
 * pages.config.js - Page routing configuration
 * 
 * This file is AUTO-GENERATED. Do not add imports or modify PAGES manually.
 * Pages are auto-registered when you create files in the ./pages/ folder.
 * 
 * THE ONLY EDITABLE VALUE: mainPage
 * This controls which page is the landing page (shown when users visit the app).
 * 
 * Example file structure:
 * 
 *   import HomePage from './pages/HomePage';
 *   import Dashboard from './pages/Dashboard';
 *   import Settings from './pages/Settings';
 *   
 *   export const PAGES = {
 *       "HomePage": HomePage,
 *       "Dashboard": Dashboard,
 *       "Settings": Settings,
 *   }
 *   
 *   export const pagesConfig = {
 *       mainPage: "HomePage",
 *       Pages: PAGES,
 *   };
 * 
 * Example with Layout (wraps all pages):
 *
 *   import Home from './pages/Home';
 *   import Settings from './pages/Settings';
 *   import __Layout from './Layout.jsx';
 *
 *   export const PAGES = {
 *       "Home": Home,
 *       "Settings": Settings,
 *   }
 *
 *   export const pagesConfig = {
 *       mainPage: "Home",
 *       Pages: PAGES,
 *       Layout: __Layout,
 *   };
 *
 * To change the main page from HomePage to Dashboard, use find_replace:
 *   Old: mainPage: "HomePage",
 *   New: mainPage: "Dashboard",
 *
 * The mainPage value must match a key in the PAGES object exactly.
 */
import AddParticipant from './pages/AddParticipant';
import AddShift from './pages/AddShift';
import AddWorker from './pages/AddWorker';
import AdminDashboard from './pages/AdminDashboard';
import AnalyticsDashboard from './pages/AnalyticsDashboard';
import AuditExport from './pages/AuditExport';
import BudgetAlerts from './pages/BudgetAlerts';
import BudgetManagement from './pages/BudgetManagement';
import ClaimsManagement from './pages/ClaimsManagement';
import ComplianceDashboard from './pages/ComplianceDashboard';
import ComplianceMapping from './pages/ComplianceMapping';
import CreateNote from './pages/CreateNote';
import Dashboard from './pages/Dashboard';
import EvidenceTimeline from './pages/EvidenceTimeline';
import GoalTracking from './pages/GoalTracking';
import IncidentDetail from './pages/IncidentDetail';
import IncidentWorkflow from './pages/IncidentWorkflow';
import Incidents from './pages/Incidents';
import NoteDetail from './pages/NoteDetail';
import Notes from './pages/Notes';
import ParticipantDetail from './pages/ParticipantDetail';
import ParticipantPortal from './pages/ParticipantPortal';
import Participants from './pages/Participants';
import Payroll from './pages/Payroll';
import ProviderOnboarding from './pages/ProviderOnboarding';
import ReportIncident from './pages/ReportIncident';
import Reports from './pages/Reports';
import Settings from './pages/Settings';
import Shifts from './pages/Shifts';
import SkillsDatabase from './pages/SkillsDatabase';
import SmartScheduler from './pages/SmartScheduler';
import TrainingManagement from './pages/TrainingManagement';
import WorkerAvailability from './pages/WorkerAvailability';
import WorkerDetail from './pages/WorkerDetail';
import WorkerPortal from './pages/WorkerPortal';
import WorkerTraining from './pages/WorkerTraining';
import Workers from './pages/Workers';
import __Layout from './Layout.jsx';


export const PAGES = {
    "AddParticipant": AddParticipant,
    "AddShift": AddShift,
    "AddWorker": AddWorker,
    "AdminDashboard": AdminDashboard,
    "AnalyticsDashboard": AnalyticsDashboard,
    "AuditExport": AuditExport,
    "BudgetAlerts": BudgetAlerts,
    "BudgetManagement": BudgetManagement,
    "ClaimsManagement": ClaimsManagement,
    "ComplianceDashboard": ComplianceDashboard,
    "ComplianceMapping": ComplianceMapping,
    "CreateNote": CreateNote,
    "Dashboard": Dashboard,
    "EvidenceTimeline": EvidenceTimeline,
    "GoalTracking": GoalTracking,
    "IncidentDetail": IncidentDetail,
    "IncidentWorkflow": IncidentWorkflow,
    "Incidents": Incidents,
    "NoteDetail": NoteDetail,
    "Notes": Notes,
    "ParticipantDetail": ParticipantDetail,
    "ParticipantPortal": ParticipantPortal,
    "Participants": Participants,
    "Payroll": Payroll,
    "ProviderOnboarding": ProviderOnboarding,
    "ReportIncident": ReportIncident,
    "Reports": Reports,
    "Settings": Settings,
    "Shifts": Shifts,
    "SkillsDatabase": SkillsDatabase,
    "SmartScheduler": SmartScheduler,
    "TrainingManagement": TrainingManagement,
    "WorkerAvailability": WorkerAvailability,
    "WorkerDetail": WorkerDetail,
    "WorkerPortal": WorkerPortal,
    "WorkerTraining": WorkerTraining,
    "Workers": Workers,
}

export const pagesConfig = {
    mainPage: "Dashboard",
    Pages: PAGES,
    Layout: __Layout,
};