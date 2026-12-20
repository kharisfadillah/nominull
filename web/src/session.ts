import { createContext, useContext } from 'react';
import { Member } from './types';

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

export const memberLabel = (m: Member) => (m.joint ? 'JOINT HOUSEHOLD' : m.name);
