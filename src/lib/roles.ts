import type { UserRole } from "@prisma/client";

export const ROLE_LABELS: Record<UserRole, string> = {
  admin_rw: "Admin RW",
  ketua_rt: "Ketua RT 27",
  sekretaris: "Sekretaris RT",
  bendahara: "Bendahara RT",
  warga: "Warga RT 27",
};

export interface SessionUser {
  id: number;
  fullName: string;
  phone: string;
  role: UserRole;
  elderlyMode: boolean;
  residentId: number | null;
  houseId: number | null;
  houseAddress: string | null;
}
