import { type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import { Route, Switch, Redirect, useLocation, Router as WouterRouter } from 'wouter';
import { useGetCurrentUser, getGetCurrentUserQueryKey } from '@workspace/api-client-react';
import { Shell, Mark } from '@/components/shell';
import Login from '@/pages/login';
import Today from '@/pages/today';
import Notes from '@/pages/notes';
import Customers from '@/pages/customers';
import CustomerDetail from '@/pages/customer-detail';
import Contacts from '@/pages/contacts';
import Deals from '@/pages/deals';
import Documents from '@/pages/documents';
import Compare from '@/pages/compare';
import Watch from '@/pages/watch';
import Admin from '@/pages/admin';
import Profile from '@/pages/profile';

const queryClient = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false, staleTime: 15_000 } } });

function Authed() {
  const me = useGetCurrentUser({ query: { retry: false, queryKey: getGetCurrentUserQueryKey() } });
  if (me.isLoading) return (
    <div className="grid min-h-[100dvh] place-items-center bg-[#f8fafc]"><Mark className="h-10 w-10 animate-pulse" /></div>
  );
  if (me.isError || !me.data) return <Redirect to="/login" />;
  const user = me.data;
  return (
    <Shell user={user}>
      <RoutedErrorBoundary>
        <Switch>
          <Route path="/">{() => <Today user={user} />}</Route>
          <Route path="/notes" component={Notes} />
          <Route path="/customers">{() => <Customers user={user} />}</Route>
          <Route path="/customers/:id">{(p) => <CustomerDetail id={Number(p.id)} user={user} />}</Route>
          <Route path="/contacts" component={Contacts} />
          <Route path="/deals">{() => <Deals user={user} />}</Route>
          <Route path="/documents">{() => <Documents user={user} />}</Route>
          <Route path="/compare">{() => <Compare user={user} />}</Route>
          <Route path="/watch" component={Watch} />
          <Route path="/admin">{() => user.role === 'admin' ? <Admin /> : <Redirect to="/" />}</Route>
          <Route path="/profile">{() => <Profile user={user} />}</Route>
          <Route component={NotFound} />
        </Switch>
      </RoutedErrorBoundary>
    </Shell>
  );
}

function Router() {
  const [loc] = useLocation();
  if (loc === '/login') return <Login />;
  return <Authed />;
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
