// app_settings: values Kim edits on the admin Settings screen. The return address
// printed on harassment letters lives here (ARCHITECTURE.md §18.4), never in the
// public repo. Reads go straight to the DB (rare, cheap); no cache to go stale.
import { queryOne, exec, asJson, type RowDataPacket } from "@noticefox/db";
import { returnAddressSchema, type ReturnAddress } from "@noticefox/shared";

export const SETTING = { returnAddress: "return_address" } as const;

export async function getReturnAddress(): Promise<ReturnAddress | null> {
  const r = await queryOne<RowDataPacket & { value_json: unknown }>("SELECT value_json FROM app_settings WHERE setting_key = ?", [SETTING.returnAddress]);
  if (!r) return null;
  const parsed = returnAddressSchema.safeParse(asJson(r.value_json as string | object));
  return parsed.success ? parsed.data : null;
}

export async function setReturnAddress(value: ReturnAddress, adminId: number): Promise<ReturnAddress | null> {
  const before = await getReturnAddress();
  await exec(
    `INSERT INTO app_settings (setting_key, value_json, updated_by_admin_id) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE value_json = VALUES(value_json), updated_by_admin_id = VALUES(updated_by_admin_id)`,
    [SETTING.returnAddress, JSON.stringify(value), adminId]);
  return before;
}
