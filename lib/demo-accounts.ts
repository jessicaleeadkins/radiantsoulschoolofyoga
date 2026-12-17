// The demo accounts used with View as in trainings and demos. Their emails are never sent anything.
export const DEMO_ACCOUNTS = [
  { email: "demo-200@radiantsoulschoolofyoga.com", name: "Demo 200-hour trainee", level: "trainee", program: "200HR" },
  { email: "demo-300@radiantsoulschoolofyoga.com", name: "Demo 300-hour trainee", level: "trainee", program: "300HR" },
  { email: "demo-member@radiantsoulschoolofyoga.com", name: "Demo member", level: "member", program: null },
  { email: "demo-free@radiantsoulschoolofyoga.com", name: "Demo free student", level: "free", program: null },
] as const;
