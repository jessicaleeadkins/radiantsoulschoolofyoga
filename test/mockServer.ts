// Shared mocks for server-action tests: a fake Supabase client and no-op cache revalidation.
import { vi } from "vitest";
import { fakeSupabase } from "@/test/fakeSupabase";

export type Fake = ReturnType<typeof fakeSupabase>;
export const holder: { current: Fake | null } = { current: null };

export function useFake(opts: Parameters<typeof fakeSupabase>[0]): Fake {
  holder.current = fakeSupabase(opts);
  return holder.current;
}

export const serverMock = () => ({ createServerClient: async () => holder.current!.client });
export const cacheMock = () => ({ revalidatePath: vi.fn() });
