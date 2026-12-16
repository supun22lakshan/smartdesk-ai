import { config } from "dotenv";
config({ path: ".env.local" });
import mongoose from "mongoose";
import Inquiry from "../src/models/Inquiry";

async function seed() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is required in .env.local.");
  await mongoose.connect(uri);
  const rows = [
    { customerMessage: "I would like to know more about your pricing plans.", aiResponse: "Thank you for your interest. Could you share which product or service you are considering so our team can guide you with the relevant plan details?", category: "Sales", status: "Open", isSampleData: true },
    { customerMessage: "I cannot access my account after resetting my password.", aiResponse: "I'm sorry you're having trouble signing in. Please confirm that you are using the latest reset link. If the issue continues, our support team can investigate.", category: "Support", status: "In Progress", isSampleData: true },
    { customerMessage: "I am disappointed that my previous request was not addressed.", aiResponse: "I'm sorry your experience has been disappointing. We appreciate you bringing this to our attention so the team can review it.", category: "Complaint", status: "Pending", isSampleData: true }
  ];
  for (const row of rows) await Inquiry.updateOne({ customerMessage: row.customerMessage, isSampleData: true }, { $setOnInsert: row }, { upsert: true });
  console.log("Sample inquiries seeded without duplicating existing records.");
  await mongoose.disconnect();
}
seed().catch(async error => { console.error(error); await mongoose.disconnect(); process.exit(1); });
