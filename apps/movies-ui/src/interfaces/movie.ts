// Define the interface for a single movie
export interface Movie {
  id: string;
  imdbID?: string | null;
  title: string;
  subtitle: string;
  diskid?: string; // Optional
  filename?: string | null;
  mediaType: string;
  genres: string[];
  ownerid: number;
  istv: boolean;
  plot: string;
}
