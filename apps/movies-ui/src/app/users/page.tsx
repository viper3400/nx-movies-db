import { SignInFirstComponent } from "../../components/sign-in-first";
import { getAllowedSession } from "../services/actions/getAllowedSession";
import { getManagedUsers } from "../services/actions/userManagement";
import { UserManagementPanel } from "./user-management-panel";
import { UserManagementAccessDenied } from "./access-denied";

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
    return <UserManagementAccessDenied />;
  }

  const result = await getManagedUsers();
  if (!result.ok) {
    return <p className="px-4 py-8" role="alert">{result.error}</p>;
  }

  return <UserManagementPanel users={result.data} currentUserId={session.ownerId} />;
}
