import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { lazy, Suspense, useEffect } from 'react';
import { useI18n } from './i18n';
import { useAuth } from './lib/auth';
import AppLayout from './layouts/AppLayout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Incidents from './pages/Incidents';
import IncidentDetail from './pages/IncidentDetail';
import Queues from './pages/Queues';
import WorkOrders from './pages/WorkOrders';
import WorkOrderDetail from './pages/WorkOrderDetail';
import Teams from './pages/Teams';
import Network from './pages/Network';
const Reports = lazy(() => import('./pages/Reports'));
const Workflow = lazy(() => import('./pages/Workflow'));
const Settings = lazy(() => import('./pages/Settings'));
const PrintReport = lazy(() => import('./pages/PrintReport'));
const Trash = lazy(() => import('./pages/Trash'));
const ArchiveDetail = lazy(() => import('./pages/ArchiveDetail'));
const WorkOrderCreate = lazy(() => import('./pages/WorkOrderCreate'));
const IncidentArchive = lazy(() => import('./pages/IncidentArchive'));
const AttachmentsAll = lazy(() => import('./pages/AttachmentsAll'));
const AttachmentViewer = lazy(() => import('./pages/AttachmentViewer'));
const Analytics = lazy(() => import('./pages/Analytics'));
const MapPage = lazy(() => import('./pages/MapPage'));
const Database = lazy(() => import('./pages/Database'));
import { Spinner } from './components/ui';

/** Page title per route, translated; updates when the language changes. */
const TITLE_KEYS: [RegExp, string][] = [
  [/^\/print\//, 'page.report'], [/^\/incidents\/\d+/, 'page.incident'], [/^\/incidents/, 'page.incidents'],
  [/^\/qualification/, 'page.qualification'], [/^\/coordination/, 'page.coordination'], [/^\/work-orders\/\d+/, 'page.workOrder'],
  [/^\/work-orders/, 'page.workOrders'], [/^\/teams/, 'page.teams'], [/^\/interventions/, 'page.interventions'],
  [/^\/validation/, 'page.validation'], [/^\/network/, 'page.network'], [/^\/reports/, 'page.reports'],
  [/^\/workflow/, 'page.workflow'], [/^\/settings/, 'page.settings'], [/^\/trash/, 'page.trash'], [/^\/database/, 'page.database'],
  [/^\/$/, 'page.overview'],
];

function PageMeta({ signedIn }: { signedIn: boolean }) {
  const { t, lang } = useI18n();
  const { pathname } = useLocation();
  useEffect(() => {
    const hit = TITLE_KEYS.find(([re]) => re.test(pathname));
    const key = !signedIn ? 'login.title' : hit ? hit[1] : 'page.overview';
    document.title = `${t(key)} · ${t('app.name')}`;
    let meta = document.querySelector('meta[name="description"]');
    if (!meta) { meta = document.createElement('meta'); meta.setAttribute('name', 'description'); document.head.appendChild(meta); }
    meta.setAttribute('content', t('meta.description'));
  }, [pathname, lang, t, signedIn]);
  return null;
}

export default function App() {
  return (
    <Suspense fallback={<Spinner />}>
      <AppRoutes />
    </Suspense>
  );
}

function AppRoutes() {
  const { user, ready } = useAuth();
  if (!ready) return <Spinner />;
  if (!user) return <><PageMeta signedIn={false} /><Routes><Route path="*" element={<Login />} /></Routes></>;


  return (
    <>
    <PageMeta signedIn />
    <Routes>
      {/* Printable reports: no sidebar, opened in a new tab */}
      <Route path="/print/incident/:id" element={<PrintReport kind="incident" />} />
      <Route path="/print/work-order/:id" element={<PrintReport kind="work-order" />} />
      <Route element={<AppLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="incidents" element={<Incidents />} />
        <Route path="incidents/:id" element={<IncidentDetail />} />
        <Route path="qualification" element={<Queues kind="qualification" />} />
        <Route path="coordination" element={<Queues kind="coordination" />} />
        <Route path="interventions" element={<Queues kind="interventions" />} />
        <Route path="validation" element={<Queues kind="validation" />} />
        <Route path="work-orders" element={<WorkOrders />} />
        <Route path="work-orders/:id" element={<WorkOrderDetail />} />
        <Route path="teams" element={<Teams />} />
        <Route path="network" element={<Network />} />
        <Route path="reports" element={<Reports />} />
        <Route path="workflow" element={<Workflow />} />
        <Route path="settings" element={<Settings />} />
        <Route path="trash" element={<Trash />} />
        <Route path="archives/:id" element={<ArchiveDetail />} />
        <Route path="attachments" element={<AttachmentsAll />} />
        <Route path="attachments/:id" element={<AttachmentViewer />} />
        <Route path="work-orders/new" element={<WorkOrderCreate />} />
        <Route path="incidents/:id/archive" element={<IncidentArchive />} />
        <Route path="analytics" element={<Analytics />} />
        <Route path="map" element={<MapPage />} />
        <Route path="database" element={<Database />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
    </>
  );
}
