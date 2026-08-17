import { redirect } from "next/navigation";
import { requireChatGPTUser } from "../chatgpt-auth";
import { getCrmUser } from "./auth";
import EegErpApp from "./EegErpApp";
import "@fontsource-variable/plus-jakarta-sans";
import "./design-system.css";
import "./crm.css";
import "./crm-ops.css";
import "./erp.css";
import "./ergonomics.css";

export const dynamic = "force-dynamic";

export default async function CrmPage() {
  await requireChatGPTUser("/crm");
  const user = await getCrmUser();
  if (!user) redirect("/");
  return <EegErpApp userName={user.displayName} />;
}
