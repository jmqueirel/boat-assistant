import { useEffect, useState } from 'react';
import { Search as SearchIcon } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { repo } from '../data';
import { Empty, Page, Row, Section } from '../ui/kit';
import { ComponentRow } from './Components';

export function SearchPage() {
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setQuery(text), 200);
    return () => clearTimeout(t);
  }, [text]);

  const results = useLiveQuery(() => repo.search(query), [query]);
  const total = results ? results.components.length + results.systems.length + results.locations.length : 0;

  return (
    <Page title="Buscar" hasTabs>
      <div className="searchbox">
        <SearchIcon size={20} aria-hidden />
        <input type="search" name="q" placeholder="Componente, sistema, ubicación, marca…" value={text} onChange={(e) => setText(e.target.value)} aria-label="Buscar" autoFocus />
      </div>
      {query.trim() === '' ? (
        <p className="muted pad">Busca sin preocuparte por mayúsculas ni acentos.</p>
      ) : results && total === 0 ? (
        <Empty title="Sin resultados" text={`No hay nada que coincida con «${query.trim()}».`} />
      ) : results ? (
        <>
          {results.components.length > 0 && (
            <Section title={`Componentes (${results.components.length})`}>
              <div className="list">{results.components.map((c) => <ComponentRow key={c.component.id} summary={c} />)}</div>
            </Section>
          )}
          {results.systems.length > 0 && (
            <Section title={`Sistemas (${results.systems.length})`}>
              <div className="list">{results.systems.map((s) => <Row key={s.id} to={`/sistemas/${s.id}`} title={s.name} subtitle={s.category || undefined} />)}</div>
            </Section>
          )}
          {results.locations.length > 0 && (
            <Section title={`Ubicaciones (${results.locations.length})`}>
              <div className="list">{results.locations.map((l) => <Row key={l.id} to={`/ubicaciones/${l.id}`} title={l.name} subtitle={l.description || undefined} />)}</div>
            </Section>
          )}
        </>
      ) : null}
    </Page>
  );
}
