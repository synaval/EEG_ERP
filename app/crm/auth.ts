import { getChatGPTUser } from "../chatgpt-auth";

const ALLOWED = new Set(["nordikperform@gmail.com", "exploit.engin@gmail.com"]);

export async function getCrmUser() {
  const user = await getChatGPTUser();
  if (!user || !ALLOWED.has(user.email.toLowerCase())) return null;
  return user;
}
