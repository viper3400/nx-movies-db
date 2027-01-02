jest.mock("@nx-movies-db/movies-prisma-lib", () => ({
  getPlexIndexRefreshMinutes: jest.fn(),
  getUserByEmail: jest.fn(),
  savePlexIndexRefreshMinutes: jest.fn(),
  USER_PERMISSION: { ADMIN: 15 },
}));

import { getPlexIndexRefreshMinutes, getUserByEmail, savePlexIndexRefreshMinutes } from "@nx-movies-db/movies-prisma-lib";
import { graphql } from "graphql";
import { schema } from "../schema";

const saveInterval = (minutes: number, email?: string) => graphql({
  schema,
  source: "mutation SetInterval($minutes: Int!) { setPlexIndexRefreshMinutes(minutes: $minutes) }",
  variableValues: { minutes },
  contextValue: { jwt: { payload: { email } } },
});

afterEach(() => jest.resetAllMocks());

it("allows the Plex server to read the interval without a user identity", async () => {
  jest.mocked(getPlexIndexRefreshMinutes).mockResolvedValue(12);
  const result = await graphql({ schema, source: "{ plexIndexRefreshMinutes }", contextValue: {} });
  expect(result.data).toEqual({ plexIndexRefreshMinutes: 12 });
});

it("rejects writes from a regular user and from the sessionless Plex server", async () => {
  jest.mocked(getUserByEmail).mockResolvedValue({ permissions: 20 } as never);
  for (const email of ["viewer@example.com", undefined]) {
    const result = await saveInterval(12, email);
    expect(result.errors?.[0]?.extensions.code).toBe("FORBIDDEN");
  }
  expect(savePlexIndexRefreshMinutes).not.toHaveBeenCalled();
});

it("validates the interval before saving an administrator's change", async () => {
  jest.mocked(getUserByEmail).mockResolvedValue({ permissions: 15 } as never);
  jest.mocked(savePlexIndexRefreshMinutes).mockResolvedValue(12);
  for (const invalid of [0, 1441, 2.5]) {
    const result = await saveInterval(invalid, "admin@example.com");
    expect(result.errors).toHaveLength(1);
  }
  expect(savePlexIndexRefreshMinutes).not.toHaveBeenCalled();
  const result = await saveInterval(12, "admin@example.com");
  expect(result.data).toEqual({ setPlexIndexRefreshMinutes: 12 });
  expect(savePlexIndexRefreshMinutes).toHaveBeenCalledWith(12);
});
