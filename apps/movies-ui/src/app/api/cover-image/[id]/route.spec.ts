/** @jest-environment node */

import fs from "fs";
import path from "path";
import { Readable } from "stream";
import { getAllowedSession } from "../../../services/actions/getAllowedSession";
import { GET } from "./route";

jest.mock("../../../services/actions/getAllowedSession", () => ({
  getAllowedSession: jest.fn(),
}));

const getAllowedSessionMock = jest.mocked(getAllowedSession);
const accessMock = jest.spyOn(fs.promises, "access");
const createReadStreamMock = jest.spyOn(fs, "createReadStream");

describe("cover image route", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getAllowedSessionMock.mockResolvedValue({
      userName: "Tester",
      eMail: "tester@example.com",
      ownerId: 1,
      avatarUrl: "",
      permissions: 20,
    });
    createReadStreamMock.mockImplementation(
      () => Readable.from([Buffer.from("image bytes")]) as unknown as fs.ReadStream
    );
  });

  afterAll(() => {
    accessMock.mockRestore();
    createReadStreamMock.mockRestore();
  });

  it("serves the requested cover when it exists", async () => {
    accessMock.mockResolvedValueOnce(undefined);

    const response = await GET(
      {} as never,
      { params: Promise.resolve({ id: "530" }) }
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("image/jpeg");
    expect(createReadStreamMock).toHaveBeenCalledWith(
      path.join(process.env.COVER_IMAGE_PATH || process.cwd(), "530.jpg")
    );
    await expect(response.text()).resolves.toBe("image bytes");
  });

  it("serves the bundled fallback when the requested cover is missing", async () => {
    accessMock.mockRejectedValueOnce(Object.assign(new Error("missing"), { code: "ENOENT" }));

    const response = await GET(
      {} as never,
      { params: Promise.resolve({ id: "530" }) }
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("image/jpeg");
    expect(createReadStreamMock).toHaveBeenCalledWith(
      path.join(process.cwd(), "public", "not_found.jpg")
    );
    await expect(response.text()).resolves.toBe("image bytes");
  });

  it("does not read an image when the session is unauthorized", async () => {
    getAllowedSessionMock.mockResolvedValueOnce(undefined);

    const response = await GET(
      {} as never,
      { params: Promise.resolve({ id: "530" }) }
    );

    expect(response.status).toBe(401);
    expect(accessMock).not.toHaveBeenCalled();
    expect(createReadStreamMock).not.toHaveBeenCalled();
  });
});
