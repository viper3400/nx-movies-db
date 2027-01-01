import { builder } from "../builder";
import { getVideoSuggestions, getVideos } from "@nx-movies-db/movies-prisma-lib";
import type { VideoQueryArgs } from "@nx-movies-db/movies-prisma-lib";
import { DeleteMode, TvSeriesMode, VideoSuggestion, Videos } from "../objects";

builder.queryType({
  fields: (t) => ({
    videos: t.field({
      type: Videos,
      args: {
        ids: t.arg.stringList({
          description: "Filter videos by ids",
        }),
        excludedIds: t.arg.stringList({
          description: "Exclude videos by ids",
        }),
        title: t.arg.string({
          description: "Filter videos by title",
        }),
        diskid: t.arg.string({
          description: "Filter videos by disk ID",
        }),
        genreIds: t.arg.intList({
          description: "Filter videos by local genre IDs (matches any selected ID)",
        }),
        mediaType: t.arg.stringList({
          description: "Filter videos by media type",
        }),
        ownerid: t.arg.string({
          description: "Filter videos by owner ID",
        }),
        queryPlot: t.arg.boolean({
          description: "Include plot in the result",
        }),
        queryUserSettings: t.arg.boolean({
          description: "Include user movie settings in the result",
        }),
        randomOrder: t.arg.boolean({
          description: "return result in random order"
        }),
        userName: t.arg.string({
          description: "user name to filter user movie settings"
        }),
        filterFavorites: t.arg.boolean({
          description: "Filter only for user favorites. Requires user name."
        }),
        filterFlagged: t.arg.boolean({
          description: "Filter only for user favorites. Requires user name."
        }),
        deleteMode: t.arg({
          type: DeleteMode,
          description: "Filter videos based on delete mode",
        }),
        tvSeriesMode: t.arg({
          type: TvSeriesMode,
          description: "Filter videos based on there istv flag"
        }),
        skip: t.arg.int({
          description: "Elements to skip"
        }),
        take: t.arg.int({
          description: "Elements to take"
        })
      },
      resolve: async (parent, args, context) => {
        const query = ""; // You can define your query logic here if needed
        const videosData = await getVideos(args as VideoQueryArgs, query);
        // Map the Prisma results to the GraphQL Video type
        const videos = videosData.videos.map(video => ({
          id: video.id,
          imdbID: video.imdbID,
          title: video.title,
          subtitle: video.subtitle,
          diskid: video.diskid,
          filename: video.filename,
          ownerid: video.owner_id, // Make sure to match the field name
          istv: video.istv == 1 ? true : false,
          runtime: video.runtime,
          rating: video.rating,
          plot: args.queryPlot ? video.plot : undefined, // Include plot based on the argument,
          favoriteOf: args.queryUserSettings ? video.userMovieSettings?.filter(s => s.is_favorite).map(s => s.asp_username) : undefined,
          watchAgain: args.queryUserSettings ? video.userMovieSettings?.filter(s => s.watchagain).map(s => s.asp_username) : undefined,
          genres: video.videodb_videogenre?.map(vg => vg.genre.name),
          mediaType: video.videodb_mediatypes?.name,
        }));

        return {
          videos: videos,
          requestMeta: { totalCount: videosData.totalCount },
        };
      }
    }),
    videoSuggestions: t.field({
      type: [VideoSuggestion],
      args: {
        query: t.arg.string({ required: true }),
        genreIds: t.arg.intList(),
        mediaType: t.arg.stringList(),
        userName: t.arg.string(),
        filterFavorites: t.arg.boolean(),
        filterFlagged: t.arg.boolean(),
        deleteMode: t.arg({ type: DeleteMode }),
        tvSeriesMode: t.arg({ type: TvSeriesMode }),
      },
      resolve: async (_parent, args) => {
        const suggestions = await getVideoSuggestions(args as VideoQueryArgs, args.query);
        return suggestions.map((suggestion) => ({
          ...suggestion,
          istv: suggestion.istv === 1,
        }));
      },
    }),
  })
});
