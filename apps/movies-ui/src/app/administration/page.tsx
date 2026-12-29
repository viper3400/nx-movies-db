import { SignInFirstComponent } from "../../components/sign-in-first";
import { getAllowedSession } from "../services/actions/getAllowedSession";
import { getManagedUsers } from "../services/actions/userManagement";
import { getManagedGenres } from "../services/actions/genreManagement";
import { AdministrationLayout } from "./administration-layout";
import { UserManagementAccessDenied } from "./access-denied";

export default async function AdministrationPage() {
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

  const [usersResult, genresResult] = await Promise.all([getManagedUsers(), getManagedGenres()]);
  if (!usersResult.ok || !genresResult.ok) {
    return <p className="px-4 py-8" role="alert">
      {!usersResult.ok ? usersResult.error : !genresResult.ok ? genresResult.error : ""}
    </p>;
  }

  return (
    <AdministrationLayout
      users={usersResult.data}
      genres={genresResult.data}
      currentUserId={session.ownerId}
    />
  );
}
