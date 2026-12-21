import { PrismaClient } from "@prisma/client";
import crypto from "crypto";

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set. Point it at your Postgres database before seeding.");
  process.exit(1);
}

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
  console.log("Starting CampusLoop fresh database reset & seed...");

  // 1. Wipe all previous data completely
  await prisma.groupMessage.deleteMany();
  await prisma.groupInvitation.deleteMany();
  await prisma.groupMember.deleteMany();
  await prisma.group.deleteMany();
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

  console.log("Cleared all previous account & seed records.");

  const defaultRecoveryHash = hashRecoveryKey("LOOP-DEMO-TEST-KEY1-2026");

  // 2. Create New Administrator Account
  const adminPasswordHash = await hashPassword("Admin@Loop2026");
  const adminUser = await prisma.user.create({
    data: {
      username: "campus_admin",
      passwordHash: adminPasswordHash,
      recoveryKeyHash: defaultRecoveryHash,
      role: "ADMIN",
      status: "ACTIVE",
      collegeMembershipStatus: "VERIFIED_STUDENT",
      profile: {
        create: {
          displayName: "CampusLoop Moderator",
          bio: "Community safety & moderation steward across all partner campuses on CampusLoop.",
          college: "All Colleges & Universities",
          department: "Computer Science & Engineering",
          academicYear: "Alumni",
          interests: JSON.stringify(["Community Care", "Inter-College Events", "Platform Safety"]),
          skills: JSON.stringify(["Moderation", "Conflict Mediation", "Trust & Safety"]),
          socialLinks: JSON.stringify({}),
          avatarUrl: null,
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

  console.log("Created Admin: @campus_admin / Admin@Loop2026");

  // 3. Create Sample Invitation Codes (multi-campus prefix LOOP)
  const seedCodes = [
    { code: "LOOP-OPEN-2026", note: "Open Multi-Campus Welcome" },
    { code: "LOOP-TECH-FEST26", note: "Inter-College Hackathon Batch" },
    { code: "LOOP-FRESH-2026", note: "2026 Freshman Cohort" },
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

  // 4. Create 10 Brand-New Student Accounts across diverse colleges
  const studentsData = [
    {
      username: "aarav_iit",
      password: "Aarav@2026",
      displayName: "Aarav Sharma",
      college: "IIT Kharagpur",
      bio: "CSE 3rd Year. Distributed systems builder, late-night espresso fan, and open-source maintainer.",
      department: "Computer Science & Engineering",
      academicYear: "3rd Year",
      interests: ["Systems", "Hackathons", "Coffee", "Open Source", "Chess"],
      skills: ["Next.js", "TypeScript", "Go", "PostgreSQL"],
      socials: { github: "https://github.com/aarav-sharma" },
    },
    {
      username: "diya_ju",
      password: "Diya@2026",
      displayName: "Diya Chatterjee",
      college: "Jadavpur University",
      bio: "ECE 3rd Year. Embedded hardware tinkerer by day, acoustic guitarist and indie music nerd by night.",
      department: "Electronics & Communication",
      academicYear: "3rd Year",
      interests: ["IoT", "Acoustic Guitar", "Robotics", "Indie Music", "Photography"],
      skills: ["Verilog", "Arduino", "MATLAB", "PCB Design"],
      socials: { linkedin: "https://linkedin.com/in/diya-chatterjee" },
    },
    {
      username: "kabir_nit",
      password: "Kabir@2026",
      displayName: "Kabir Verma",
      college: "NIT Durgapur",
      bio: "IT 4th Year. System design mentor, competitive programmer, always happy to review resumes for juniors.",
      department: "Information Technology",
      academicYear: "4th Year",
      interests: ["Competitive Programming", "Fintech", "Mentorship", "Badminton"],
      skills: ["C++", "Java", "System Design", "Docker"],
      socials: { github: "https://github.com/kabir-verma" },
    },
    {
      username: "meera_vit",
      password: "Meera@2026",
      displayName: "Meera Nair",
      college: "VIT Vellore",
      bio: "Design 2nd Year. Obsessed with editorial typography, clean interfaces, and campus film club screenings.",
      department: "Design & Architecture",
      academicYear: "2nd Year",
      interests: ["UI/UX Design", "Typography", "Cinema", "Sketching"],
      skills: ["Figma", "Motion Design", "Design Systems"],
      socials: { instagram: "https://instagram.com/meera.designs" },
    },
    {
      username: "vivaan_dtu",
      password: "Vivaan@2026",
      displayName: "Vivaan Gupta",
      college: "Delhi Technological University",
      bio: "AI & ML 3rd Year. Training small language models, organizing inter-college AI jams, and chai runs.",
      department: "AI & Machine Learning",
      academicYear: "3rd Year",
      interests: ["Machine Learning", "LLMs", "Debating", "Startups"],
      skills: ["PyTorch", "Python", "FastAPI", "RAG"],
      socials: { twitter: "https://x.com/vivaan_ml" },
    },
    {
      username: "zoya_bits",
      password: "Zoya@2026",
      displayName: "Zoya Khan",
      college: "BITS Pilani",
      bio: "Data Science 2nd Year. Quantitative puzzles, midnight campus walks, and podcast enthusiast.",
      department: "Data Science",
      academicYear: "2nd Year",
      interests: ["Data Viz", "Statistics", "Podcasts", "Running"],
      skills: ["Python", "SQL", "Pandas", "R"],
      socials: {},
    },
    {
      username: "rohan_aec",
      password: "Rohan@2026",
      displayName: "Rohan Sen",
      college: "Asansol Engineering College",
      bio: "Mechanical 3rd Year. Formula Student chassis builder, CAD geek, and weekend football regular.",
      department: "Mechanical Engineering",
      academicYear: "3rd Year",
      interests: ["Motorsports", "SolidWorks", "Football", "Road Trips"],
      skills: ["SolidWorks", "ANSYS", "3D Printing", "CAD"],
      socials: {},
    },
    {
      username: "naina_mit",
      password: "Naina@2026",
      displayName: "Naina Joshi",
      college: "Manipal Institute of Technology",
      bio: "Electrical 4th Year. Renewable microgrids, robotics captain, and coastal sunset photographer.",
      department: "Electrical Engineering",
      academicYear: "4th Year",
      interests: ["Clean Energy", "Robotics", "Photography", "Reading"],
      skills: ["Power Systems", "PLC", "Simulink"],
      socials: {},
    },
    {
      username: "aryan_srm",
      password: "Aryan@2026",
      displayName: "Aryan Kapoor",
      college: "SRM Institute of Science & Technology",
      bio: "CSE 1st Year. Exploring web dev, campus hackathons, and looking for team-mates for spring projects.",
      department: "Computer Science & Engineering",
      academicYear: "1st Year",
      interests: ["Web Dev", "Valorant", "Music", "Hackathons"],
      skills: ["JavaScript", "React", "Tailwind CSS"],
      socials: {},
    },
    {
      username: "tara_xav",
      password: "Tara@2026",
      displayName: "Tara Roy",
      college: "St. Xavier's College",
      bio: "Business & Management 2nd Year. Product strategy, debate society, and campus fest sponsorship lead.",
      department: "Business & Management",
      academicYear: "2nd Year",
      interests: ["Product Strategy", "Debating", "Theatre", "Coffee"],
      skills: ["Product Management", "Pitching", "Excel", "Research"],
      socials: {},
    },
  ];

  const createdUsers = [];

  for (const s of studentsData) {
    const passwordHash = await hashPassword(s.password);
    const user = await prisma.user.create({
      data: {
        username: s.username,
        passwordHash,
        recoveryKeyHash: defaultRecoveryHash,
        role: "STUDENT",
        status: "ACTIVE",
        collegeMembershipStatus: "VERIFIED_STUDENT",
        profile: {
          create: {
            displayName: s.displayName,
            bio: s.bio,
            college: s.college,
            department: s.department,
            academicYear: s.academicYear,
            interests: JSON.stringify(s.interests),
            skills: JSON.stringify(s.skills),
            socialLinks: JSON.stringify(s.socials),
            avatarUrl: null,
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
    console.log(`Created student: @${s.username} / ${s.password} (${s.college})`);
  }

  // 5. Seed Green & Red Flag votes across the 10 students
  const votesConfig = [
    { targetIdx: 1, voterIdxs: [0, 2, 3, 4, 5, 6, 7], type: "GREEN" },
    { targetIdx: 0, voterIdxs: [1, 2, 3, 4, 6, 8], type: "GREEN" },
    { targetIdx: 0, voterIdxs: [5], type: "RED" },
    { targetIdx: 3, voterIdxs: [0, 1, 2, 4, 9], type: "GREEN" },
    { targetIdx: 2, voterIdxs: [0, 1, 3, 5, 8], type: "GREEN" },
    { targetIdx: 4, voterIdxs: [0, 1, 2, 6], type: "GREEN" },
    { targetIdx: 4, voterIdxs: [9], type: "RED" },
    { targetIdx: 5, voterIdxs: [0, 2, 3, 9], type: "GREEN" },
    { targetIdx: 6, voterIdxs: [0, 1, 4, 7], type: "GREEN" },
    { targetIdx: 7, voterIdxs: [1, 3, 5], type: "GREEN" },
    { targetIdx: 8, voterIdxs: [0, 2, 9], type: "GREEN" },
    { targetIdx: 9, voterIdxs: [0, 3, 5, 6], type: "GREEN" },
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

  // 6. Seed Secret Crushes (with mutual match between aarav_iit & diya_ju)
  const secretLoversConfig = [
    { targetIdx: 1, senderIdxs: [0, 2, 4, 6] },
    { targetIdx: 0, senderIdxs: [1, 3, 5] },
    { targetIdx: 3, senderIdxs: [0, 2, 8] },
    { targetIdx: 5, senderIdxs: [2, 4] },
    { targetIdx: 9, senderIdxs: [6, 8] },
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

  // 7. Seed Multi-Campus Anonymous Posts & Polls
  const post1 = await prisma.post.create({
    data: {
      authorId: createdUsers[0].id,
      content: "[question] Inter-college hackathon season is kicking off! Which track should campuses co-host next month?",
      isAnonymous: true,
      poll: {
        create: {
          question: "Inter-Campus Hackathon 2026 Preferred Track:",
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          options: {
            create: [
              { text: "AI Agents & Developer Tools" },
              { text: "FinTech & Open Payments" },
              { text: "Hardware, IoT & Robotics" },
              { text: "Climate & Campus Sustainability" },
            ],
          },
        },
      },
    },
    include: { poll: { include: { options: true } } },
  });

  const opts1 = post1.poll.options;
  await prisma.pollVote.create({ data: { pollId: post1.poll.id, pollOptionId: opts1[0].id, userId: createdUsers[1].id } });
  await prisma.pollVote.create({ data: { pollId: post1.poll.id, pollOptionId: opts1[0].id, userId: createdUsers[4].id } });
  await prisma.pollVote.create({ data: { pollId: post1.poll.id, pollOptionId: opts1[2].id, userId: createdUsers[6].id } });
  await prisma.pollVote.create({ data: { pollId: post1.poll.id, pollOptionId: opts1[1].id, userId: createdUsers[2].id } });

  const post2 = await prisma.post.create({
    data: {
      authorId: createdUsers[3].id,
      content: "[hot take] Every college fest spends too much on lasers and not enough on late-night campus coffee & acoustic stages.",
      isAnonymous: true,
    },
  });

  const post3 = await prisma.post.create({
    data: {
      authorId: createdUsers[2].id,
      content: "[confession] Honest reminder before end-sems: nobody has everything figured out in 2nd or 3rd year. Pick one project, ship it cleanly, and help your peers along the way.",
      isAnonymous: true,
    },
  });

  await prisma.comment.create({
    data: {
      postId: post1.id,
      authorId: createdUsers[4].id,
      content: "AI Agents + Hardware track combo would attract teams from at least 6 colleges.",
    },
  });
  await prisma.comment.create({
    data: {
      postId: post2.id,
      authorId: createdUsers[9].id,
      content: "100% agree. Give us good sound, warm lights, and midnight chai stalls.",
    },
  });

  await prisma.postReaction.create({ data: { postId: post1.id, userId: createdUsers[1].id, emojiType: "FIRE" } });
  await prisma.postReaction.create({ data: { postId: post2.id, userId: createdUsers[0].id, emojiType: "LOVE" } });
  await prisma.postReaction.create({ data: { postId: post3.id, userId: createdUsers[5].id, emojiType: "LOVE" } });

  // 8. Seed Sample Connected Chat (Aarav & Diya)
  await prisma.connectionRequest.create({
    data: {
      senderId: createdUsers[0].id,
      receiverId: createdUsers[1].id,
      status: "ACCEPTED",
    },
  });

  const userA = createdUsers[0].id < createdUsers[1].id ? createdUsers[0] : createdUsers[1];
  const userB = createdUsers[0].id < createdUsers[1].id ? createdUsers[1] : createdUsers[0];

  await prisma.connection.create({ data: { userAId: userA.id, userBId: userB.id } });
  const convo = await prisma.conversation.create({ data: { userAId: userA.id, userBId: userB.id } });

  await prisma.message.create({
    data: {
      conversationId: convo.id,
      senderId: createdUsers[0].id,
      content: "Hey Diya! Saw your JU hardware showcase notes — would love to collaborate for next month's inter-college build.",
      isRead: true,
      createdAt: new Date(Date.now() - 3600000 * 2),
    },
  });
  await prisma.message.create({
    data: {
      conversationId: convo.id,
      senderId: createdUsers[1].id,
      content: "Hey Aarav! That sounds awesome — let's sync this weekend on the architecture.",
      isRead: false,
      createdAt: new Date(Date.now() - 3600000),
    },
  });

  // 9. Seed Sample 2-Note Anonymous Thread (Meera -> Aarav)
  const anonConvo = await prisma.anonymousConversation.create({
    data: {
      senderId: createdUsers[3].id,
      recipientId: createdUsers[0].id,
      senderAlias: "Midnight Owl",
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
      content: "Loved your open-source repo breakdown earlier this week. Super clean docs!",
      isRead: true,
      createdAt: new Date(Date.now() - 3600000 * 3),
    },
  });

  await prisma.anonymousMessage.create({
    data: {
      conversationId: anonConvo.id,
      senderId: createdUsers[0].id,
      isFromInitiator: false,
      content: "Thanks so much! Always happy to review PRs if you want to jump in.",
      isRead: false,
      createdAt: new Date(Date.now() - 1800000),
    },
  });

  // 10. Welcome Notifications
  await prisma.notification.create({
    data: {
      userId: createdUsers[0].id,
      type: "GREEN_FLAG",
      title: "New Green Flag Received",
      message: "A peer across campus recognized your profile with a Green Flag.",
      link: `/u/${createdUsers[0].username}`,
    },
  });

  console.log("CampusLoop fresh multi-college database seed complete! (1 Admin + 10 Students)");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
