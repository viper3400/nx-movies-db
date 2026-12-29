import { SignInFirstComponent } from "../../components/sign-in-first";
import { getAllowedSession } from "../services/actions/getAllowedSession";
import { getManagedUsers } from "../services/actions/userManagement";
import { UserManagementPanel } from "./user-management-panel";

export default async function UsersPage() {
  const session = await getAllowedSession();
  if (!session) {
    return (
      <div className="px-4">
        <SignInFirstComponent />
      </div>
    );
  }

  if (session.permissions !== 15) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-8">
        <h1 className="text-2xl font-semibold">User management</h1>
        <p className="mt-2 text-sm text-muted">You do not have permission to manage users.</p>
      </main>
    );
  }

  const result = await getManagedUsers();
  if (!result.ok) {
    return <p className="px-4 py-8" role="alert">{result.error}</p>;
  }

  return <UserManagementPanel users={result.data} currentUserId={session.ownerId} />;
}
