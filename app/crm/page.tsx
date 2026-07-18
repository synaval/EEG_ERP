import { redirect } from "next/navigation";
import { requireChatGPTUser } from "../chatgpt-auth";
import { getCrmUser } from "./auth";
import EegErpApp from "./EegErpApp";
import "./crm.css";
import "./crm-ops.css";
import "./erp.css";

export const dynamic = "force-dynamic";

export default async function CrmPage() {
  await requireChatGPTUser("/crm");
  const user = await getCrmUser();
  if (!user) redirect("/");
  return <EegErpApp userName={user.displayName} />;
}
