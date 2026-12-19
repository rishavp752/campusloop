export const siteConfig = {
  name: "CampusLoop",
  tagline: "Every campus. Your people. Honest conversation.",
  description:
    "An open college social network for students across campuses. Discover peers across universities, give constructive Green/Red flags, join anonymous campus discussions and polls, and unlock mutual connections.",
  college: {
    name: "All Colleges & Universities",
    shortName: "Campus",
    domain: "campusloop.app",
    city: "India",
    featuredColleges: [
      "IIT Kharagpur",
      "NIT Durgapur",
      "Jadavpur University",
      "Asansol Engineering College",
      "VIT Vellore",
      "BITS Pilani",
      "SRM Institute of Science & Technology",
      "Delhi Technological University",
      "Manipal Institute of Technology",
      "IIIT Hyderabad",
      "Presidency University",
      "St. Xavier's College",
    ],
    departments: [
      "Computer Science & Engineering",
      "Information Technology",
      "Electronics & Communication",
      "Electrical Engineering",
      "Mechanical Engineering",
      "Civil Engineering",
      "AI & Machine Learning",
      "Data Science",
      "Business & Management",
      "Design & Architecture",
      "Arts, Humanities & Sciences",
    ],
    years: ["1st Year", "2nd Year", "3rd Year", "4th Year", "Postgrad", "Alumni"],
  },
  disclaimer:
    "CampusLoop is independently operated by and for college students across campuses. It is not affiliated with any specific university administration.",
  publicNotice:
    "Public student profiles, flag percentages, and campus discussions are visible on the web to anyone with the link. Private messaging, secret admirer tokens, and peer voting require a student account.",
  links: {
    terms: "/terms",
    privacy: "/privacy",
    guidelines: "/community-guidelines",
    recover: "/recover",
  },
  defaultAvatars: [
    "https://api.dicebear.com/7.x/bottts/svg?seed=Campus1",
    "https://api.dicebear.com/7.x/bottts/svg?seed=Campus2",
    "https://api.dicebear.com/7.x/bottts/svg?seed=Campus3",
    "https://api.dicebear.com/7.x/bottts/svg?seed=Campus4",
    "https://api.dicebear.com/7.x/bottts/svg?seed=Campus5",
  ],
};

export type SiteConfig = typeof siteConfig;
