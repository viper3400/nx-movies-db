import { getUserSearchPreferences, saveUserSearchPreferences } from "@nx-movies-db/movies-prisma-lib";
import { builder } from "../builder";

builder.queryField("userSearchPreferences", (t) =>
  t.string({
    args: { userName: t.arg.string({ required: true }) },
    resolve: async (_parent, args) => (await getUserSearchPreferences(args.userName)) ?? null,
  }),
);

builder.mutationField("saveUserSearchPreferences", (t) =>
  t.string({
    args: {
      userName: t.arg.string({ required: true }),
      filters: t.arg.string({ required: true }),
    },
    resolve: (_parent, args) => saveUserSearchPreferences(args.userName, args.filters),
  }),
);
