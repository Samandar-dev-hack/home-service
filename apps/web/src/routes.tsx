import { lazy, Suspense, type ComponentType } from 'react';
import { Outlet, type RouteObject } from 'react-router';
import { AppProviders } from './AppProviders';
import { FORGOT_PATH, PASSWORD_PATH, RESET_PATH } from './auth/home-path';
import { HomeRedirect, RedirectIfLoggedIn, RequireRole, RequireSession } from './auth/RequireRole';
import { Loading } from './components/QueryState';
import { RouteFocus } from './components/RouteFocus';
import { RouteError } from './components/RouteError';
import GuestHome from './pages/GuestHome';
import Login from './pages/Login';
import { PanelMode } from './panel/mode';
import NotFound from './pages/NotFound';
import Register from './pages/Register';
import Welcome from './pages/Welcome';

function lazyFrom<M extends Record<string, ComponentType<any>>>(load: () => Promise<M>) {
  return <K extends keyof M>(name: K) => lazy(async () => ({ default: (await load())[name] }));
}

const HelpPage = lazy(() => import('./pages/HelpPage'));
const ChangePasswordPage = lazy(() => import('./pages/ChangePasswordPage'));
const resetPages = lazyFrom(() => import('./pages/PasswordResetPages'));
const ForgotPasswordPage = resetPages('ForgotPasswordPage');
const ResetPasswordPage = resetPages('ResetPasswordPage');
const legal = lazyFrom(() => import('./pages/LegalPages'));
const PrivacyPage = legal('PrivacyPage');
const TermsPage = legal('TermsPage');
const DeletionPage = legal('DeletionPage');
const info = lazyFrom(() => import('./pages/InfoPages'));
const AboutPage = info('AboutPage');
const HowPage = info('HowPage');
const OrderGuidePage = info('OrderGuidePage');
const MastersInfoPage = info('MastersInfoPage');
const WarrantyPage = info('WarrantyPage');

const customer = lazyFrom(() => import('./areas/customer'));
const master = lazyFrom(() => import('./areas/master'));
const admin = lazyFrom(() => import('./areas/admin'));
const panel = lazyFrom(() => import('./areas/panel'));

const CategoryPage = customer('CategoryPage');
const CustomerHome = customer('CustomerHome');
const OrderPage = customer('OrderPage');
const OrdersPage = customer('OrdersPage');
const OrderStatusPage = customer('OrderStatusPage');
const ProfilePage = customer('ProfilePage');
const UrgentPage = customer('UrgentPage');

const MasterLocationProvider = master('MasterLocationProvider');
const MasterApplicationPage = master('MasterApplicationPage');
const MasterAvailableOrderPage = master('MasterAvailableOrderPage');
const MasterEarningsPage = master('MasterEarningsPage');
const MasterHome = master('MasterHome');
const RequireApproved = master('RequireApproved');
const MasterOrderPage = master('MasterOrderPage');
const MasterOrdersPage = master('MasterOrdersPage');
const MasterProfilePage = master('MasterProfilePage');
const MasterSettingsPage = master('MasterSettingsPage');

const AdminComplaintsPage = admin('AdminComplaintsPage');
const AdminHome = admin('AdminHome');
const AdminOrderPage = admin('AdminOrderPage');
const AdminOrdersPage = admin('AdminOrdersPage');
const AdminPaymentsPage = admin('AdminPaymentsPage');
const AdminServicesPage = admin('AdminServicesPage');
const AdminUsersPage = admin('AdminUsersPage');

const MasterDetailPage = admin('MasterDetailPage');
const MastersPage = admin('MastersPage');
const NewMasterPage = admin('NewMasterPage');

const AdminToApp = panel('AdminToApp');
const PanelChangePasswordPage = panel('PanelChangePasswordPage');
const PanelForgotPasswordPage = panel('PanelForgotPasswordPage');
const PanelResetPasswordPage = panel('PanelResetPasswordPage');
const PanelHome = panel('PanelHome');
const PanelLogin = panel('PanelLogin');
const PanelShell = panel('PanelShell');

function PageLoading() {
  return (
    <main className="mx-auto w-full max-w-[420px] px-5 pt-[max(20px,env(safe-area-inset-top))] font-sans">
      <Loading />
    </main>
  );
}

const masterPages: RouteObject[] = [
  { index: true, element: <MasterHome /> },
  { path: 'ariza', element: <MasterApplicationPage /> },
  {
    path: 'yangi/:id',
    element: (
      <RequireApproved>
        <MasterAvailableOrderPage />
      </RequireApproved>
    ),
  },
  { path: 'buyurtmalar', element: <MasterOrdersPage /> },
  { path: 'buyurtmalar/:id', element: <MasterOrderPage /> },
  { path: 'daromad', element: <MasterEarningsPage /> },
  { path: 'profil', element: <MasterProfilePage /> },
  { path: 'profil/sozlamalar', element: <MasterSettingsPage /> },
];

export const appRoutes: RouteObject[] = [
  {
    errorElement: <RouteError />,
    element: (
      <AppProviders>
        <RouteFocus />
        <Suspense fallback={<PageLoading />}>
          <Outlet />
        </Suspense>
      </AppProviders>
    ),
    children: [
      {
        errorElement: <RouteError chrome />,
        children: [
          { path: '/', element: <HomeRedirect guest={<GuestHome />} /> },
          { path: '/yordam', element: <HelpPage /> },
          { path: '/biz-haqimizda', element: <AboutPage /> },
          { path: '/qanday-ishlaydi', element: <HowPage /> },
          { path: '/buyurtma-berish', element: <OrderGuidePage /> },
          { path: '/ustalar-uchun', element: <MastersInfoPage /> },
          { path: '/kafolat', element: <WarrantyPage /> },
          { path: '/maxfiylik', element: <PrivacyPage /> },
          { path: '/shartlar', element: <TermsPage /> },
          { path: '/hisobni-ochirish', element: <DeletionPage /> },
          {
            path: '/kirish',
            element: (
              <RedirectIfLoggedIn>
                <Login />
              </RedirectIfLoggedIn>
            ),
          },
          {
            path: FORGOT_PATH,
            element: (
              <RedirectIfLoggedIn>
                <ForgotPasswordPage />
              </RedirectIfLoggedIn>
            ),
          },
          { path: `${RESET_PATH}/:token`, element: <ResetPasswordPage /> },
          {
            path: '/royxatdan-otish',
            element: (
              <RedirectIfLoggedIn>
                <Register />
              </RedirectIfLoggedIn>
            ),
          },
          {
            path: '/salom',
            element: (
              <RequireSession>
                <Welcome />
              </RequireSession>
            ),
          },
          {
            path: PASSWORD_PATH,
            element: (
              <RequireSession forced={false}>
                <ChangePasswordPage />
              </RequireSession>
            ),
          },
          {
            path: '/mijoz',
            element: (
              <RequireRole role="CUSTOMER">
                <CustomerHome />
              </RequireRole>
            ),
          },
          {
            path: '/mijoz/xizmat/:slug',
            element: (
              <RequireRole role="CUSTOMER">
                <CategoryPage />
              </RequireRole>
            ),
          },
          {
            path: '/mijoz/shoshilinch',
            element: (
              <RequireRole role="CUSTOMER">
                <UrgentPage />
              </RequireRole>
            ),
          },
          {
            path: '/mijoz/buyurtma',
            element: (
              <RequireRole role="CUSTOMER">
                <OrderPage />
              </RequireRole>
            ),
          },
          {
            path: '/mijoz/buyurtmalar',
            element: (
              <RequireRole role="CUSTOMER">
                <OrdersPage />
              </RequireRole>
            ),
          },
          {
            path: '/mijoz/buyurtmalar/:id',
            element: (
              <RequireRole role="CUSTOMER">
                <OrderStatusPage />
              </RequireRole>
            ),
          },
          {
            path: '/mijoz/profil',
            element: (
              <RequireRole role="CUSTOMER">
                <ProfilePage />
              </RequireRole>
            ),
          },
          {
            path: '/usta',
            element: (
              <RequireRole role="MASTER">
                <MasterLocationProvider>
                  <Outlet />
                </MasterLocationProvider>
              </RequireRole>
            ),
            children: masterPages,
          },
          {
            path: '/admin',
            element: (
              <RequireRole role="ADMIN">
                <AdminHome />
              </RequireRole>
            ),
          },
          {
            path: '/admin/buyurtmalar',
            element: (
              <RequireRole role="ADMIN">
                <AdminOrdersPage />
              </RequireRole>
            ),
          },
          {
            path: '/admin/buyurtmalar/:id',
            element: (
              <RequireRole role="ADMIN">
                <AdminOrderPage />
              </RequireRole>
            ),
          },
          {
            path: '/admin/ustalar',
            element: (
              <RequireRole role="ADMIN">
                <Outlet />
              </RequireRole>
            ),
            children: [
              { index: true, element: <MastersPage /> },
              { path: 'yangi', element: <NewMasterPage /> },
              { path: ':id', element: <MasterDetailPage /> },
            ],
          },
          {
            path: '/admin/shikoyatlar',
            element: (
              <RequireRole role="ADMIN">
                <AdminComplaintsPage />
              </RequireRole>
            ),
          },
          {
            path: '/admin/hisob-kitob',
            element: (
              <RequireRole role="ADMIN">
                <AdminPaymentsPage />
              </RequireRole>
            ),
          },
          {
            path: '/admin/xizmatlar',
            element: (
              <RequireRole role="ADMIN">
                <AdminServicesPage />
              </RequireRole>
            ),
          },
          {
            path: '/admin/foydalanuvchilar',
            element: (
              <RequireRole role="ADMIN">
                <AdminUsersPage />
              </RequireRole>
            ),
          },
          { path: '*', element: <NotFound /> },
        ],
      },
    ],
  },
];

export const panelRoutes: RouteObject[] = [
  {
    errorElement: <RouteError />,
    element: (
      <PanelMode>
        <AppProviders>
          <RouteFocus />
          <Suspense fallback={<PageLoading />}>
            <Outlet />
          </Suspense>
        </AppProviders>
      </PanelMode>
    ),
    children: [
      {
        errorElement: <RouteError chrome />,
        children: [
          {
            path: '/',
            element: (
              <RequireSession>
                <PanelHome />
              </RequireSession>
            ),
          },
          { path: '/yordam', element: <HelpPage /> },
          { path: '/maxfiylik', element: <PrivacyPage /> },
          { path: '/shartlar', element: <TermsPage /> },
          { path: '/hisobni-ochirish', element: <DeletionPage /> },
          {
            path: '/kirish',
            element: (
              <RedirectIfLoggedIn>
                <PanelLogin />
              </RedirectIfLoggedIn>
            ),
          },
          {
            path: FORGOT_PATH,
            element: (
              <RedirectIfLoggedIn>
                <PanelForgotPasswordPage />
              </RedirectIfLoggedIn>
            ),
          },
          { path: `${RESET_PATH}/:token`, element: <PanelResetPasswordPage /> },
          {
            path: PASSWORD_PATH,
            element: (
              <RequireSession forced={false}>
                <PanelChangePasswordPage />
              </RequireSession>
            ),
          },
          {
            path: '/usta',
            element: (
              <RequireRole role="MASTER">
                <PanelShell>
                  <MasterLocationProvider>
                    <Outlet />
                  </MasterLocationProvider>
                </PanelShell>
              </RequireRole>
            ),
            children: masterPages,
          },
          {
            path: '/admin/ustalar/*',
            element: (
              <RequireRole role="ADMIN">
                <AdminToApp />
              </RequireRole>
            ),
          },
          { path: '*', element: <NotFound /> },
        ],
      },
    ],
  },
];
