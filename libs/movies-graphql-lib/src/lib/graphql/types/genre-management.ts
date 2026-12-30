import {
  createGenre,
  assignProviderGenre,
  deleteUnusedGenre,
  getProviderGenreMappings,
  getGenresForManagement,
  getUserByEmail,
  removeProviderGenreMapping,
  renameGenre,
  USER_PERMISSION,
} from "@nx-movies-db/movies-prisma-lib";
import { GraphQLError } from "graphql";
import { builder } from "../builder";

type JwtContext = { jwt?: { payload?: { email?: unknown } } };

const ProviderGenreMapping = builder.objectRef<{
  id: number; provider: string; scope: string; providerKey: string; label: string; genreId: number;
}>("ProviderGenreMapping").implement({
  fields: (t) => ({
    id: t.exposeInt("id"), provider: t.exposeString("provider"), scope: t.exposeString("scope"),
    providerKey: t.exposeString("providerKey"), label: t.exposeString("label"), genreId: t.exposeInt("genreId"),
  }),
});

const ManagedGenre = builder.objectRef<{
  id: number;
  name: string;
  movieCount: number;
}>("ManagedGenre").implement({
  fields: (t) => ({
    id: t.exposeInt("id"),
    name: t.exposeString("name"),
    movieCount: t.exposeInt("movieCount"),
  }),
});

async function requireGenreAdmin(context: JwtContext) {
  const email = context.jwt?.payload?.email;
  if (typeof email !== "string" || !email) {
    throw new GraphQLError("Administrator access is required.", {
      extensions: { code: "FORBIDDEN" },
    });
  }
  const user = await getUserByEmail(email);
  if (!user || user.permissions !== USER_PERMISSION.ADMIN) {
    throw new GraphQLError("Administrator access is required.", {
      extensions: { code: "FORBIDDEN" },
    });
  }
}

function asBadInput(error: unknown) {
  return new GraphQLError(error instanceof Error ? error.message : "Could not manage genre.", {
    extensions: { code: "BAD_USER_INPUT" },
  });
}

builder.queryField("genresForManagement", (t) =>
  t.field({
    type: [ManagedGenre],
    resolve: async (_parent, _args, context: JwtContext) => {
      await requireGenreAdmin(context);
      return getGenresForManagement();
    },
  }),
);

builder.queryField("providerGenreMappings", (t) =>
  t.field({
    type: [ProviderGenreMapping],
    args: { provider: t.arg.string({ required: false, defaultValue: "tmdb" }) },
    resolve: async (_parent, args, context: JwtContext) => {
      if (typeof context.jwt?.payload?.email !== "string" || !context.jwt.payload.email) {
        throw new GraphQLError("Authentication is required.", {
          extensions: { code: "UNAUTHENTICATED" },
        });
      }
      return getProviderGenreMappings(args.provider ?? "tmdb");
    },
  }),
);

builder.mutationField("assignProviderGenre", (t) =>
  t.field({
    type: ProviderGenreMapping,
    args: {
      provider: t.arg.string({ required: true }), scope: t.arg.string({ required: true }),
      providerKey: t.arg.string({ required: true }), label: t.arg.string({ required: true }),
      genreId: t.arg.int({ required: true }),
    },
    resolve: async (_parent, args, context: JwtContext) => {
      await requireGenreAdmin(context);
      try {
        return await assignProviderGenre(args.provider, args.scope, args.providerKey, args.label, args.genreId);
      } catch (error) { throw asBadInput(error); }
    },
  }),
);

builder.mutationField("removeProviderGenreMapping", (t) =>
  t.field({
    type: "Int",
    args: { id: t.arg.int({ required: true }) },
    resolve: async (_parent, args, context: JwtContext) => {
      await requireGenreAdmin(context);
      try { return await removeProviderGenreMapping(args.id); } catch (error) { throw asBadInput(error); }
    },
  }),
);

builder.mutationField("createGenre", (t) =>
  t.field({
    type: ManagedGenre,
    args: { name: t.arg.string({ required: true }) },
    resolve: async (_parent, args, context: JwtContext) => {
      await requireGenreAdmin(context);
      try {
        return await createGenre(args.name);
      } catch (error) {
        throw asBadInput(error);
      }
    },
  }),
);

builder.mutationField("renameGenre", (t) =>
  t.field({
    type: ManagedGenre,
    args: { id: t.arg.int({ required: true }), name: t.arg.string({ required: true }) },
    resolve: async (_parent, args, context: JwtContext) => {
      await requireGenreAdmin(context);
      try {
        return await renameGenre(args.id, args.name);
      } catch (error) {
        throw asBadInput(error);
      }
    },
  }),
);

builder.mutationField("deleteUnusedGenre", (t) =>
  t.field({
    type: "Int",
    args: { id: t.arg.int({ required: true }) },
    resolve: async (_parent, args, context: JwtContext) => {
      await requireGenreAdmin(context);
      try {
        return await deleteUnusedGenre(args.id);
      } catch (error) {
        throw asBadInput(error);
      }
    },
  }),
);
