// One matching rule for the directory and the front desk pickers. Phone digits
// are compared without spaces or +91, so "98765 4" finds "+91 98765 43210".
type Searchable = { name: string; phone: string; email?: string };

export function memberMatches(member: Searchable, query: string): boolean {
  const text = query.trim().toLowerCase();
  if (!text) return true;
  if (`${member.name} ${member.email ?? ""} ${member.phone}`.toLowerCase().includes(text)) return true;
  if (!/^[+\d\s()-]+$/.test(text)) return false;
  const digits = text.replace(/\D/g, "");
  return digits !== "" && member.phone.replace(/\D/g, "").includes(digits);
}
