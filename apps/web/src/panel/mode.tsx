import { createContext, useContext, type ReactNode } from 'react';
import { homePathFor, panelHomePathFor } from '../auth/home-path';
import type { Role } from '../auth/types';

const PanelContext = createContext(false);
const ShellContext = createContext(false);

export function PanelMode({ children }: { children: ReactNode }) {
  return <PanelContext.Provider value={true}>{children}</PanelContext.Provider>;
}

export function InShell({ children }: { children: ReactNode }) {
  return <ShellContext.Provider value={true}>{children}</ShellContext.Provider>;
}

export function usePanel(): boolean {
  return useContext(PanelContext);
}

export function useInShell(): boolean {
  return useContext(ShellContext);
}

export function useHomePath(): (role: Role) => string {
  return useContext(PanelContext) ? panelHomePathFor : homePathFor;
}
