export const siteConfig = {
  name: "CAMPUSLOOP",
  tagline: "Your campus. Your people. Your world.",
  description: "The premium Gen-Z social hub for college students. Express yourself, discover secret admirers, give Green/Red flags, participate in anonymous campus discussions, and climb the leaderboard.",
  college: {
    name: "Asansol Engineering College",
    shortName: "AEC",
    domain: "aecwb.edu.in",
    city: "Asansol, West Bengal",
    departments: [
      "Computer Science & Engineering",
      "Information Technology",
      "Electronics & Communication Engineering",
      "Electrical Engineering",
      "Mechanical Engineering",
      "Civil Engineering",
      "Applied Electronics & Instrumentation",
      "AI & Machine Learning",
      "Computer Science & Business Systems",
    ],
    years: ["1st Year", "2nd Year", "3rd Year", "4th Year", "Alumni"],
  },
  disclaimer:
    "CAMPUSLOOP is independently operated and built by and for students. It is not an official Asansol Engineering College service and does not claim official affiliation or use the college trademark.",
  publicNotice:
    "Public student profiles, flag percentages, and campus discussions are visible on the web to anyone with the link. Private messaging, secret admirer tokens, and voting are restricted to verified AEC members.",
  links: {
    terms: "/terms",
    privacy: "/privacy",
    guidelines: "/community-guidelines",
    recover: "/recover",
  },
  defaultAvatars: [
    "https://api.dicebear.com/7.x/bottts/svg?seed=AEC1",
    "https://api.dicebear.com/7.x/bottts/svg?seed=AEC2",
    "https://api.dicebear.com/7.x/bottts/svg?seed=AEC3",
    "https://api.dicebear.com/7.x/bottts/svg?seed=AEC4",
    "https://api.dicebear.com/7.x/bottts/svg?seed=AEC5",
  ],
};

export type SiteConfig = typeof siteConfig;
