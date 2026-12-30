import type { ReactNode } from 'react';

interface PanelProps {
  title: string;
  icon: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
}

export default function Panel({ title, icon, aside, children }: PanelProps) {
  return (
    <section className="card">
      <div className="panel-head">
        <h2 className="cap">
          {icon}
          {title}
        </h2>
        {aside}
      </div>
      <div className="panel-body">{children}</div>
    </section>
  );
}
