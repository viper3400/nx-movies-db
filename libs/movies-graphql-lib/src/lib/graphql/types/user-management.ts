import {
  addAllowedUser,
  getUserByEmail,
  getUsersForManagement,
  setUserPermission,
  USER_PERMISSION,
} from "@nx-movies-db/movies-prisma-lib";
import type { ManagedUserPermission } from "@nx-movies-db/movies-prisma-lib";
import { GraphQLError } from "graphql";
import { builder } from "../builder";
import { ManagedUser } from "../objects";

type JwtContext = {
  jwt?: {
    payload?: {
      email?: unknown;
    };
  };
};

async function requireAdmin(context: JwtContext) {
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
  return user;
}

builder.queryField("usersForManagement", (t) =>
  t.field({
    type: [ManagedUser],
    resolve: async (_parent, _args, context: JwtContext) => {
      await requireAdmin(context);
      return getUsersForManagement();
    },
  }),
);

builder.mutationField("addAllowedUser", (t) =>
  t.field({
    type: ManagedUser,
    args: {
      name: t.arg.string({ required: true }),
      email: t.arg.string({ required: true }),
    },
    resolve: async (_parent, args, context: JwtContext) => {
      const actor = await requireAdmin(context);
      if (args.email.trim().toLowerCase() === actor.email?.trim().toLowerCase()) {
        throw new GraphQLError("Admins cannot remove their own admin permissions.", {
          extensions: { code: "FORBIDDEN" },
        });
      }
      try {
        return await addAllowedUser(args.name, args.email);
      } catch (error) {
        throw new GraphQLError(error instanceof Error ? error.message : "Could not add user.", {
          extensions: { code: "BAD_USER_INPUT" },
        });
      }
    },
  }),
);

builder.mutationField("setUserPermission", (t) =>
  t.field({
    type: ManagedUser,
    args: {
      id: t.arg.int({ required: true }),
      permissions: t.arg.int({ required: true }),
    },
    resolve: async (_parent, args, context: JwtContext) => {
      const actor = await requireAdmin(context);
      const allowedPermissions: ManagedUserPermission[] = [
        USER_PERMISSION.DELETED,
        USER_PERMISSION.ADMIN,
        USER_PERMISSION.USER,
      ];
      if (!allowedPermissions.includes(args.permissions as ManagedUserPermission)) {
        throw new GraphQLError("Permission must be 0, 15, or 20.", {
          extensions: { code: "BAD_USER_INPUT" },
        });
      }
      if (actor.id === args.id && args.permissions !== USER_PERMISSION.ADMIN) {
        throw new GraphQLError("Admins cannot remove their own admin permissions.", {
          extensions: { code: "FORBIDDEN" },
        });
      }
      return setUserPermission(args.id, args.permissions as ManagedUserPermission);
    },
  }),
);
