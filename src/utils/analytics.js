import { todayInDhaka } from "./pricing.js";

// শেষ n মাস (বাংলাদেশের সময় ধরে): [{ key: "2026-07", label: "Jul 26" }, ...]
export function lastMonths(count = 6) {
  const [year, month] = todayInDhaka().split("-").map(Number);
  const months = [];

  for (let i = count - 1; i >= 0; i--) {
    const date = new Date(Date.UTC(year, month - 1 - i, 1));
    const key = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
    const label = date.toLocaleDateString("en-GB", {
      month: "short",
      year: "2-digit",
      timeZone: "UTC",
    });
    months.push({ key, label });
  }

  return months;
}

// মাসের প্রথম মুহূর্ত (Asia/Dhaka = UTC+6, কোনো DST নেই)
export const monthStart = (key) => new Date(`${key}-01T00:00:00+06:00`);

// aggregation-এর ফলে যে মাসে ডেটা নেই সেখানে ০ বসিয়ে পুরো তালিকা বানায়
export function fillMonths(months, rows, valueKeys) {
  const byKey = new Map(rows.map((row) => [row._id, row]));

  return months.map(({ key, label }) => {
    const row = byKey.get(key);
    const entry = { month: label };
    for (const name of valueKeys) entry[name] = row?.[name] ?? 0;
    return entry;
  });
}