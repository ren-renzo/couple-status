import { AuthScreen } from '@/features/authentication/auth-screen';
import { useAuth } from '@/features/authentication/session-provider';
import { SessionScreen } from '@/features/authentication/session-screen';

export default function LoginRoute() {
  const { session } = useAuth();
  return session.status === 'signed-out' ? <AuthScreen /> : <SessionScreen />;
}
