import type { AppRole } from "@/lib/access";
import { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface User {
    username?: string;
    role?: AppRole;
    active?: boolean;
    donorId?: string | null;
  }

  interface Session {
    user: {
      id: string;
      username?: string;
      role?: AppRole;
      active?: boolean;
      donorId?: string | null;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    username?: string;
    role?: AppRole;
    active?: boolean;
    donorId?: string | null;
  }
}
