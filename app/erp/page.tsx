import { redirect } from "next/navigation";
import { requireChatGPTUser } from "../chatgpt-auth";
import EegErpApp from "../crm/EegErpApp";
import { getCrmUser } from "../crm/auth";
import "../crm/crm.css";
import "../crm/crm-ops.css";
import "../crm/erp.css";

export const dynamic = "force-dynamic";

export default async function ErpPage() {
  await requireChatGPTUser("/erp");
  const user = await getCrmUser();
  if (!user) redirect("/");
  return <EegErpApp userName={user.displayName} />;
}
