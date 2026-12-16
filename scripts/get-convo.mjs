import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

async function run() {
  const rohit = await prisma.user.findUnique({ where: { username: "rohit_aec" } });
  if (!rohit) return;

  const connectedConvo = await prisma.conversation.findFirst({
    where: {
      OR: [{ userAId: rohit.id }, { userBId: rohit.id }],
    },
    include: {
      messages: { take: 3 },
    },
  });

  const anonConvo = await prisma.anonymousConversation.findFirst({
    where: {
      OR: [{ senderId: rohit.id }, { recipientId: rohit.id }],
    },
    include: {
      messages: { take: 3 },
    },
  });

  console.log("CONNECTED_CONVO_ID:", connectedConvo?.id);
  console.log("ANON_CONVO_ID:", anonConvo?.id);
}

run().catch(console.error);
