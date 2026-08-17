import { requireChatGPTUser } from "../../chatgpt-auth";
import InviteAcceptance from "./InviteAcceptance";
import "../../crm/design-system.css";
import "./invite.css";

export const dynamic = "force-dynamic";

export default async function InvitationPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  await requireChatGPTUser(`/invite/${token}`);
  return <InviteAcceptance token={token} />;
}
