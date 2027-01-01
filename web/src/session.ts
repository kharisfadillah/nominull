import { createContext, useContext } from 'react';
import { Locale, Member } from './types';

export interface Session {
  household: { name: string; inviteCode: string };
  me: { name: string; email: string; member: string; avatar: string | null };
  members: Member[];
  aiEnabled: boolean;
}

export const SessionContext = createContext<Session | null>(null);

export function useSession(): Session {
  const s = useContext(SessionContext);
  if (!s) throw new Error('useSession outside SessionContext');
  return s;
}

export const memberLabel = (m: Member, locale: Locale = 'EN') =>
  m.joint ? (locale === 'ID' ? 'KAS BERSAMA' : 'JOINT HOUSEHOLD') : m.name;
