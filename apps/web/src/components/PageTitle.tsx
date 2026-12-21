import { useT } from '../i18n/LanguageProvider';
import { usePanel } from '../panel/mode';

export function PageTitle({ children }: { children: string }) {
  const t = useT();
  const panel = usePanel();
  return <title>{`${children} · ${panel ? t.panel.title : t.common.appName}`}</title>;
}
