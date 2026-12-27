"use server";

import { gql, type TypedDocumentNode } from "@apollo/client";
import { getClient } from "../../../lib/apollocient";

type PreferencesResult = { userSearchPreferences: string | null };
type PreferencesVariables = { userName: string };
type SaveResult = { saveUserSearchPreferences: string };
type SaveVariables = { userName: string; filters: string };

const getPreferencesQuery: TypedDocumentNode<PreferencesResult, PreferencesVariables> = gql`
  query UserSearchPreferences($userName: String!) {
    userSearchPreferences(userName: $userName)
  }
`;

const savePreferencesMutation: TypedDocumentNode<SaveResult, SaveVariables> = gql`
  mutation SaveUserSearchPreferences($userName: String!, $filters: String!) {
    saveUserSearchPreferences(userName: $userName, filters: $filters)
  }
`;

export async function getUserSearchPreferences(userName: string): Promise<string | undefined> {
  const { data } = await getClient().query({
    query: getPreferencesQuery,
    variables: { userName },
    fetchPolicy: "no-cache",
  });
  return data?.userSearchPreferences ?? undefined;
}

export async function saveUserSearchPreferences(userName: string, filters: string): Promise<void> {
  await getClient().mutate({
    mutation: savePreferencesMutation,
    variables: { userName, filters },
  });
}
