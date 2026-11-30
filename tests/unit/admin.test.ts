import { beforeEach, expect, test, vi } from "vitest";

// requireAdmin and setUserActive with the DB and session mocked.
const mocks = vi.hoisted(() => ({
  user: {
    id: "11111111-1111-4111-8111-111111111111",
    role: "member" as "admin" | "member",
  },
  set: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/lib/auth", () => ({ getCurrentUser: async () => mocks.user }));
vi.mock("@/db", () => ({
  db: {
    update: () => ({
      set: (values: unknown) => {
        mocks.set(values);
        return { where: async () => {} };
      },
    }),
    query: { projects: {}, memberships: {} },
  },
}));

const { requireAdmin } = await import("@/server/access");
const { setUserActive } = await import("@/server/users/actions");
const OTHER = "22222222-2222-4222-8222-222222222222";

beforeEach(() => {
  mocks.user.role = "member";
  mocks.set.mockClear();
});

test("a Member gets Not found on admin pages", async () => {
  await expect(requireAdmin()).rejects.toThrow("NOT_FOUND");
});

test("an Admin gets through", async () => {
  mocks.user.role = "admin";
  await expect(requireAdmin()).resolves.toMatchObject({ role: "admin" });
});

test("a Member can't deactivate anyone", async () => {
  await expect(setUserActive(OTHER, false)).rejects.toThrow("NOT_FOUND");
  expect(mocks.set).not.toHaveBeenCalled();
});

test("an Admin can deactivate and reactivate someone else", async () => {
  mocks.user.role = "admin";
  await setUserActive(OTHER, false);
  expect(mocks.set).toHaveBeenLastCalledWith({
    deactivatedAt: expect.any(Date),
  });
  await setUserActive(OTHER, true);
  expect(mocks.set).toHaveBeenLastCalledWith({ deactivatedAt: null });
});

test("an Admin can't deactivate themselves, and a bad id is ignored", async () => {
  mocks.user.role = "admin";
  await setUserActive(mocks.user.id, false);
  await setUserActive("not-a-uuid", false);
  expect(mocks.set).not.toHaveBeenCalled();
});
