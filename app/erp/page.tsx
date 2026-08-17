import { redirect } from "next/navigation";
import { requireChatGPTUser } from "../chatgpt-auth";
import EegErpApp from "../crm/EegErpApp";
import { getCrmUser } from "../crm/auth";
import "@fontsource-variable/plus-jakarta-sans";
import "../crm/design-system.css";
import "../crm/crm.css";
import "../crm/crm-ops.css";
import "../crm/erp.css";
import "../crm/ergonomics.css";

export const dynamic = "force-dynamic";

export default async function ErpPage() {
  await requireChatGPTUser("/erp");
  const user = await getCrmUser();
  if (!user) redirect("/");
  return <EegErpApp userName={user.displayName} />;
}
