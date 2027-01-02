import {
  getPlexIndexRefreshMinutes,
  getUserByEmail,
  savePlexIndexRefreshMinutes,
  USER_PERMISSION,
} from "@nx-movies-db/movies-prisma-lib";
import { isPlexIndexRefreshMinutes, MAX_PLEX_INDEX_REFRESH_MINUTES } from "@nx-movies-db/shared-types";
import { GraphQLError } from "graphql";
import { builder } from "../builder";

type JwtContext = { jwt?: { payload?: { email?: unknown } } };

// The signed API client also reads this during Plex warmup, without a user session.
builder.queryField("plexIndexRefreshMinutes", (t) =>
  t.int({ nullable: false, resolve: () => getPlexIndexRefreshMinutes() }),
);

builder.mutationField("setPlexIndexRefreshMinutes", (t) =>
  t.int({
    nullable: false,
    args: { minutes: t.arg.int({ required: true }) },
    resolve: async (_parent, { minutes }, context: JwtContext) => {
      const email = context.jwt?.payload?.email;
      const user = typeof email === "string" && email ? await getUserByEmail(email) : null;
      if (user?.permissions !== USER_PERMISSION.ADMIN) {
        throw new GraphQLError("Administrator access is required.", { extensions: { code: "FORBIDDEN" } });
      }
      if (!isPlexIndexRefreshMinutes(minutes)) {
        throw new GraphQLError(`Enter a whole number from 1 to ${MAX_PLEX_INDEX_REFRESH_MINUTES}.`, {
          extensions: { code: "BAD_USER_INPUT" },
        });
      }
      return savePlexIndexRefreshMinutes(minutes);
    },
  }),
);
