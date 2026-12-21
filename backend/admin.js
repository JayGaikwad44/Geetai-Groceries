import { auth, save, demo, check } from "./db.js";
check(!demo, "In local demo use the demo admin button.");
const u = await auth.getUserByEmail(process.argv[2]);
check(u.emailVerified, "Verify this account email first");
await save("admins", { id: u.uid, role: "admin", enabled: true });
console.log("Granted store admin to " + u.email);
