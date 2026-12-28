import { MovieComponent } from "../components/movies";
import { getAllowedSession } from "./services/actions/getAllowedSession";
import { SignInFirstComponent } from "../components/sign-in-first";


const getContentBasedOnSession = async () => {
  const session = await getAllowedSession();
  if (session) {
    return (
      <div className="app-main-viewport px-2">
        <MovieComponent
          session={session}
          plexConfigured={Boolean(process.env.PLEX_URL?.trim() && process.env.PLEX_TOKEN?.trim())}
        />
      </div>
    );
  } else {
    return (<SignInFirstComponent />);
  }
};

export default async function Home() {
  const content = await getContentBasedOnSession();
  return (
    <div className="min-h-0">
      {content}
    </div>
  );
}
