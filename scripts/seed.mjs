import { PrismaClient } from "@prisma/client";
import crypto from "crypto";

const prisma = new PrismaClient();

function hashPassword(password) {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString("hex");
    crypto.scrypt(password, salt, 64, (err, derivedKey) => {
      if (err) reject(err);
      resolve(`${salt}:${derivedKey.toString("hex")}`);
    });
  });
}

function hashRecoveryKey(recoveryKey) {
  const normalized = recoveryKey.trim().toUpperCase().replace(/\s+/g, "");
  return crypto.createHash("sha256").update(normalized).digest("hex");
}

async function main() {
  console.log("🌱 Starting CAMPUSLOOP database seed...");

  // Clean existing data
  await prisma.anonymousMessage.deleteMany();
  await prisma.anonymousConversation.deleteMany();
  await prisma.anonymousBlock.deleteMany();
  await prisma.moderationAuditLog.deleteMany();
  await prisma.report.deleteMany();
  await prisma.message.deleteMany();
  await prisma.conversation.deleteMany();
  await prisma.connection.deleteMany();
  await prisma.connectionRequest.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.pollVote.deleteMany();
  await prisma.pollOption.deleteMany();
  await prisma.poll.deleteMany();
  await prisma.comment.deleteMany();
  await prisma.postReaction.deleteMany();
  await prisma.post.deleteMany();
  await prisma.secretLover.deleteMany();
  await prisma.vote.deleteMany();
  await prisma.session.deleteMany();
  await prisma.invitationCode.deleteMany();
  await prisma.userSettings.deleteMany();
  await prisma.userProfile.deleteMany();
  await prisma.user.deleteMany();

  console.log("Cleared old database records.");

  // Passwords
  const adminPasswordHash = await hashPassword("AdminSecurePassword2026!");
  const studentPasswordHash = await hashPassword("StudentPassword2026!");
  const defaultRecoveryHash = hashRecoveryKey("LOOP-DEMO-TEST-KEY1-2026");

  // Create Administrator
  const adminUser = await prisma.user.create({
    data: {
      username: "admin_aec",
      passwordHash: adminPasswordHash,
      recoveryKeyHash: defaultRecoveryHash,
      role: "ADMIN",
      status: "ACTIVE",
      collegeMembershipStatus: "VERIFIED_AEC",
      profile: {
        create: {
          displayName: "AEC Campus Moderator",
          bio: "Independent community steward for Asansol Engineering College students. Keeping CampusLoop safe and fun.",
          college: "Asansol Engineering College",
          department: "Computer Science & Engineering",
          academicYear: "Alumni",
          interests: JSON.stringify(["Community Care", "Campus Events", "Cybersecurity", "Student Affairs"]),
          skills: JSON.stringify(["Platform Safety", "Conflict Mediation", "Next.js"]),
          socialLinks: JSON.stringify({ github: "campusloop-aec" }),
          avatarUrl: "https://api.dicebear.com/7.x/bottts/svg?seed=AEC_Admin",
          isPublic: true,
        },
      },
      settings: {
        create: {
          allowSecretLovers: false,
          allowAnonymousMessages: false,
        },
      },
    },
  });

  console.log("Created Administrator: admin_aec");

  // Create Invitation Codes (kept for backwards-compatibility)
  const seedCodes = [
    { code: "AEC-TEST-2026", note: "Legacy test code" },
    { code: "AEC-CS-BATCH26", note: "CSE 3rd Year Section A" },
    { code: "AEC-ECE-FEST26", note: "ECE Dept Hackathon Invite" },
  ];

  for (const item of seedCodes) {
    await prisma.invitationCode.create({
      data: {
        code: item.code,
        note: item.note,
        createdById: adminUser.id,
      },
    });
  }

  // Fictional Student Roster
  const studentsData = [
    {
      username: "rohit_aec",
      displayName: "Rohit Sengupta",
      bio: "CSE 3rd Year. Full-stack dev, nocturnal coder, chai enthusiast at AEC back gate ☕",
      department: "Computer Science & Engineering",
      academicYear: "3rd Year",
      avatarUrl: "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=400&q=80",
      interests: ["Web Development", "AI Agents", "Valorant", "Late Night Chai", "Hackathons"],
      skills: ["Next.js", "TypeScript", "Python", "Tailwind CSS"],
      socials: { github: "rohit-sengupta", linkedin: "rohit-aec" },
    },
    {
      username: "ananya_das",
      displayName: "Ananya Das",
      bio: "ECE 3rd year. Designing hardware & embedded systems by day, indie guitarist by night 🎸",
      department: "Electronics & Communication Engineering",
      academicYear: "3rd Year",
      avatarUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80",
      interests: ["IoT", "Acoustic Guitar", "Robotics", "Anime", "Photography"],
      skills: ["Arduino", "Verilog", "MATLAB", "Circuit Design"],
      socials: { instagram: "ananya_notes", linkedin: "ananyadas-aec" },
    },
    {
      username: "arjun_mehta",
      displayName: "Arjun Mehta",
      bio: "IT 4th Year. Placed at top fintech! Here to help juniors with DSA & system design.",
      department: "Information Technology",
      academicYear: "4th Year",
      avatarUrl: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80",
      interests: ["Competitive Programming", "Fintech", "Mentorship", "Chess", "Gym"],
      skills: ["C++", "Java", "System Design", "PostgreSQL"],
      socials: { github: "arjun-codes", linkedin: "arjunmehta-it" },
    },
    {
      username: "sneha_roy",
      displayName: "Sneha Roy",
      bio: "CSE 2nd Year. UI/UX designer and design lead of Campus GDSC. Aesthetic obsession ✨",
      department: "Computer Science & Engineering",
      academicYear: "2nd Year",
      avatarUrl: "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=400&q=80",
      interests: ["UI/UX Design", "Figma", "Typography", "Badminton", "K-Dramas"],
      skills: ["Figma", "Design Systems", "Prototyping", "User Research"],
      socials: { instagram: "snehadraws", linkedin: "sneharoy-ux" },
    },
    {
      username: "priyanka_b",
      displayName: "Priyanka Banerjee",
      bio: "EE 3rd Year. High voltage energy, robotics club captain, debate society member ⚡",
      department: "Electrical Engineering",
      academicYear: "3rd Year",
      avatarUrl: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=400&q=80",
      interests: ["Renewable Energy", "RoboWars", "Debating", "Model UN", "Coffee"],
      skills: ["Power Systems", "PLC", "Public Speaking"],
      socials: { linkedin: "priyankabanerjee-ee" },
    },
    {
      username: "dev_sharma",
      displayName: "Devendra Sharma",
      bio: "Mechanical 3rd Year. CAD enthusiast, Formula Student AEC chassis builder 🏎️",
      department: "Mechanical Engineering",
      academicYear: "3rd Year",
      avatarUrl: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80",
      interests: ["Automotive Engineering", "SolidWorks", "F1", "Motorsports", "Cricket"],
      skills: ["SolidWorks", "ANSYS", "3D Printing", "Fabrication"],
      socials: { github: "dev-mech" },
    },
    {
      username: "ishita_k",
      displayName: "Ishita Kundu",
      bio: "AI & ML 2nd Year. Fine-tuning LLMs and training neural nets. AEC TechFest organizer 🤖",
      department: "AI & Machine Learning",
      academicYear: "2nd Year",
      avatarUrl: "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=400&q=80",
      interests: ["Machine Learning", "Generative AI", "Hackathons", "Podcasts", "Poetry"],
      skills: ["PyTorch", "Hugging Face", "FastAPI", "Pandas"],
      socials: { github: "ishitak-ml", twitter: "ishita_ai" },
    },
    {
      username: "sourav_pal",
      displayName: "Sourav Pal",
      bio: "Civil 4th Year. Bridge construction tech, site planning, college football team midfielder ⚽",
      department: "Civil Engineering",
      academicYear: "4th Year",
      avatarUrl: "https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&w=400&q=80",
      interests: ["Structural Engineering", "Football", "AutoCAD", "Campus Fest", "Rock Climbing"],
      skills: ["AutoCAD", "STAAD Pro", "Surveying"],
      socials: { instagram: "sourav_pal_civil" },
    },
  ];

  const createdUsers = [];

  for (const s of studentsData) {
    const user = await prisma.user.create({
      data: {
        username: s.username,
        passwordHash: studentPasswordHash,
        recoveryKeyHash: defaultRecoveryHash,
        role: "STUDENT",
        status: "ACTIVE",
        collegeMembershipStatus: "VERIFIED_AEC",
        profile: {
          create: {
            displayName: s.displayName,
            bio: s.bio,
            college: "Asansol Engineering College",
            department: s.department,
            academicYear: s.academicYear,
            interests: JSON.stringify(s.interests),
            skills: JSON.stringify(s.skills),
            socialLinks: JSON.stringify(s.socials),
            avatarUrl: s.avatarUrl,
            isPublic: true,
          },
        },
        settings: {
          create: {
            allowSecretLovers: true,
            allowAnonymousMessages: true,
            notifyOnVotes: true,
            notifyOnSecretLover: true,
            notifyOnConnections: true,
            notifyOnComments: true,
          },
        },
      },
    });
    createdUsers.push(user);
    console.log(`Created student: @${s.username} (${s.displayName})`);
  }

  // Generate Green & Red Flag votes
  const votesConfig = [
    { targetIdx: 1, voterIdxs: [0, 2, 3, 4, 5, 6], type: "GREEN" },
    { targetIdx: 3, voterIdxs: [0, 1, 2, 4, 6], type: "GREEN" },
    { targetIdx: 0, voterIdxs: [1, 2, 3, 4, 6], type: "GREEN" },
    { targetIdx: 0, voterIdxs: [5], type: "RED" },
    { targetIdx: 2, voterIdxs: [0, 1, 3, 5, 6], type: "GREEN" },
    { targetIdx: 2, voterIdxs: [4], type: "RED" },
    { targetIdx: 6, voterIdxs: [0, 1, 2, 3], type: "GREEN" },
    { targetIdx: 4, voterIdxs: [0, 1, 3, 6], type: "GREEN" },
    { targetIdx: 4, voterIdxs: [2, 5], type: "RED" },
    { targetIdx: 5, voterIdxs: [0, 2, 4], type: "GREEN" },
    { targetIdx: 5, voterIdxs: [1], type: "RED" },
    { targetIdx: 7, voterIdxs: [0, 3, 5], type: "GREEN" },
    { targetIdx: 7, voterIdxs: [2, 6], type: "RED" },
  ];

  for (const vc of votesConfig) {
    const targetUser = createdUsers[vc.targetIdx];
    for (const vIdx of vc.voterIdxs) {
      const voter = createdUsers[vIdx];
      if (voter.id !== targetUser.id) {
        await prisma.vote.create({
          data: {
            voterId: voter.id,
            targetUserId: targetUser.id,
            type: vc.type,
          },
        });
      }
    }
  }
  console.log("Seeded realistic Green / Red flag votes.");

  // Seed Secret Lovers
  const secretLoversConfig = [
    { targetIdx: 1, senderIdxs: [0, 2, 4, 5] },
    { targetIdx: 3, senderIdxs: [0, 1, 6] },
    { targetIdx: 0, senderIdxs: [1, 3, 6] },
    { targetIdx: 6, senderIdxs: [0, 4] },
    { targetIdx: 2, senderIdxs: [3, 6] },
  ];

  for (const sl of secretLoversConfig) {
    const recipient = createdUsers[sl.targetIdx];
    for (const sIdx of sl.senderIdxs) {
      const sender = createdUsers[sIdx];
      await prisma.secretLover.create({
        data: {
          senderId: sender.id,
          recipientId: recipient.id,
        },
      });
    }
  }

  // Seed Anonymous Posts & Polls
  const post1 = await prisma.post.create({
    data: {
      authorId: createdUsers[0].id,
      content: "Official campus techfest dates are leaked! Which genre do we want the celebrity night to be this year? Vote honestly 👇",
      isAnonymous: true,
      poll: {
        create: {
          question: "AEC Annual Fest 2026 Night Vibe:",
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          options: {
            create: [
              { text: "Indie Pop & Acoustic (Anuv Jain style)" },
              { text: "EDM & High-BPM DJ Night" },
              { text: "Classic Bangla & Hindi Rock Band" },
              { text: "Hip-Hop / Rap Cypher" },
            ],
          },
        },
      },
    },
    include: {
      poll: { include: { options: true } },
    },
  });

  const options1 = post1.poll.options;
  await prisma.pollVote.create({ data: { pollId: post1.poll.id, pollOptionId: options1[0].id, userId: createdUsers[1].id } });
  await prisma.pollVote.create({ data: { pollId: post1.poll.id, pollOptionId: options1[0].id, userId: createdUsers[3].id } });
  await prisma.pollVote.create({ data: { pollId: post1.poll.id, pollOptionId: options1[1].id, userId: createdUsers[2].id } });
  await prisma.pollVote.create({ data: { pollId: post1.poll.id, pollOptionId: options1[2].id, userId: createdUsers[4].id } });

  const post2 = await prisma.post.create({
    data: {
      authorId: createdUsers[2].id,
      content: "Unpopular opinion: The chai stall right behind the college workshop makes 10x better tea than the main campus canteen. Don't fight me on this.",
      isAnonymous: true,
    },
  });

  const post3 = await prisma.post.create({
    data: {
      authorId: createdUsers[1].id,
      content: "To everyone stressing over semester vivas and upcoming internships: remember that 90% of panic is in your head. Form a study group, split the syllabus, and you will ace it. You got this AEC fam 💜",
      isAnonymous: true,
    },
  });

  // Comments
  await prisma.comment.create({
    data: {
      postId: post1.id,
      authorId: createdUsers[3].id, // Sneha
      content: "Acoustic indie night under the open sky would be unreal please let this happen!!",
    },
  });
  await prisma.comment.create({
    data: {
      postId: post2.id,
      authorId: createdUsers[0].id, // Rohit
      content: "FACTS. Extra ginger, half-boiled milk, pure magic at 8:30 PM.",
    },
  });

  // Post reactions
  await prisma.postReaction.create({ data: { postId: post1.id, userId: createdUsers[1].id, emojiType: "FIRE" } });
  await prisma.postReaction.create({ data: { postId: post1.id, userId: createdUsers[2].id, emojiType: "HEART" } });
  await prisma.postReaction.create({ data: { postId: post2.id, userId: createdUsers[3].id, emojiType: "LAUGH" } });
  await prisma.postReaction.create({ data: { postId: post3.id, userId: createdUsers[0].id, emojiType: "HEART" } });

  // Normal Connected Chat between Rohit and Ananya
  await prisma.connectionRequest.create({
    data: {
      senderId: createdUsers[0].id,
      receiverId: createdUsers[1].id,
      status: "ACCEPTED",
    },
  });

  const userA = createdUsers[0].id < createdUsers[1].id ? createdUsers[0] : createdUsers[1];
  const userB = createdUsers[0].id < createdUsers[1].id ? createdUsers[1] : createdUsers[0];

  await prisma.connection.create({
    data: { userAId: userA.id, userBId: userB.id },
  });

  const convo = await prisma.conversation.create({
    data: { userAId: userA.id, userBId: userB.id },
  });

  await prisma.message.create({
    data: {
      conversationId: convo.id,
      senderId: createdUsers[0].id,
      content: "Hey Ananya! Loved your guitar performance during the cultural week. Are you participating in the upcoming hackathon too?",
      isRead: true,
      createdAt: new Date(Date.now() - 3600000 * 3),
    },
  });

  await prisma.message.create({
    data: {
      conversationId: convo.id,
      senderId: createdUsers[1].id,
      content: "Hey Rohit! Thank you so much! Yes, our team is building an IoT smart campus energy tracker. Need a Next.js front-end lead if you're free!",
      isRead: false,
      createdAt: new Date(Date.now() - 3600000 * 1),
    },
  });

  // ================= SEED SAMPLE ANONYMOUS CONVERSATION =================
  // Sneha (createdUsers[3]) starts an anonymous conversation with Rohit (createdUsers[0])
  const anonConvo = await prisma.anonymousConversation.create({
    data: {
      senderId: createdUsers[3].id, // Sneha (hidden!)
      recipientId: createdUsers[0].id, // Rohit
      senderAlias: "Mysterious Techie 🦉",
      senderMessageCount: 1,
      recipientMessageCount: 1,
      status: "ACTIVE",
    },
  });

  await prisma.anonymousMessage.create({
    data: {
      conversationId: anonConvo.id,
      senderId: createdUsers[3].id,
      isFromInitiator: true,
      content: "Hey! Saw your presentation on neural agents yesterday at the AEC auditorium. You made complex transformers sound super intuitive!",
      isRead: true,
      createdAt: new Date(Date.now() - 3600000 * 4),
    },
  });

  await prisma.anonymousMessage.create({
    data: {
      conversationId: anonConvo.id,
      senderId: createdUsers[0].id,
      isFromInitiator: false,
      content: "Thank you so much! That really means a lot. Are you also working with LLMs or doing frontend stuff?",
      isRead: false,
      createdAt: new Date(Date.now() - 3600000 * 2),
    },
  });

  // Seed Notifications for Rohit
  await prisma.notification.create({
    data: {
      userId: createdUsers[0].id,
      type: "ANONYMOUS_MESSAGE",
      title: "Anonymous Message Received 🤫",
      message: "You have a new anonymous message from a peer at AEC.",
      link: "/messages?tab=anonymous",
    },
  });

  await prisma.notification.create({
    data: {
      userId: createdUsers[0].id,
      type: "GREEN_FLAG",
      title: "New Green Flag! 💜",
      message: "Someone on campus gave you a Green Flag! Your campus score is rising.",
      link: `/u/${createdUsers[0].username}`,
    },
  });

  await prisma.notification.create({
    data: {
      userId: createdUsers[0].id,
      type: "SECRET_LOVER",
      title: "Secret Admirer Added 💕",
      message: "Someone secretly admires you on CampusLoop! Your secret lover count increased.",
      link: `/u/${createdUsers[0].username}`,
    },
  });

  console.log("Seeded Connections, Anonymous Conversation, and Notifications.");

  console.log("\n=======================================================");
  console.log("🎉 CAMPUSLOOP DATABASE SEED COMPLETE!");
  console.log("=======================================================");
}

main()
  .catch((e) => {
    console.error("❌ Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
