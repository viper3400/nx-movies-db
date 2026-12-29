import { builder } from "../builder";

export const ManagedUser = builder.simpleObject("ManagedUser", {
  fields: (t) => ({
    id: t.int(),
    name: t.string(),
    email: t.string({ nullable: true }),
    permissions: t.int({ nullable: true }),
  }),
});
