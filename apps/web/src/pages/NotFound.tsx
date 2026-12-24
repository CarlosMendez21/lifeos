import { Link } from 'react-router-dom';
import { Compass, Home } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center justify-center py-16 text-center animate-fade-in">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-primary/12 text-primary" style={{ backgroundColor: 'rgb(var(--c-primary) / 0.12)' }}>
        <Compass className="size-7" />
      </span>
      <p className="mt-4 text-5xl font-bold tracking-tight text-fg">404</p>
      <h1 className="mt-2 text-xl font-semibold text-fg">Esta página no existe</h1>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted">La dirección que has abierto no corresponde a ninguna sección de LifeOS. Puede que el enlace esté mal escrito o que el registro ya no exista.</p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <Button asChild>
          <Link to="/">
            <Home /> Ir al inicio
          </Link>
        </Button>
        <Button asChild variant="secondary">
          <Link to="/buscar">Buscar en LifeOS</Link>
        </Button>
      </div>
    </div>
  );
}
