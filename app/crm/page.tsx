import { redirect } from "next/navigation";
import { requireChatGPTUser } from "../chatgpt-auth";
import { getCrmUser } from "./auth";
import CrmApp from "./CrmApp";
import "./crm.css";
import "./crm-ops.css";

export const dynamic = "force-dynamic";

export default async function CrmPage() {
  await requireChatGPTUser("/crm");
  const user = await getCrmUser();
  if (!user) redirect("/");
  return <CrmApp userName={user.displayName} />;
}
