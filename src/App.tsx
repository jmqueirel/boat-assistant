import { Component, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { HashRouter, Route, Routes, useLocation, Navigate } from 'react-router-dom';
import { Home } from './pages/Home';
import { BoatForm } from './pages/BoatForm';
import { SystemDetail, SystemForm, SystemsList } from './pages/Systems';
import { ComponentDetail, ComponentForm, ComponentsList } from './pages/Components';
import { LocationForm, LocationsList } from './pages/Locations';
import { SearchPage } from './pages/Search';
import { BackupPage } from './pages/Backup';
import { Welcome } from './pages/Welcome';
import { repo } from './data';
import { Loading, TabBar } from './ui/kit';

class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="page"><main className="content">
        <div className="empty">
          <h2>Algo ha fallado</h2>
          <p className="muted">Tus datos no se han tocado. Recarga la app. Detalle: {this.state.error.message}</p>
          <button className="btn btn-primary" onClick={() => location.reload()}>Recargar</button>
        </div>
      </main></div>
    );
  }
}

const TAB_ROUTES = ['/', '/sistemas', '/componentes', '/buscar'];

/** Sin barco creado → bienvenida; con barco → la app. Cambia sola al crear o restaurar. */
function Gate() {
  const boat = useLiveQuery(async () => (await repo.getBoat()) ?? null, []);
  if (boat === undefined) return <Loading />;
  if (boat === null) return <Welcome />;
  return <Shell />;
}

function Shell() {
  const { pathname } = useLocation();
  return (
    <>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/sistemas" element={<SystemsList />} />
        <Route path="/sistemas/nuevo" element={<SystemForm />} />
        <Route path="/sistemas/:id" element={<SystemDetail />} />
        <Route path="/sistemas/:id/editar" element={<SystemForm />} />
        <Route path="/componentes" element={<ComponentsList />} />
        <Route path="/componentes/nuevo" element={<ComponentForm />} />
        <Route path="/componentes/:id" element={<ComponentDetail />} />
        <Route path="/componentes/:id/editar" element={<ComponentForm />} />
        <Route path="/ubicaciones" element={<LocationsList />} />
        <Route path="/ubicaciones/nueva" element={<LocationForm />} />
        <Route path="/ubicaciones/:id" element={<LocationForm />} />
        <Route path="/buscar" element={<SearchPage />} />
        <Route path="/barco/editar" element={<BoatForm />} />
        <Route path="/copia" element={<BackupPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {TAB_ROUTES.includes(pathname) && <TabBar />}
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <HashRouter>
        <Gate />
      </HashRouter>
    </ErrorBoundary>
  );
}
