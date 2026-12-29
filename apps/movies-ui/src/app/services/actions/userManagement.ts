"use server";

import { signApiToken } from "../../../lib/graphql-auth";
import { getAllowedSession } from "./getAllowedSession";

export interface ManagedUser {
  id: number;
  name: string;
  email: string | null;
  permissions: number | null;
  ownerCount: number;
  favouriteCount: number;
  watchAgainCount: number;
  seenCount: number;
}

type GraphqlResponse<T> = {
  data?: T;
  errors?: Array<{ message?: string }>;
};

type ActionResult<T> = { ok: true; data: T } | { ok: false; error: string };

const USERS_QUERY = `
  query UsersForManagement {
    usersForManagement {
      id
      name
      email
      permissions
      ownerCount
      favouriteCount
      watchAgainCount
      seenCount
    }
  }
`;

const ADD_USER_MUTATION = `
  mutation AddAllowedUser($name: String!, $email: String!) {
    addAllowedUser(name: $name, email: $email) {
      id
      name
      email
      permissions
      ownerCount
      favouriteCount
      watchAgainCount
      seenCount
    }
  }
`;

const SET_PERMISSION_MUTATION = `
  mutation SetUserPermission($id: Int!, $permissions: Int!) {
    setUserPermission(id: $id, permissions: $permissions) {
      id
      name
      email
      permissions
      ownerCount
      favouriteCount
      watchAgainCount
      seenCount
    }
  }
`;

async function adminGraphqlRequest<T>(
  query: string,
  variables?: Record<string, string | number>,
): Promise<ActionResult<T>> {
  const session = await getAllowedSession();
  if (!session?.eMail || session.permissions !== 15) {
    return { ok: false, error: "Administrator access is required." };
  }

  const token = await signApiToken({
    sub: session.ownerId.toString(),
    email: session.eMail,
    name: session.userName,
    expiresIn: "1m",
  });
  const response = await fetch(process.env.GRAPHQL_URL!, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ query, variables }),
    cache: "no-store",
  });

  if (!response.ok) return { ok: false, error: "Could not contact the user service." };
  const result = (await response.json()) as GraphqlResponse<T>;
  const error = result.errors?.[0]?.message;
  if (error) return { ok: false, error };
  if (!result.data) return { ok: false, error: "The user service returned no data." };
  return { ok: true, data: result.data };
}

export async function getManagedUsers(): Promise<ActionResult<ManagedUser[]>> {
  const result = await adminGraphqlRequest<{ usersForManagement: ManagedUser[] }>(USERS_QUERY);
  return result.ok ? { ok: true, data: result.data.usersForManagement } : result;
}

export async function isCurrentUserAdmin(): Promise<boolean> {
  const session = await getAllowedSession();
  return session?.permissions === 15;
}

export async function createAllowedUser(
  name: string,
  email: string,
): Promise<ActionResult<ManagedUser>> {
  const result = await adminGraphqlRequest<{ addAllowedUser: ManagedUser }>(ADD_USER_MUTATION, {
    name,
    email,
  });
  return result.ok ? { ok: true, data: result.data.addAllowedUser } : result;
}

export async function changeUserPermission(
  id: number,
  permissions: 0 | 15 | 20,
): Promise<ActionResult<ManagedUser>> {
  const result = await adminGraphqlRequest<{ setUserPermission: ManagedUser }>(
    SET_PERMISSION_MUTATION,
    { id, permissions },
  );
  return result.ok ? { ok: true, data: result.data.setUserPermission } : result;
}
