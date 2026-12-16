export type InquiryCategory = "Sales" | "Support" | "General" | "Complaint";
export type InquiryStatus = "Pending" | "Open" | "In Progress" | "Resolved";
export interface InquiryDTO { _id: string; customerMessage: string; aiResponse: string; category: InquiryCategory; status: InquiryStatus; isSampleData: boolean; createdAt: string; }
