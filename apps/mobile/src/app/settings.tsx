import { useSession } from '../auth/client.ts';
import { SettingsScreen } from '../features/settings/SettingsScreen.tsx';

export default function SettingsRoute() {
  const user = useSession().data?.user;
  return (
    <SettingsScreen key={user?.id} name={user?.name} email={user?.email} />
  );
}
